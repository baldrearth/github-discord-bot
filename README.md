# GitHub 連携 Discord Bot

GitHub リポジトリの README や Issue を Discord から閲覧し、Push やプルリクエスト（PR）の通知を受け取る Bot です。連携先の GitHub リポジトリと Discord サーバーは `.env` で指定します。

## Discord コマンド

| コマンド | 動作 |
| --- | --- |
| `/help` | 使えるコマンドと自動通知の概要を、実行した本人にだけ表示します。 |
| `/ping` | `Pong!` と返信します。Bot の動作確認に使えます。 |
| `/readme` | 設定したリポジトリの `main` ブランチにある README の全文と GitHub へのリンクを表示します。 |
| `/readme section:開発フロー` | README の「開発フロー」節と、その節へのリンクを表示します。 |
| `/readme section:ロードマップ` | README の「ロードマップ」節と、その節へのリンクを表示します。 |
| `/issue number:42` | GitHub Issue #42 のタイトル、状態（Open／Closed）、担当者、リンクを表示します。 |
| `/token-expiry` | GitHub API から取得した読み取りトークンの有効期限と、期限を過ぎているかを、実行した本人にだけ表示します。 |

`/readme` と `/issue` は GitHub API から情報を取得し、実行した本人にだけ返信します。長い README の本文は複数のメッセージに分割されます。`/issue` の状態は Issue 自体の Open／Closed を指し、GitHub Projects のステータスは表示しません。PR の番号を指定すると、PR へのリンクを案内します。

現在の実装では、`/readme` の参照ブランチは `main`、節の選択肢は「開発フロー」と「ロードマップ」に固定されています。指定した節が対象の README にない場合は、README 全体へのリンクを案内します。

## GitHub 通知

設定した GitHub リポジトリから、以下のイベントを指定の Discord チャンネル（例: `#開発ログ`）へ通知します。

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
| `GITHUB_REPOSITORY` | 連携先 GitHub リポジトリの `所有者名/リポジトリ名`（例: `example-org/example-project`） |
| `GITHUB_READ_TOKEN` | `/readme` と `/issue` で共用する GitHub の読み取り用トークン。非公開リポジトリを読む場合に設定 |
| `DISCORD_PUSH_CHANNEL_ID` | GitHub 通知・トークン期限通知の送信先チャンネル ID |
| `GITHUB_WEBHOOK_SECRET` | GitHub の Webhook と共有するシークレット |
| `PORT` | Webhook の待ち受けポート。未指定時は `3000` |

`npm start` で Bot を起動します。`.env` を変更した場合は Bot を再起動してください。

### 非公開リポジトリの README・Issue を読む

1. [GitHub の fine-grained token 作成画面](https://github.com/settings/personal-access-tokens/new)で、`GITHUB_REPOSITORY` に設定したリポジトリを選びます。
2. `/readme` 用に **Contents: Read-only**、`/issue` 用に **Issues: Read-only** を設定します。両方を使う場合は、同じトークンに両方の権限を付けます。
3. 発行された値を `.env` の `GITHUB_READ_TOKEN` に設定し、Bot を再起動します。トークンの期限が切れたら、新しい値に差し替えて同様に再起動します。

`GITHUB_READ_TOKEN` を設定すると、`/readme` と `/issue` はデフォルトで Discord の「サーバーを管理」権限を持つメンバーに制限されます。必要に応じて、サーバー設定の「連携サービス」でコマンドを使えるロールを調整してください。Bot は実行者個人の GitHub 権限を確認しないため、非公開リポジトリの内容を共有できるメンバーだけに許可してください。

### トークンの期限通知を有効にする

Bot は起動時に GitHub API に問い合わせ、応答ヘッダーから有効期限を取得します。期限を取得できなかった場合は通知せず、`/token-expiry` に取得できなかったことを表示します。

通知を受け取るには `DISCORD_PUSH_CHANNEL_ID` にチャンネル ID を指定します。Bot は起動時と起動中の1時間ごとに取得済みの期限を確認し、残り3日以内になったときと、期限に達したときに通知します。GitHub Webhook の設定は不要です。

トークンを更新したら Bot を再起動します。通知済みの状態は再起動でリセットされます。`/token-expiry` は起動時に取得した期限を表示します。

### GitHub 通知を有効にする

Webhook 通知を使わない場合は `GITHUB_WEBHOOK_SECRET` を空欄にします。期限通知も使わない場合は `DISCORD_PUSH_CHANNEL_ID` も空欄にします。

1. Discord の開発者モードで通知先のチャンネル ID をコピーし、`DISCORD_PUSH_CHANNEL_ID` に設定します。Bot に「チャンネルを表示」と「メッセージを送信」を許可します。
2. `openssl rand -hex 32` でシークレットを生成し、`GITHUB_WEBHOOK_SECRET` に設定します。
3. Bot を起動し、GitHub からアクセスできる公開 HTTPS URL を Bot の `PORT` に転送します。ローカルで試す場合は HTTPS トンネルを使えます。
4. 連携先の GitHub リポジトリの **Settings → Webhooks → Add webhook** で、**Payload URL** に `https://公開ホスト名/webhooks/github`、**Content type** に `application/json`、**Secret** に手順 2 と同じ値を設定します。
5. **Let me select individual events** を選び、**Pushes** と **Pull requests** を有効にします。テストブランチへの Push や PR の作成で、Discord への通知と GitHub の **Recent Deliveries** を確認できます。

非公開リポジトリの通知にはコミットメッセージや PR タイトルが含まれます。通知先には、その情報を共有してよいメンバーだけが閲覧できるチャンネルを指定してください。
