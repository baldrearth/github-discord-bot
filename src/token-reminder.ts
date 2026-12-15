import { SlashCommandBuilder } from "discord.js";

const hour = 60 * 60 * 1000;

export const tokenExpiryCommand = new SlashCommandBuilder()
  .setName("token-expiry")
  .setDescription("GitHub 読み取りトークンの有効期限を表示します");

export async function fetchTokenExpiry(token: string | undefined): Promise<number | undefined> {
  if (!token) {
    return undefined;
  }

  try {
    const response = await fetch("https://api.github.com/user", {
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    const header = response.headers.get("github-authentication-token-expiration");
    const expiresAt = header ? Date.parse(header) : NaN;
    if (response.ok && Number.isFinite(expiresAt)) {
      return expiresAt;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function tokenExpiryMessage(expiresAt: number | undefined): string {
  if (expiresAt === undefined) {
    return "GitHub API から読み取りトークンの有効期限を取得できませんでした。";
  }

  const timestamp = Math.floor(expiresAt / 1000);
  const status = Date.now() >= expiresAt ? "期限切れ" : "期限前";
  return `GitHub 読み取りトークンの有効期限: <t:${timestamp}:F>（<t:${timestamp}:R>）\n状態: ${status}`;
}

export function startTokenReminder(
  expiresAt: number,
  send: (content: string) => Promise<unknown>,
): NodeJS.Timeout {
  let lastSent: "soon" | "expired" | undefined;
  let sending = false;

  async function check() {
    const remaining = expiresAt - Date.now();
    if (remaining > 72 * hour || sending) {
      return;
    }

    const status = remaining <= 0 ? "expired" : "soon";
    if (status === lastSent) {
      return;
    }

    const timestamp = `<t:${Math.floor(expiresAt / 1000)}:F>`;
    const message = status === "expired"
      ? `GitHub 読み取りトークンの有効期限（${timestamp}）を過ぎました。`
      : `GitHub 読み取りトークンの有効期限（${timestamp}）まで残り3日以内です。`;
    sending = true;
    try {
      await send(`${message} トークンを更新したら \`GITHUB_READ_TOKEN\` を差し替え、Bot を再起動してください。`);
      lastSent = status;
    } catch (error) {
      console.error("Could not send the GitHub token expiration reminder.", error);
    } finally {
      sending = false;
    }
  }

  void check();
  return setInterval(() => void check(), hour).unref();
}
