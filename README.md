# Tomsoya Discord Bot

ゲーム側の `Tomsoya` リポジトリの README を Discord から閲覧し、Push やプルリクエスト（PR）の通知を受け取る Bot です。

## Discord コマンド

| コマンド | 動作 |
| --- | --- |
| `/ping` | `Pong!` と返信します。Bot の動作確認に使えます。 |
| `/readme` | `Tomsoya` の `main` ブランチにある README の全文と GitHub へのリンクを表示します。 |
| `/readme section:開発フロー` | README の「開発フロー」節と、その節へのリンクを表示します。 |
| `/readme section:ロードマップ` | README の「ロードマップ」節と、その節へのリンクを表示します。 |

`/readme` の返信は実行した本人にだけ表示されます。長い本文は複数のメッセージに分割されます。

## GitHub 通知

設定した `Tomsoya` リポジトリから、以下のイベントを指定の Discord チャンネル（例: `#開発ログ`）へ通知します。

| イベント | 通知内容 |
| --- | --- |
| ブランチへの Push | ブランチ名、投稿者、直近最大 5 件のコミット、差分へのリンク |
| PR の作成・マージ | PR 番号とタイトル、変更元・変更先ブランチ、作成者またはマージした人、PR へのリンク |

タグの Push、ブランチ削除、マージせずに閉じた PR は通知対象外です。

## セットアップ

Node.js 22.12.0 以上が必要です。`npm ci` で依存関係をインストールし、`.env.example` を元に `.env` を作成します。

| 環境変数 | 設定値 |
| --- | --- |
| `DISCORD_TOKEN` | Discord Bot のトークン |
| `DISCORD_GUILD_ID` | コマンドを登録する Discord サーバーの ID |
| `GITHUB_REPOSITORY` | ゲーム側リポジトリの `所有者名/Tomsoya` |
| `GITHUB_README_TOKEN` | 非公開リポジトリの README を読む場合に設定。対象を `Tomsoya` に限定し、**Contents: Read-only** を付与した GitHub の fine-grained トークン |
| `DISCORD_PUSH_CHANNEL_ID` | GitHub 通知先の Discord チャンネル ID |
| `GITHUB_WEBHOOK_SECRET` | GitHub の Webhook と共有するシークレット |
| `PORT` | Webhook の待ち受けポート。未指定時は `3000` |

`npm start` で Bot を起動します。`.env` を変更した場合は Bot を再起動してください。

### GitHub 通知を有効にする

通知を使わない場合は、`DISCORD_PUSH_CHANNEL_ID` と `GITHUB_WEBHOOK_SECRET` の両方を空欄にします。

1. Discord の開発者モードで通知先のチャンネル ID をコピーし、`DISCORD_PUSH_CHANNEL_ID` に設定します。Bot に「チャンネルを表示」と「メッセージを送信」を許可します。
2. `openssl rand -hex 32` でシークレットを生成し、`GITHUB_WEBHOOK_SECRET` に設定します。
3. Bot を起動し、GitHub からアクセスできる公開 HTTPS URL を Bot の `PORT` に転送します。ローカルで試す場合は HTTPS トンネルを使えます。
4. ゲーム側リポジトリの **Settings → Webhooks → Add webhook** で、**Payload URL** に `https://公開ホスト名/webhooks/github`、**Content type** に `application/json`、**Secret** に手順 2 と同じ値を設定します。
5. **Let me select individual events** を選び、**Pushes** と **Pull requests** を有効にします。テストブランチへの Push や PR の作成で、Discord への通知と GitHub の **Recent Deliveries** を確認できます。
