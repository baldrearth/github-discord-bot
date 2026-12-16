# GitHub 連携 Discord Bot

Discord から GitHub の README、`git.md`、Issue を確認できる Bot です。GitHub の読み取りトークンの有効期限が近づくと、指定したチャンネルに通知します。

## コマンド

| コマンド | できること |
| --- | --- |
| `/help` | コマンドと期限通知の使い方を表示 |
| `/ping` | `Pong!` という返信で Bot の起動を確認 |
| `/readme` | `main` ブランチの README 全文を表示 |
| `/readme section:開発フロー` | README の「開発フロー」だけを表示 |
| `/readme section:ロードマップ` | README の「ロードマップ」だけを表示 |
| `/git` | `main` ブランチの `docs/development/git.md` 全文と GitHub へのリンクを表示 |
| `/issue number:42` | Issue #42 のタイトル、状態、担当者、リンクを表示 |
| `/token-expiry` | GitHub 読み取りトークンの有効期限と残り時間を確認 |

`/readme`、`/git`、`/issue` は実行時に GitHub から情報を取得し、実行した本人にだけ返信します。指定した節がない場合は README へのリンクを、Issue 番号が PR の場合は PR へのリンクを表示します。Issue の状態は Open／Closed です。

## セットアップ

Node.js 22.12.0 以上を用意し、初回は次のコマンドで依存関係と設定ファイルを準備します。

```sh
npm ci
cp -n .env.example .env
```

`.env` に以下の値を設定します。

| 環境変数 | 設定する値 |
| --- | --- |
| `DISCORD_TOKEN` | Discord Bot のトークン |
| `DISCORD_GUILD_ID` | コマンドを登録する Discord サーバーの ID |
| `GITHUB_REPOSITORY` | 参照するリポジトリの `所有者名/リポジトリ名` |
| `GITHUB_READ_TOKEN` | 非公開リポジトリの読み取りや期限確認に使う GitHub トークン |
| `DISCORD_PUSH_CHANNEL_ID` | トークン期限の通知先チャンネル ID。通知が不要なら空欄 |

`npm start` で起動し、Discord で `/ping` を実行して動作を確認します。`.env` を変更したら Bot を再起動してください。

### 非公開リポジトリを読む

1. [GitHub の fine-grained token 作成画面](https://github.com/settings/personal-access-tokens/new)で、参照先のリポジトリを選びます。
2. `/readme` と `/git` には **Contents: Read-only**、`/issue` には **Issues: Read-only** を設定します。
3. 発行されたトークンを `GITHUB_READ_TOKEN` に設定します。

Bot はコマンド実行者の GitHub 権限にかかわらず、共通のトークンで情報を取得します。Discord のサーバー設定にある「連携サービス」で、コマンドの利用者を情報を共有してよいメンバーに限定してください。

### トークンの期限通知

Discord の開発者モードで通知先のチャンネル ID をコピーし、`DISCORD_PUSH_CHANNEL_ID` に設定します。Bot にはそのチャンネルの「チャンネルを表示」と「メッセージを送信」を許可してください。

Bot は起動時に GitHub API から有効期限を取得し、起動時とその後1時間ごとに残り時間を確認します。期限まで3日以内になったときと、期限を過ぎたときに通知します。期限を取得できない場合は通知せず、`/token-expiry` でその旨を表示します。再起動すると期限を再取得し、通知済みの状態もリセットされます。

## Tomsoya の Push・PR 通知

Tomsoya の Push と PR の作成・マージは、Tomsoya 側の GitHub Actions（`.github/workflows/discord.yml`）から Discord に直接通知します。Bot が停止中でも届きます。

通知先を変更するときは、Tomsoya の **Settings → Secrets and variables → Actions** で `DISCORD_WEBHOOK_URL` を更新します。**Actions → Discord 通知 → Run workflow** からテスト投稿できます。
