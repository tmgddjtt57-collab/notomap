# 作品の自動取り込みの手引き

Instagram の公式アカウントと Slack を30分おきに確認して、新しい作品を地図に載せます。
ふだんの操作は要りません。Slack の投稿に ⚠️ が付いたときだけ、内容を確かめてください。

## 載る順番の決まり

**公開の合図は Instagram です。** Slack に先に届いた作品は、同じ作品が Instagram に出るまで待ちます。
地図の日付は Instagram の公開日時になるので、並びはいつも公式の順番と同じです。

| 起きたこと | 地図 | Slack の投稿に付く印 |
|---|---|---|
| Slack に作品が届いた | まだ載らない | 👀 |
| 同じ作品が Instagram に出た | 載る | ✅ |
| Instagram だけに出た | 載る | （投稿がないので付かない） |
| 座標や写真が足りない | 載らない | ⚠️ と、スレッドに理由 |

- 作品と見なすのは、`Archive 148` のように番号が書かれた投稿だけです。お知らせや雑談には反応しません。
- 写真は、Slack に同じ写真の原寸があればそれを、なければ Instagram の写真を使います。同じ写真かどうかは、番号ではなく絵を見比べて決めます。
- 手で載せた作品、手で直した作品、手で消した作品には触れません。
- Instagram であとから直したり消したりしても、地図は変わりません。地図の編集画面で直してください。

### 順番を変えたいとき

Slack の作品の投稿に、絵文字を付けるか1行書き足します。

| すること | 結果 |
|---|---|
| 🗺️（`:world_map:`）を付ける | Instagram を待たずに載せる |
| 🚫（`:no_entry_sign:`）を付ける | Instagram に出ても載せない |
| 本文かスレッドに `公開日: 2026-12-30 18:00` と書く | その日時に載せる |

先に載せた作品は、Instagram に出たときに、公式の本文・日時・写真にそろいます。

### ⚠️ が付いたとき

スレッドに理由が書かれています。座標が足りないときは、Google マップで場所を長押しすると出る数字（例: `37.1234, 136.5678`）をスレッドに返信すると、次の確認で載ります。写真が足りないときは、スレッドに写真を送ってください。

---

## はじめの設定

費用はかかりません。1 と 2 はどちらから始めてもかまいません。
Instagram だけでも動きます。Slack だけのときは、🗺️ か公開日で指示した作品だけが載ります。

> **鍵の扱い** 1 と 2 で作る長い文字は、パスワードと同じものです。貼り付けるのは、3 の GitHub の画面だけにしてください。チャット・メール・Slack には貼らないでください。

### 1. Instagram の鍵を作る

用意するもの

- **公式アカウントがプロアカウントであること。** Instagram アプリのプロフィール → 右上の「≡」→「アカウントの種類とツール」で確かめます。個人用なら「プロアカウントに切り替える」を押します。
- 公式アカウントでログインできること。持ち主が別の人なら、7 と 9 の操作だけその人に頼みます。
- Facebook のアカウント

手順（画面が英語のときの名前をかっこに書いています）

1. <https://developers.facebook.com/apps/> を開き、Facebook でログインします。初めてのときは、案内に沿って開発者として登録します。
2. 「アプリを作成（Create app）」を押し、アプリ名（例: `notomap`）とメールアドレスを入れて進みます。
3. ユースケースの一覧で「Instagram でメッセージとコンテンツを管理（Manage messaging & content on Instagram）」を選びます。
4. ビジネスポートフォリオを聞かれたら、**必ず1つ選びます。** 選ばないと、6 の画面が出ません。まだなければ <https://business.facebook.com/> で作ってから戻ります。
5. そのまま「アプリを作成」まで進みます。アプリの審査（App Review）や公開は要りません。
6. 左の「ユースケース（Use cases）」→「カスタマイズ（Customize）」→「統合ログインによる API 設定（API setup with Unified login）」を開きます。
7. 「アクセストークンを生成（Generate access tokens）」の「アカウントを追加（Add account）」を押し、**公式アカウント**で Instagram にログインします。
8. アカウント名のそばに出る、`17841` で始まる番号を控えます。
9. 「トークンを生成（Generate token）」を押して許可します。
   - 権限を選べるときは `instagram_basic` と `business_management` を入れます。
   - 期限を選べるときは「無期限（Never）」にします。
