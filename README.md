# test

## Discord で README を見る

- `/readme`：ゲーム側 `Tomsoya` の `main` にある README の全文とリンクを表示します。
- `/readme section:開発フロー` または `/readme section:ロードマップ`：該当節の本文だけを表示します。
- 長い本文は複数のメッセージに分け、実行した人にだけ表示します。

通知と同じ `GITHUB_REPOSITORY` を使います。ゲーム側リポジトリが非公開の場合、本文を取得するには対象リポジトリの **Contents: Read-only** を許可した fine-grained GitHub トークンを `.env` の `GITHUB_README_TOKEN` に設定してください。
設定すると、Discord で `/readme` を使えるユーザーは全文を読めます。必要なら Discord の連携設定でコマンドの利用者を制限してください。

## GitHub Push・PR 通知

ゲーム側の `Tomsoya` リポジトリへのブランチの Push を Discord に通知します。
通知には投稿者、ブランチ、最大5件のコミットメッセージ、GitHub の変更比較リンクが含まれます。
PR を作成またはマージしたときも、同じチャンネルに PR 番号・タイトル・ブランチ・実行者・PR リンクを通知します。

1. Discord の開発者モードで通知先（例: `#開発ログ`）を右クリックして、チャンネル ID をコピーします。Bot に「チャンネルを表示」と「メッセージを送信」を許可します。
2. Bot リポジトリの `.env` に次を追加します。`DISCORD_TOKEN` と `DISCORD_GUILD_ID` は既存の値を使います。

   ```dotenv
   DISCORD_PUSH_CHANNEL_ID=通知先のチャンネルID
   GITHUB_REPOSITORY=GitHubの所有者名/Tomsoya
   GITHUB_WEBHOOK_SECRET=生成したシークレット
   PORT=3000
   ```

   シークレットは `openssl rand -hex 32` で生成し、`.env` と GitHub の Webhook 設定に同じ値を入力します。
3. `npm start` で Bot を起動します。GitHub がアクセスできるよう、HTTPS の公開 URL から Bot の `PORT` にリクエストを転送します。ローカルで試す場合は HTTPS トンネルを使えます。
4. GitHub のゲーム側リポジトリで **Settings → Webhooks → Add webhook** を開きます。**Payload URL** に `https://公開ホスト名/webhooks/github`、**Content type** に `application/json`、**Secret** に上のシークレットを設定します。**Let me select individual events** を選び、**Pushes** と **Pull requests** にチェックを入れて保存します。設定済みの場合は、既存の Webhook を編集してイベントを追加できます。
5. ゲーム側のテストブランチにコミットを Push するか、PR を作成して通知先を確認します。受信結果は Webhook の **Recent Deliveries** でも確認できます。
