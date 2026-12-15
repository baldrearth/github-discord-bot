import { SlashCommandBuilder } from "discord.js";

const sections = ["開発フロー", "ロードマップ"];

export const readmeCommand = new SlashCommandBuilder()
  .setName("readme")
  .setDescription("連携先リポジトリの README 本文を表示します")
  .addStringOption((option) => option
    .setName("section")
    .setDescription("表示する項目")
    .addChoices(...sections.map((name) => ({ name, value: name }))));

function sectionLink(readmeUrl: string, section: string): string {
  return `[${section}](${readmeUrl}#${encodeURIComponent(section)})`;
}

export async function readmeMessages(
  repository: string | undefined,
  section: string | null,
  token: string | undefined,
): Promise<string[]> {
  if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    return ["`.env` の `GITHUB_REPOSITORY` に `所有者名/リポジトリ名` を設定してください。"];
  }

  const readmeUrl = `https://github.com/${repository}/blob/main/README.md`;
  const link = section ? sectionLink(readmeUrl, section) : `[GitHub で README を開く](${readmeUrl})`;
  try {
    const headers = new Headers({ Accept: "application/vnd.github.raw+json" });
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch(`https://api.github.com/repos/${repository}/readme?ref=main`, {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return [`README を取得できませんでした。非公開の場合は Bot の GitHub 読み取り設定を確認してください。\n${link}`];
    }

    const markdown = await response.text();
    if (!section) {
      return splitMessages(`${link}\n\n${markdown.trim() || "（本文なし）"}`);
    }

    const headings = [...markdown.matchAll(/^##[ \t]+(.+?)[ \t]*\r?$/gm)];
    const index = headings.findIndex((heading) => heading[1] === section);
    if (index === -1) {
      return [`README に「${section}」が見つかりませんでした。\n[README を開く](${readmeUrl})`];
    }

    const heading = headings[index];
    const text = markdown.slice(heading.index + heading[0].length, headings[index + 1]?.index).trim();
    return splitMessages(`${link}\n\n${text || "（本文なし）"}`);
  } catch {
    return [`README を取得できませんでした。時間をおいて再試行してください。\n${link}`];
  }
}

function splitMessages(text: string): string[] {
  const limit = 1900;
  const messages: string[] = [];
  while (text.length > limit) {
    const newline = text.lastIndexOf("\n", limit);
    const end = newline > 0 ? newline : limit;
    messages.push(text.slice(0, end));
    text = text.slice(end).replace(/^\n/, "");
  }
  if (text) {
    messages.push(text);
  }
  return messages;
}
