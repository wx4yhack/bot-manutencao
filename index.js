const {
  Client,
  GatewayIntentBits,
  Events,
  ActivityType,
  MessageFlags,
  PermissionFlagsBits,
  ChannelType,
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  SeparatorBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const config = require('./config.json');
const { saveBackup, restoreBackup, listBackups } = require('./backup.js');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.maintenanceChannelId = null;
client.maintenanceTimer = null;

function buildAvisoContainer(titulo, mensagem, mentionEveryone = false) {
  return new ContainerBuilder()
    .setAccentColor(0xfee75c)
    .addTextDisplayComponents((td) =>
      td.setContent(mentionEveryone ? `@everyone\n# ${titulo}` : `# ${titulo}`),
    )
    .addSeparatorComponents((separator) => separator.setDivider(true))
    .addSectionComponents((section) =>
      section
        .addTextDisplayComponents((td) => td.setContent(mensagem))
        .setButtonAccessory((btn) =>
          btn.setCustomId('aviso_ok').setLabel('Entendido').setStyle(ButtonStyle.Primary),
        ),
    )
    .addSeparatorComponents((separator) => separator.setDivider(true))
    .addTextDisplayComponents((td) => td.setContent('> Dev By wx4y | ambiente de manutenção'));
}

const commandsData = [
  new SlashCommandBuilder()
    .setName('manutencao')
    .setDescription('Apaga todos os canais, categorias e cargos e cria o canal de manutenção.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) =>
      o
        .setName('motivo')
        .setDescription('Motivo da manutenção (define o aviso enviado)')
        .setRequired(true)
        .addChoices(
          { name: 'Inatividade/Superiores Ocupados', value: 'inatividade' },
          { name: 'Manutenção interna', value: 'interna' },
          { name: 'Problemas de segurança', value: 'seguranca' },
          { name: 'Reestruturação geral', value: 'reestruturacao' },
        ),
    ),
  new SlashCommandBuilder()
    .setName('backup')
    .setDescription('Salva a estrutura do servidor (canais, categorias e cargos) em um arquivo.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder()
    .setName('restaurar')
    .setDescription('Recria canais, categorias e cargos a partir do último backup.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) =>
      o
        .setName('arquivo')
        .setDescription('Nome do backup (opcional; sem ele, usa o mais recente)')
        .setRequired(false),
    ),
];

async function registerCommands() {
  if (config.guildId && config.guildId !== 'OPCIONAL_PARA_TESTE_INSTANTANEO') {
    const guild = client.guilds.cache.get(config.guildId);
    if (guild) {
      await guild.commands.set(commandsData);
      return;
    }
  }
  await client.application.commands.set(commandsData);
}

let statusIndex = 0;

function rotateStatus() {
  const statuses = [
    { name: 'Support Servers', url: config.supportServerUrl || config.twitchUrl },
    { name: `${client.guilds.cache.size} Servers`, url: config.twitchUrl },
    { name: 'Dev By wx4y', url: config.twitchUrl },
  ];

  const status = statuses[statusIndex % statuses.length];
  statusIndex += 1;

  client.user.setActivity({
    name: status.name,
    type: ActivityType.Streaming,
    url: status.url,
  });
}

client.once(Events.ClientReady, async (c) => {
  console.log(`[BOT] Logado como ${c.user.tag}`);

  try {
    await registerCommands();
    console.log('[BOT] Comandos registrados.');
  } catch (error) {
    console.error('[BOT] Erro ao registrar comandos:', error);
  }

  rotateStatus();
  setInterval(rotateStatus, 10_000);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isButton()) {
      if (interaction.customId === 'aviso_ok') {
        await interaction.reply({
          content: 'Aviso confirmado! ✅',
          ephemeral: true,
        });
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'manutencao') {
      await interaction.deferReply({ ephemeral: true });
      const guild = interaction.guild;

      if (client.maintenanceTimer) {
        clearInterval(client.maintenanceTimer);
        client.maintenanceTimer = null;
      }

      let backupInfo = null;
      try {
        backupInfo = await saveBackup(guild);
      } catch (error) {
        console.error('[BOT] Erro ao salvar backup automático:', error);
      }

      for (const channel of [...guild.channels.cache.values()]) {
        try {
          await channel.delete();
        } catch (error) {
          console.error(`[BOT] Não foi possível apagar o canal ${channel.name}:`, error.message);
        }
      }

      const botHighestRole = guild.members.me.roles.highest;
      const roles = (await guild.roles.fetch()).filter(
        (role) => role.id !== guild.id && !role.managed && botHighestRole.comparePositionTo(role) > 0,
      );

      for (const role of roles.values()) {
        try {
          await role.delete();
        } catch (error) {
          console.error(`[BOT] Não foi possível apagar o cargo ${role.name}:`, error.message);
        }
      }

      const selected = interaction.options.getString('motivo');
      const aviso = (config.maintenanceAvisos || {})[selected];
      const avisoTitulo = aviso?.titulo || '🔧 Manutenção em andamento';
      const avisoMensagem = aviso?.mensagem || 'Estamos realizando uma manutenção no servidor.';

      const channel = await guild.channels.create({
        name: 'manutencao',
        type: ChannelType.GuildText,
        permissionOverwrites: [
          {
            id: guild.id,
            allow: [PermissionFlagsBits.ViewChannel],
            deny: [PermissionFlagsBits.SendMessages],
          },
          {
            id: client.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
          },
        ],
      });

      client.maintenanceChannelId = channel.id;

      await channel.send({
        components: [buildAvisoContainer(avisoTitulo, avisoMensagem, true)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: ['everyone'] },
      });

      client.maintenanceTimer = setInterval(async () => {
        const existing = guild.channels.cache.get(client.maintenanceChannelId);
        if (!existing) {
          clearInterval(client.maintenanceTimer);
          client.maintenanceTimer = null;
          return;
        }
        try {
          await existing.send({
            components: [buildAvisoContainer(avisoTitulo, avisoMensagem, true)],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: ['everyone'] },
          });
        } catch (error) {
          console.error('[BOT] Erro ao reenviar aviso:', error);
        }
      }, 60 * 60 * 1000);

      try {
        await interaction.editReply({
          content: `✅ Tudo limpo! Canal #${channel.name} criado (visível para todos os membros).${
            backupInfo ? `\n📦 Backup salvo: \`${backupInfo.fileName}\` (use /restaurar para recriar a estrutura).` : ''
          }`,
        });
      } catch (error) {
        console.error('[BOT] Não foi possível confirmar a interação (canal foi apagado):', error.message);
      }
      return;
    }

    if (interaction.commandName === 'backup') {
      await interaction.deferReply({ ephemeral: true });
      const result = await saveBackup(interaction.guild);
      await interaction.editReply({
        content: `✅ Backup salvo: \`${result.fileName}\`\n📊 ${result.stats.roles} cargos · ${result.stats.channels} canais/categorias.`,
      });
      return;
    }

    if (interaction.commandName === 'restaurar') {
      await interaction.deferReply({ ephemeral: true });
      const fileOption = interaction.options.getString('arquivo');
      if (fileOption) {
        const available = listBackups();
        if (!available.includes(fileOption)) {
          await interaction.editReply({
            content: `❌ Backup \`${fileOption}\` não encontrado.\nDisponíveis: \`${available.join('`, `') || 'nenhum'}\`.`,
          });
          return;
        }
      }
      const result = await restoreBackup(interaction.guild, fileOption);
      await interaction.editReply({
        content: `✅ Estrutura restaurada de \`${result.fileName}\`\n📊 ${result.stats.roles} cargos · ${result.stats.channels} canais/categorias criados.`,
      });
      return;
    }
  } catch (error) {
    console.error('[BOT] Erro ao tratar interação:', error);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: '❌ Ocorreu um erro.', ephemeral: true });
    }
  }
});

client.login(config.token);