import { Client, Events, GatewayIntentBits, MessageFlags, SlashCommandBuilder } from "discord.js";
import { issueCommand, issueMessage } from "./issue.ts";
import { gitCommand, markdownMessages, readmeCommand } from "./markdown.ts";
import { fetchTokenExpiry, startTokenReminder, tokenExpiryCommand, tokenExpiryMessage } from "./token-reminder.ts";

const token = process.env.DISCORD_TOKEN?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim();

if (!token || !guildId || !/^\d{17,20}$/.test(guildId)) {
  console.error("Set DISCORD_TOKEN and DISCORD_GUILD_ID in .env.");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const reminderChannelId = process.env.DISCORD_PUSH_CHANNEL_ID?.trim();
const githubRepository = process.env.GITHUB_REPOSITORY?.trim();
const githubReadToken = process.env.GITHUB_READ_TOKEN?.trim();
let expiresAt: number | undefined;
const ping = new SlashCommandBuilder()
  .setName("ping")
  .setDescription("Bot が動いているか確認します");
const help = new SlashCommandBuilder()
  .setName("help")
  .setDescription("Bot の機能と使い方を表示します");

const helpMessage = [
  "**GitHub 連携 Discord Bot の使い方**",
  "- `/help`：この案内を表示します。",
  "- `/ping`：Bot の動作を確認します。",
  "- `/readme`：連携先リポジトリの README 全文を表示します。`section` で「開発フロー」または「ロードマップ」を選べます。",
  "- `/git`：連携先リポジトリの `docs/development/git.md` 全文を表示します。",
  "- `/issue number:42`：Issue #42 のタイトル、状態、担当者、リンクを表示します。",
  "- `/token-expiry`：GitHub 読み取りトークンの有効期限と残り時間を表示します。",
  "",
  "**自動通知（設定済みの場合）**",
  "- トークンの有効期限まで残り3日以内になったときと、期限を過ぎたときに通知します。",
].join("\n");

client.once(Events.ClientReady, async (readyClient) => {
  try {
    expiresAt = await fetchTokenExpiry(githubReadToken);
    const guild = await readyClient.guilds.fetch(guildId);
    await guild.commands.create(ping.toJSON());
    await guild.commands.create(readmeCommand.setDefaultMemberPermissions(null).toJSON());
    await guild.commands.create(gitCommand.setDefaultMemberPermissions(null).toJSON());
    await guild.commands.create(issueCommand.setDefaultMemberPermissions(null).toJSON());
    await guild.commands.create(tokenExpiryCommand.toJSON());
    await guild.commands.create(help.toJSON());
    console.log(`Logged in as ${readyClient.user.tag}; /ping, /readme, /git, /issue, /token-expiry and /help are ready in ${guild.name}.`);

    if (reminderChannelId && expiresAt !== undefined) {
      const channel = await guild.channels.fetch(reminderChannelId);
      if (!channel?.isSendable()) {
        throw new Error("DISCORD_PUSH_CHANNEL_ID must point to a sendable channel in the configured server.");
      }

      startTokenReminder(expiresAt, async (content) => {
        await channel.send({ content, allowedMentions: { parse: [] } });
      });
    }
  } catch (error) {
    console.error("Could not finish Bot setup.", error);
    client.destroy();
    process.exitCode = 1;
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) {
    return;
  }

  try {
    if (interaction.commandName === ping.name) {
      await interaction.reply("Pong!");
    } else if (interaction.commandName === readmeCommand.name || interaction.commandName === gitCommand.name) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const [first, ...rest] = interaction.commandName === gitCommand.name
        ? await markdownMessages(githubRepository, githubReadToken, "git.md")
        : await markdownMessages(githubRepository, githubReadToken, "README", interaction.options.getString("section"));
      const allowedMentions = { parse: [] };
      await interaction.editReply({ content: first, allowedMentions });
      for (const content of rest) {
        await interaction.followUp({ content, allowedMentions, flags: MessageFlags.Ephemeral });
      }
    } else if (interaction.commandName === issueCommand.name) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const number = interaction.options.getInteger("number", true);
      const content = await issueMessage(githubRepository, number, githubReadToken);
      await interaction.editReply({ content, allowedMentions: { parse: [] } });
    } else if (interaction.commandName === tokenExpiryCommand.name) {
      await interaction.reply({ content: tokenExpiryMessage(expiresAt), flags: MessageFlags.Ephemeral });
    } else if (interaction.commandName === help.name) {
      await interaction.reply({ content: helpMessage, flags: MessageFlags.Ephemeral });
    }
  } catch (error) {
    console.error(`Could not reply to /${interaction.commandName}.`, error);
  }
});

try {
  await client.login(token);
} catch {
  console.error("Could not connect to Discord. Check DISCORD_TOKEN and your connection.");
  client.destroy();
  process.exitCode = 1;
}
