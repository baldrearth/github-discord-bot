import { Client, Events, GatewayIntentBits, MessageFlags, SlashCommandBuilder } from "discord.js";
import { startGitHubWebhook } from "./github-webhook.ts";
import { readmeCommand, readmeMessages } from "./readme.ts";

const token = process.env.DISCORD_TOKEN?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim();

if (!token || !guildId || !/^\d{17,20}$/.test(guildId)) {
  console.error("Set DISCORD_TOKEN and DISCORD_GUILD_ID in .env.");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const pushChannelId = process.env.DISCORD_PUSH_CHANNEL_ID?.trim();
const githubRepository = process.env.GITHUB_REPOSITORY?.trim();
const githubReadmeToken = process.env.GITHUB_README_TOKEN?.trim();
const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET?.trim();
const port = Number(process.env.PORT ?? "3000");
const ping = new SlashCommandBuilder()
  .setName("ping")
  .setDescription("Bot が動いているか確認します");

client.once(Events.ClientReady, async (readyClient) => {
  try {
    const guild = await readyClient.guilds.fetch(guildId);
    await guild.commands.create(ping.toJSON());
    await guild.commands.create(readmeCommand.toJSON());
    console.log(`Logged in as ${readyClient.user.tag}; /ping and /readme are ready in ${guild.name}.`);

    if (pushChannelId || webhookSecret) {
      if (!pushChannelId || !githubRepository || !webhookSecret ||
          !Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("Set DISCORD_PUSH_CHANNEL_ID, GITHUB_REPOSITORY, GITHUB_WEBHOOK_SECRET and a valid PORT.");
      }

      const channel = await guild.channels.fetch(pushChannelId);
      if (!channel?.isSendable()) {
        throw new Error("DISCORD_PUSH_CHANNEL_ID must point to a sendable channel in the configured server.");
      }

      const server = startGitHubWebhook({
        port,
        repository: githubRepository,
        secret: webhookSecret,
        send: async (content) => {
          await channel.send({ content, allowedMentions: { parse: [] } });
        },
      });
      server.on("error", (error) => {
        console.error("Could not start the GitHub webhook server.", error);
        client.destroy();
        process.exitCode = 1;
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
    } else if (interaction.commandName === readmeCommand.name) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const section = interaction.options.getString("section");
      const [first, ...rest] = await readmeMessages(githubRepository, section, githubReadmeToken);
      const allowedMentions = { parse: [] };
      await interaction.editReply({ content: first, allowedMentions });
      for (const content of rest) {
        await interaction.followUp({ content, allowedMentions, flags: MessageFlags.Ephemeral });
      }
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
