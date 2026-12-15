import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { escapeMarkdown } from "discord.js";

type RepositoryEvent = {
  repository: { full_name: string };
  sender: { login: string };
};

type PushEvent = RepositoryEvent & {
  ref: string;
  deleted: boolean;
  compare: string;
  commits: { id: string; message: string }[];
};

type PullRequestEvent = RepositoryEvent & {
  action: string;
  number: number;
  pull_request: {
    title: string;
    html_url: string;
    merged: boolean;
    head: { ref: string };
    base: { ref: string };
  };
};

type WebhookOptions = {
  port: number;
  repository: string;
  secret: string;
  send: (content: string) => Promise<void>;
};

function formatPush(push: PushEvent): string {
  const branch = escapeMarkdown(push.ref.slice("refs/heads/".length, 180));
  const sender = escapeMarkdown(push.sender.login.slice(0, 80));
  const commits = push.commits.slice(-5).map((commit) => {
    const subject = commit.message.split(/\r?\n/, 1)[0].trim() || "（メッセージなし）";
    return `- \`${commit.id.slice(0, 7)}\` ${escapeMarkdown(subject.slice(0, 100))}`;
  });
  const omitted = push.commits.length - commits.length;

  const summary = [
    `**Push: ${escapeMarkdown(push.repository.full_name)}**`,
    `ブランチ: **${branch}** ｜ 投稿者: **${sender}**`,
    ...commits,
    ...(omitted > 0 ? [`ほか ${omitted} 件`] : []),
  ].join("\n");
  return appendLink(summary, push.compare);
}

function formatPullRequest(event: PullRequestEvent): string | undefined {
  const { action, pull_request: pullRequest } = event;
  const opened = action === "opened";
  if (!opened && !(action === "closed" && pullRequest.merged)) {
    return;
  }

  const status = opened ? "作成" : "マージ";
  const authorLabel = opened ? "作成者" : "マージした人";
  const title = escapeMarkdown(pullRequest.title);
  const source = escapeMarkdown(pullRequest.head.ref);
  const target = escapeMarkdown(pullRequest.base.ref);
  const sender = escapeMarkdown(event.sender.login);
  const summary = [
    `**PR ${status}: #${event.number} ${title}**`,
    `ブランチ: **${source}** → **${target}** ｜ ${authorLabel}: **${sender}**`,
  ].join("\n");

  return appendLink(summary, pullRequest.html_url);
}

function appendLink(summary: string, url: string): string {
  const link = `\n<${url}>`;
  if (link.length > 500) {
    return summary.slice(0, 2000);
  }
  const limit = 2000 - link.length;
  return (summary.length > limit ? `${summary.slice(0, limit - 1)}…` : summary) + link;
}

export function startGitHubWebhook({ port, repository, secret, send }: WebhookOptions) {
  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/webhooks/github") {
      response.writeHead(404).end();
      return;
    }

    const signature = request.headers["x-hub-signature-256"];
    if (typeof signature !== "string" || !/^sha256=[a-f0-9]{64}$/.test(signature)) {
      response.writeHead(401).end();
      return;
    }

    try {
      const chunks: Buffer[] = [];
      let bytes = 0;
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > 25 * 1024 * 1024) {
          response.writeHead(413, { Connection: "close" }).end();
          return;
        }
        chunks.push(chunk);
      }

      const body = Buffer.concat(chunks, bytes);
      const expected = createHmac("sha256", secret).update(body).digest();
      if (!timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"))) {
        response.writeHead(401).end();
        return;
      }

      const event = request.headers["x-github-event"];
      if (event !== "push" && event !== "pull_request") {
        response.writeHead(204).end();
        return;
      }

      let payload: PushEvent | PullRequestEvent;
      try {
        payload = JSON.parse(body.toString("utf8"));
      } catch {
        response.writeHead(400).end();
        return;
      }

      if (payload?.repository?.full_name?.toLowerCase() !== repository.toLowerCase()) {
        response.writeHead(204).end();
        return;
      }

      let content: string | undefined;
      if (event === "push" && "ref" in payload &&
          payload.ref.startsWith("refs/heads/") && !payload.deleted) {
        content = formatPush(payload);
      } else if (event === "pull_request" && "pull_request" in payload) {
        content = formatPullRequest(payload);
      }

      if (content) {
        await send(content);
      }
      response.writeHead(204).end();
    } catch (error) {
      console.error("Could not process GitHub webhook.", error);
      response.writeHead(500).end();
    }
  });

  return server.listen(port, () => {
    console.log(`GitHub webhook listening on port ${port} at /webhooks/github.`);
  });
}
