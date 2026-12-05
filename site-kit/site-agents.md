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

## 見た目のためのスキル（紹介する）

sankou-search は同梱していて、`.claude/skills/sankou-search` にある。見た目の方向を決めるときに使ってよい。

下は、デザインやフロントエンドのために公開されているスキル。同梱していない。

- 作り直しを始める前と、依頼主が見た目に不満を言ったときに、合いそうなものを1〜3個、何が変わるかを一言ずつ添えて紹介する。
- 入れるかどうかは依頼主が決める。返事なしに入れない。
- 入れるときは、リポジトリのスキルのフォルダを `.claude/skills/<名前>/` に写す。入れたスキルも、上の決まりと aldustry スキルの判定の範囲で使う。

| 名前 | 向いていること | 入手先（スキルのフォルダ） | ライセンス |
|---|---|---|---|
| hallmark | 見た目の方向をくじで決め、AI っぽい定番の作りを避けて新しいページを作る。決まりをスクリプトで確かめる | https://github.com/Nutlope/hallmark | MIT |
| unslop | できたページの AI っぽさ（光る装飾・絵文字・ばらばらの余白・大げさな言葉）を見直して整える | https://github.com/heydamir/unslop （skills/unslop） | CC BY 4.0 |
| frontend-design | Anthropic 公式。量産品に見えない UI を作るための指針 | https://github.com/anthropics/skills （skills/frontend-design） | Apache-2.0 |
| gemini-frontend-design | 依頼に合わせた配置・色・書体・画像・動きでページを作る | https://github.com/google-gemini/demolab （skills/gemini-frontend-design） | Apache-2.0 |
| taste-skill | 定番から外れた、趣味の良いデザインの判断を足す | https://github.com/Leonxlnx/taste-skill | リポジトリの LICENSE を見る |
| anything-frontend-art-direction | 題材と目的から配色・書体・余白・構図を選ぶ | https://github.com/RNA4219/anything-frontend-art-direction | リポジトリの LICENSE を見る |
| frontend-skill | 見た目の良い LP・Web サイトを作る | https://github.com/nexu-io/open-design （skills/frontend-skill） | Apache-2.0 |
| logo-design | ロゴを設計し、SVG で作る | https://github.com/kaankiziltug/logo-design-skill （skills/logo-design） | MIT |
| make-font | 好きなフォントに近いオープンライセンスのフォントを作る | https://github.com/arla6ka/design.how （skills/make-font） | MIT |
