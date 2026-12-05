# Aldustry の LP の作り方

Aldustry の公式ページ（https://aldustry.yuremono.workers.dev ）は、Aldustry の作者が、下の道具とサービスを使って作った。Aldustry が依頼主のために作るサイトとは作り方が違う。同じ質を目指すときの参考にする。

ファイル：`index.html`・`styles.css`・`main.js`（ビルドなしの静的サイト）、`img/`（画像）。計画書は `plan.md`、デザインを HTML にするときの決まりは `EXPORT.md`。

## 流れ

1. 参考サイトを探す。SANKOU! から候補を集め、気に入った3サイトの良いところを組み合わせる方針にした（sankou-search スキル）。
2. 計画を決める。読む人・目的・画面サイズ・配色・書体・セクションの順を `plan.md` に書く。
3. 絵を作る。主役は Aldus Manutius をリソグラフ風の2頭身にした人物。弟子・子どもたち・印刷道具・紙の地・色の帯を同じ画風で生成した。
4. デザインを作る。pen.dev（Pencil）でページ全体を組み、色・文字サイズ・余白を変数にした。
5. HTML と CSS にする。`EXPORT.md` の決まりに従い、デザインの変数を同じ名前のカスタムプロパティにした。
6. 動きを付ける。見出しを1文字ずつ出し、助手のスプライトが紙束を投げると文字が出る演出を `main.js` に書いた。
7. 確かめる。ヘッドレスのブラウザで各画面幅を撮り、1枚ずつ見て直した。文章は推敲のスキルで直した。

## 使った道具とサービス

| 用途 | 使ったもの | 入手先・備考 |
|---|---|---|
| 参考サイト探し | sankou-search スキル | Aldustry に同梱（`.claude/skills/sankou-search`） |
| デザイン | pen.dev（Pencil） | https://pen.dev/ 。MCP で Claude Code から操作した |
| 画像の生成 | Codex CLI の画像生成（OpenAI） | https://github.com/openai/codex 。OpenAI のアカウントが要る |
| 画像の加工 | ImageMagick（左右反転・切り抜き）、cwebp（WebP への変換） | https://imagemagick.org/ 、https://developers.google.com/speed/webp |
| ロゴ | EB Garamond Italic（OFL）の文字をアウトライン化 | https://fonts.google.com/specimen/EB+Garamond |
| 書体 | Zen Kaku Gothic New、Instrument Serif（Google Fonts） | https://fonts.google.com/ |
| CSS の数値 | css-numbers スキル（作者の手元のスキル） | 一部の決まりは aldustry スキルの「build.mjs と style.css を書く」に入れてある |
| 画面の確認 | ヘッドレスのブラウザでの撮影 | aldustry スキルの `shoot.mjs` で同じことができる |
| 判断の補助 | TypeSafe の Jev（候補の絞り込み・画像の判定） | https://typesafe.ai/ 。有料・API キーが要る |
| 公開 | Cloudflare Workers | aldustry スキルの `publish.mjs` |

## 依頼主の環境で同じことをするとき

- 有料のサービスやアカウントが要るもの（Codex、Jev、pen.dev）は、依頼主が自分で登録して使う。費用がかかることを先に伝え、依頼主が決める。
- API キーなどの認証情報は、依頼主本人が公式の手順で設定する。エージェントは値を聞かない・表示しない・ファイルに書かない。
- 画像の生成を使わないなら、依頼主の写真を使う。
