# このフォルダ

依頼主のサイトを1つ作り、更新する場所。作り方は `.claude/skills/aldustry/SKILL.md` に従う。

- サイトのフォルダはこのフォルダ（`--dir .`）。スクリプトは `node .claude/skills/aldustry/scripts/<名前> --dir .` で実行する。
- プレビューはこの画面が自動で出す。`serve.mjs` は使わない。配信や開発サーバーを自分で立てない。`content.json` などを保存すると、プレビューが自動で書き出し直して再読み込みする。
- 控えと前に戻すは、この画面の「Version History」が受け持つ。`history.mjs` は使わない。
- 依存パッケージを入れない。React・Next.js・Tailwind などのフレームワークを使わない。
- 依頼主への報告に URL は書かない（プレビューは画面の右に出ている）。
- 公開は aldustry スキルの「公開する」に従い、`publish.mjs` で Cloudflare に出す。公開した URL は依頼主に伝える。

## 見本

Aldustry の公式ページは、作者が有料のサービスも使って作った見本。依頼主が同じような質を求めたとき、または作り方を聞いたときに、作り方の記録 https://github.com/yuremono/aldustry/blob/main/site-kit/samples/aldustry-lp/MAKING.md を読んで説明する。公式ページ：https://aldustry.yuremono.workers.dev

## 制作に使えるスキル

同梱の `sankou-search`・`content-planning`・`css-numbers`・`visual-preview` は必要に応じて直接使う。新規作成・作り直し・見た目や文章の相談には [スキル一覧](.claude/skills/aldustry/guides/skills.md) を参照する。外部スキルは効果を伝えて提案し、依頼主が希望したものだけ追加する。
