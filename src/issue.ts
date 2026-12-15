import { escapeMarkdown, SlashCommandBuilder } from "discord.js";

export const issueCommand = new SlashCommandBuilder()
  .setName("issue")
  .setDescription("連携先リポジトリの GitHub Issue の概要を表示します")
  .addIntegerOption((option) => option
    .setName("number")
    .setDescription("GitHub Issue の番号")
    .setMinValue(1)
    .setRequired(true));

type GitHubIssue = {
  title: string;
  state: "open" | "closed";
  assignees: { login: string }[];
  pull_request?: unknown;
};

export async function issueMessage(
  repository: string | undefined,
  number: number,
  token: string | undefined,
): Promise<string> {
  if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    return "`.env` の `GITHUB_REPOSITORY` に `所有者名/リポジトリ名` を設定してください。";
  }

  const link = `[GitHub で #${number} を開く](https://github.com/${repository}/issues/${number})`;
  try {
    const headers = new Headers({ Accept: "application/vnd.github+json" });
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch(`https://api.github.com/repos/${repository}/issues/${number}`, {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 404 || response.status === 410) {
      return `Issue #${number} が見つからないか、閲覧権限がありません。\n${link}`;
    }
    if (!response.ok) {
      return `Issue を取得できませんでした。GitHub の読み取り権限を確認するか、時間をおいて再試行してください。\n${link}`;
    }

    const issue: GitHubIssue = await response.json();
    if (issue.pull_request) {
      return `#${number} はプルリクエストです。\n[GitHub で PR を開く](https://github.com/${repository}/pull/${number})`;
    }
    const title = escapeMarkdown(issue.title.slice(0, 300));
    const assignees = issue.assignees.map(({ login }) => escapeMarkdown(login)).join("、");
    return [
      `**#${number} ${title}**`,
      `状態: ${issue.state === "open" ? "Open" : "Closed"}`,
      `担当者: ${assignees || "未割り当て"}`,
      link,
    ].join("\n");
  } catch {
    return `Issue を取得できませんでした。時間をおいて再試行してください。\n${link}`;
  }
}
