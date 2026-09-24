const fs = require('fs');
const path = require('path');
const { ChannelType } = require('discord.js');

const BACKUP_DIR = path.join(process.cwd(), 'backups');

function ensureDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

async function saveBackup(guild) {
  ensureDir();

  const roles = [];
  for (const role of (await guild.roles.fetch()).values()) {
    if (role.id === guild.id) continue;
    if (role.managed) continue;
    roles.push({
      oldId: role.id,
      name: role.name,
      color: role.color,
      hoist: role.hoist,
      mentionable: role.mentionable,
      permissions: role.permissions.bitfield.toString(),
      position: role.position,
    });
  }

  const channels = [];
  for (const channel of guild.channels.cache.values()) {
    if (channel.isThread?.()) continue;

    const overwrites = [];
    for (const o of channel.permissionOverwrites.cache.values()) {
      overwrites.push({
        id: o.id,
        type: o.type,
        allow: o.allow.bitfield.toString(),
        deny: o.deny.bitfield.toString(),
      });
    }

    channels.push({
      oldId: channel.id,
      name: channel.name,
      type: channel.type,
      position: channel.position ?? 0,
      parentOldId: channel.parentId,
      topic: channel.topic,
      nsfw: channel.nsfw,
      bitrate: channel.bitrate,
      userLimit: channel.userLimit,
      overwrites,
    });
  }

  const fileName = `backup-${guild.id}-${Date.now()}.json`;
  const backup = {
    guildId: guild.id,
    serverName: guild.name,
    savedAt: new Date().toISOString(),
    roles,
    channels,
  };

  fs.writeFileSync(path.join(BACKUP_DIR, fileName), JSON.stringify(backup, null, 2));

  return { fileName, stats: { roles: roles.length, channels: channels.length } };
}

function listBackups() {
  ensureDir();
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
}

function loadBackup(fileName) {
  return JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, fileName), 'utf8'));
}

async function restoreBackup(guild, fileName) {
  const file = fileName || listBackups().pop();
  if (!file) throw new Error('Nenhum backup encontrado.');

  const backup = loadBackup(file);
  const roleMap = new Map();
  let rolesRestored = 0;
  let channelsRestored = 0;

  for (const roleData of [...backup.roles].sort((a, b) => a.position - b.position)) {
    const created = await guild.roles.create({
      name: roleData.name,
      color: roleData.color,
      hoist: roleData.hoist,
      mentionable: roleData.mentionable,
      permissions: BigInt(roleData.permissions),
    });
    roleMap.set(roleData.oldId, created.id);
    rolesRestored += 1;
  }

  const rolePositions = backup.roles.map((r) => ({
    role: roleMap.get(r.oldId),
    position: r.position,
  }));
  if (rolePositions.length) {
    try {
      await guild.roles.setPositions(rolePositions);
    } catch (error) {
      console.error('[BOT] Não foi possível ajustar posições dos cargos:', error.message);
    }
  }

  const createdChannelId = new Map();

  const createChannel = async (data) => {
    const permissionOverwrites = data.overwrites.map((o) => ({
      id: roleMap.get(o.id) || o.id,
      allow: BigInt(o.allow),
      deny: BigInt(o.deny),
    }));

    const options = {
      name: data.name,
      type: data.type,
      parent: data.parentOldId ? createdChannelId.get(data.parentOldId) : null,
      permissionOverwrites,
    };

    if (data.type !== ChannelType.GuildCategory) {
      options.topic = data.topic ?? null;
      options.nsfw = data.nsfw ?? false;
    }

    if (data.type === ChannelType.GuildVoice) {
      options.bitrate = data.bitrate;
      options.userLimit = data.userLimit;
    } else if (data.type === ChannelType.GuildStageVoice) {
      options.bitrate = data.bitrate;
    }

    const channel = await guild.channels.create(options);
    createdChannelId.set(data.oldId, channel.id);

    if (typeof data.position === 'number') {
      try {
        await channel.setPosition(data.position);
      } catch (error) {
        console.error(`[BOT] Não foi possível ajustar posição de ${channel.name}:`, error.message);
      }
    }
  };

  const categories = backup.channels
    .filter((c) => c.type === ChannelType.GuildCategory)
    .sort((a, b) => a.position - b.position);
  const others = backup.channels
    .filter((c) => c.type !== ChannelType.GuildCategory)
    .sort((a, b) => a.position - b.position);

  for (const data of categories) {
    await createChannel(data);
    channelsRestored += 1;
  }
  for (const data of others) {
    await createChannel(data);
    channelsRestored += 1;
  }

  return { fileName: file, stats: { roles: rolesRestored, channels: channelsRestored } };
}

module.exports = { saveBackup, restoreBackup, listBackups, BACKUP_DIR };