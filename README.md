<p align="center">
  <img src="public/aldustry-logo.svg" alt="Aldustry" width="320">
</p>

<p align="center">作りたいサイトや、変えたいところをひとこと</p>

Aldustry（アルダストリー）は、事業者のホームページを、チャットで新規作成・作り直し・更新・公開できるアプリです。あなたのパソコンの中で動き、作業はあなたが契約している AI エージェント（Claude Code か Codex）が行います。

公式ページ：https://aldustry.yuremono.workers.dev

## できること

- **一から作る**：事業のことをひとこと伝えると、文章と構成の下書きから始められます。写真がなければ無料素材を探すこともできます。
- **今のサイトから作り直す**：今のサイトの URL を伝えると、中身を読み取り、見やすいデザインで作り直します。
- **チャットで更新する**：「営業時間を変えて」「メニューを足して」と頼むと、中身だけを書き換えます。デザインは崩れません。
- **その場で確かめる**：作ったサイトは画面の右側にすぐ表示されます。パソコン・タブレット・スマホの幅で見られます。
- **見た目を自動で確かめる**：文字のはみ出しや崩れを、AI が画面を撮って確かめてから知らせます。
- **前の版に戻す**：変更のたびに版が残り、いつでも前の状態に戻せます。
- **公開する**：「公開する」を押すと、Cloudflare（サイトを無料で置けるサービス）に公開します。

## 必要なもの

- Mac、または Windows 10 / 11
- AI エージェントの有料プラン（Claude は Pro 以上、ChatGPT は Plus 以上）
- Google Chrome か Microsoft Edge（見た目の確認に使います）
- インターネット
- 空き容量 約2GB

管理者のパスワードは要りません。Aldustry 独自の料金はかかりません。

## インストール

1. [Releases](https://github.com/yuremono/aldustry/releases/latest) から、お使いのパソコンに合う zip をダウンロードします。
   - Mac：`aldustry-mac.zip`
   - Windows：`aldustry-windows.zip`
2. zip を開き、中の `README.txt` の手順に従います。10分ほどで終わります。
3. 終わると、ブラウザに Aldustry の画面（http://127.0.0.1:3456 ）が開きます。

パソコンを起動すると、Aldustry も自動で起動します。新しい版が出ると画面に知らせが出て、押すだけで更新できます。作ったサイトと設定は残ります。

## AI のモデル

チャットの入力欄で、AI のモデルと Reasoning effort を選べます。はじめは、サイト作りに十分なものが選ばれています。変えるときは、次より弱いものにしないでください。頼んだことの取り違えや、合わない写真選びが増えます。

- Claude：Claude Sonnet 5.5 の Medium 以上
- ChatGPT（Codex）：GPT-6 Luna の Extra high 以上、または GPT-6.1 Terra の Medium 以上

## 安心して使うために

- Aldustry は、あなたのパソコンの中だけで動きます。画面は、そのパソコンからしか開けません。
- AI エージェントのログインは、それぞれの公式の手順で行います。Aldustry がパスワードや API キーを預かることはありません。
- 作ったサイトのファイルは、あなたのパソコンの中に残ります。

## ライセンス

Aldustry は [Claudable](https://github.com/anymorph-ai/Claudable)（MIT License）をもとに作っています。Claudable の著作権表示とライセンスの全文は [LICENSE](LICENSE) にあります。