10. `EAA` で始まる長い文字が出ます。**一度しか表示されない**ので、すぐにコピーして 3 で登録します。

> Meta の画面はよく変わるので、名前や順番が少し違うことがあります。
> 以前に作ったアプリでは「Instagram ログインによる API 設定（API setup with Instagram login）」になり、鍵は `IG` で始まります。その鍵でも動き、期限（60日）は自動で延びます。

### 2. Slack の鍵を作る

1. パソコンで [この設定でアプリを作るリンク](https://api.slack.com/apps?new_app=1&manifest_json=%7B%22display_information%22%3A%7B%22name%22%3A%22notomap%22%2C%22description%22%3A%22%E5%B1%8A%E3%81%84%E3%81%9F%E4%BD%9C%E5%93%81%E3%82%92%E3%80%81%E3%81%AE%E3%81%A8%E3%81%AE%E3%81%8A%E3%81%A8%E7%BE%8E%E8%A1%93%E9%A4%A8%E3%83%87%E3%82%B8%E3%82%BF%E3%83%AB%E3%83%9E%E3%83%83%E3%83%97%E3%81%AB%E8%BC%89%E3%81%9B%E3%81%BE%E3%81%99%22%7D%2C%22features%22%3A%7B%22bot_user%22%3A%7B%22display_name%22%3A%22notomap%22%2C%22always_online%22%3Atrue%7D%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22bot%22%3A%5B%22channels%3Ahistory%22%2C%22channels%3Aread%22%2C%22groups%3Ahistory%22%2C%22groups%3Aread%22%2C%22files%3Aread%22%2C%22reactions%3Aread%22%2C%22reactions%3Awrite%22%2C%22chat%3Awrite%22%5D%7D%7D%2C%22settings%22%3A%7B%22org_deploy_enabled%22%3Afalse%2C%22socket_mode_enabled%22%3Afalse%2C%22token_rotation_enabled%22%3Afalse%7D%7D) を開き、Slack にログインします。
2. 作品が届くワークスペースを選び、「Next」→「Create」と進みます。
   - 設定の欄が空のときは、下の「アプリの設定」を貼り付けます。
3. 「Install to （ワークスペース名）」を押し、「許可する」を押します。
   - 管理者の承認が必要と出たら、Slack の管理者に頼みます。
4. 左の「OAuth & Permissions」を開き、「Bot User OAuth Token」の「Copy」を押します。`xoxb-` で始まる文字です。3 で登録します。
5. Slack に戻り、**作品が届くチャンネル**を開いて、`/invite @notomap` と送ります。チャンネルが複数あれば、それぞれで送ります。

> 読めるのは、招待したチャンネルに直接送られた投稿だけです。ダイレクトメッセージと、スレッドの中だけに送られた作品は読めません。

<details><summary>アプリの設定（リンクがうまく開かないとき）</summary>

<https://api.slack.com/apps> →「Create New App」→「From a manifest」→ ワークスペースを選んで「Next」→ JSON の欄の中身を消して、これを貼り付けます。

```json
{
  "display_information": {
    "name": "notomap",
    "description": "届いた作品を、のとのおと美術館デジタルマップに載せます"
  },
  "features": {
    "bot_user": {
      "display_name": "notomap",
      "always_online": true
    }
  },
  "oauth_config": {
    "scopes": {
      "bot": [
        "channels:history",
        "channels:read",
        "groups:history",
        "groups:read",
        "files:read",
        "reactions:read",
        "reactions:write",
        "chat:write"
      ]
    }
  },
  "settings": {
    "org_deploy_enabled": false,
    "socket_mode_enabled": false,
    "token_rotation_enabled": false
  }
}
```

</details>

### 3. GitHub に鍵を登録する

1. [鍵の登録画面](https://github.com/tmgddjtt57-collab/notomap/settings/secrets/actions/new) を開きます。
2. 「Name」に下の表の名前、「Secret」にコピーした文字を入れて、「Add secret」を押します。
3. 残りも同じように登録します。

| Name（このとおりに入力） | Secret に貼るもの |
|---|---|
| `INSTAGRAM_TOKEN` | 1-10 の `EAA` で始まる文字 |
| `INSTAGRAM_ID` | 1-8 の `17841` で始まる番号 |
| `SLACK_TOKEN` | 2-4 の `xoxb-` で始まる文字 |

登録した文字は、あとから見ることはできません。入れ直しはできます。

### 4. 確かめてから、始める

1. [自動取り込みの画面](https://github.com/tmgddjtt57-collab/notomap/actions/workflows/auto-import.yml) を開きます。
2. 右の「Run workflow」を押し、「確認だけ（地図は変わりません）」のまま、緑の「Run workflow」を押します。
3. 1分ほどして画面を読み込み直し、いちばん上の「作品の自動取り込み」を押すと、結果が出ます。次の3つを確かめます。
   - Instagram のアカウント名が、公式アカウントのものか
   - Slack の「Archive 番号のある作品」が 0 件になっていないか
   - 「次の取り込みで載る作品」に、おかしなものがないか
4. よければ、もう一度「Run workflow」を押し、「取り込みを始める・今すぐ取り込む」を選んで実行します。

これで、あとは30分おきに自動で動きます（GitHub が混んでいると遅れることがあります）。

最初の取り込みで載るのは、そのとき地図にあるいちばん大きい番号より新しい作品です。それより古い番号の抜けは、結果に一覧が出ます。載せたいときは「過去の抜けもまとめて取り込む」を選んで実行します。

---

## うまくいかないとき

[自動取り込みの画面](https://github.com/tmgddjtt57-collab/notomap/actions/workflows/auto-import.yml) で、いちばん上の実行を開くと理由が書かれています。

| 書かれていること | すること |
|---|---|
| Instagram の鍵が使えません | 1-9 で鍵を作り直し、[登録した鍵の一覧](https://github.com/tmgddjtt57-collab/notomap/settings/secrets/actions) の `INSTAGRAM_TOKEN` の鉛筆から入れ替えます |
| 読み取りを許可しませんでした | `INSTAGRAM_ID` の番号を確かめます。合っていれば、1-9 で `business_management` も入れて鍵を作り直します |
| 鍵がどのアカウントのものか分かりません | 1-8 の番号を `INSTAGRAM_ID` に登録します |
| 投稿の本文が1件も読めません | 鍵が `IG` で始まるときは、1 の手順で新しくアプリを作り、`EAA` で始まる鍵に替えます |
| Slack の鍵が使えません・権限が足りません | 2 をやり直し、`SLACK_TOKEN` を入れ替えます |
| 招待されていません | 作品が届くチャンネルで `/invite @notomap` と送ります |
| 次の回にやり直すこと | 一時的な失敗です。何もしなくて大丈夫です |

1-6 の画面や 1-9 の鍵が出てこないときは、次を試します。

- 「設定（Configuration）」を先に作るように言われたら、アクセストークンの種類は「System-user access token」、期限は「Never」、アセットは「Instagram accounts」、権限は `instagram_basic` と `business_management` を選びます。
- 7 で追加できないときは、左の「アプリの役割（App roles）」→「役割（Roles）」→「人を追加（Add People）」→「Instagram テスター（Instagram Tester）」に公式アカウントを入れます。そのあと、ブラウザの Instagram の設定にある「アプリとウェブサイト」→「テスターへの招待」で承認します。

## 止める・設定を変える

- **止める** [自動取り込みの画面](https://github.com/tmgddjtt57-collab/notomap/actions/workflows/auto-import.yml) の右上の「…」→「Disable workflow」。同じ場所の「Enable workflow」で再開します。
- **Slack に届いたらすぐ載せる** [config.mjs](https://github.com/tmgddjtt57-collab/notomap/edit/main/automation/config.mjs) の `slackTiming: "official"` を `"arrival"` に書き換え、「Commit changes」を押します。使う絵文字や、写真をどちらから取るかも、ここで変えられます。

## 開発者向け

`run.mjs` が全体の流れ、`lib/plan.mjs` が何を載せるかの判断です。本文の解析・自治体の判定・feed の生成は `app.js` の関数を借りています。控えは `data/auto-import.json` に置き、公開前の作品の中身はどこにも書きません。

```
cd automation && npm ci && npm test
```
