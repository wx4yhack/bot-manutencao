# 🤖 Bot de Manutenção para Discord

Bot para colocar seu servidor em modo de manutenção: limpa canais, categorias e cargos, cria um canal de manutenção visível para todos e envia avisos automáticos usando **Components v2** do Discord.

## ✨ Funcionalidades

- `/manutencao` — apaga **todos** os canais, categorias e cargos do servidor e cria o canal `#manutencao` (visível para todos; apenas o bot pode enviar).
- 4 avisos prontos: cada motivo de manutenção envia um aviso diferente, configurável em `config.json`.
- Aviso com `@everyone` e **reenvio automático a cada 1 hora**.
- **Backup automático** da estrutura antes de limpar e comandos para salvar/restaurar.
- Avisos com **Components v2** (Container, Text Display, Section, Separator, Button) — o novo sistema de componentes do Discord.
- 3 **status personalizados** em modo Streaming: `Support Servers`, `<qtd> Servers` e `Dev By wx4y`.
- Comandos restritos a **administradores**.

## 🧰 Comandos

| Comando | Descrição |
| --- | --- |
| `/manutencao <motivo>` | Apaga canais/categorias/cargos e cria o canal de manutenção. `motivo` é obrigatório: `Inatividade/Superiores Ocupados`, `Manutenção interna`, `Problemas de segurança` ou `Reestruturação geral`. |
| `/backup` | Salva a estrutura atual (canais, categorias, cargos e permissões) em um arquivo em `backups/`. |
| `/restaurar [arquivo]` | Recria a estrutura a partir do último backup (ou de um arquivo específico). |

Os comandos usam **Components v2** (flag `IS_COMPONENTS_V2`) — por isso os avisos são construídos com `Container`, `TextDisplay` e `Section` em vez de embeds tradicionais (embeds são desabilitados no novo sistema).

## 📝 Configuração

Edite o arquivo `config.json`:

```json
{
  "token": "SEU_TOKEN_AQUI",
  "clientId": "SEU_CLIENT_ID",
  "guildId": "OPCIONAL_PARA_TESTE_INSTANTANEO",
  "twitchUrl": "https://www.twitch.tv/wx4y",
  "supportServerUrl": "https://discord.gg/SEU_CONVITE",
  "maintenanceAvisos": {
    "inatividade": { "titulo": "...", "mensagem": "..." },
    "interna": { "titulo": "...", "mensagem": "..." },
    "seguranca": { "titulo": "...", "mensagem": "..." },
    "reestruturacao": { "titulo": "...", "mensagem": "..." }
  }
}
```

### Campos

| Campo | Obrigatório | Descrição |
| --- | --- | --- |
| `token` | ✅ | Token do bot (Discord Developer Portal). |
| `clientId` | ⚠️ | ID da aplicação (usado em ferramentas de registro). |
| `guildId` | ❌ | Se preenchido, os comandos são registrados **imediatamente** nesse servidor (útil para testes). Se vazio, registra globalmente (pode levar até ~1h). |
| `twitchUrl` | ❌ | URL usada nos status de Streaming. |
| `supportServerUrl` | ❌ | URL usada no status "Support Servers". |
| `maintenanceAvisos` | ❌ | Título e texto de cada aviso por motivo. |

## 🚀 Instalação

Requer **Node.js 18+** (testado no Node 24).

```bash
npm install
npm start
```

### Criar o bot no Discord

1. Acesse o [Discord Developer Portal](https://discord.com/developers/applications).
2. Crie uma aplicação e um **Bot** (aba *Bot*).
3. Ative os intents necessários e copie o **token**.
4. Convide o bot com permissão de `Administrator`.
5. Cole o token no `config.json` e rode `npm start`.

## ⚠️ Avisos de segurança

- `/manutencao` é **destrutivo**: apaga canais, categorias e cargos do servidor. Use com cuidado.
- Não compartilhe o token do bot. Se vazar, **regere** no Developer Portal.
- Não versionar o `config.json` (contém segredos).

## 📦 Estrutura dos backups

Os backups são JSONs com cargos (nome, cor, permissões, posição) e canais/categorias (tipo, pai, permissões, tópico, `nsfw`, bitrate/limite de voz), salvos em `backups/`. O `/restaurar` reconstrói a estrutura mapeando os IDs antigos para os novos.

## 📄 Licença

MIT — feito por [wx4y](https://github.com/)."# Bot-Manuten-o-Discord" 
