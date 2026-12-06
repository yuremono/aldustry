# 制作に使えるスキル

## 同梱のスキル

サイトの `.claude/skills/<名前>/SKILL.md` を直接読んで使う。追加のインストールは不要。依頼に役立つものだけを使う。

| 依頼 | 名前 | 使い方 |
|---|---|---|
| 参考になるサイトを見たい | sankou-search | 雰囲気の近い実在サイトを探す |
| 何をどう載せるか相談したい | content-planning | 事業の情報から掲載順・掲載文・必要素材を整理する |
| 文字や余白の大きさをそろえたい | css-numbers | 見た目と指定値を保って CSS の数値を整える |
| 言葉だけではデザインを選べない | visual-preview | 案件の文章・素材を使った見本を並べて選んでもらう |

## 外部から追加できるスキル

新規作成・作り直しで方向を検討するときや、見た目・文章などの相談を受けたとき、役立つものがあれば「何がどう変わるか」を依頼主の言葉で提案する。全件を列挙しない。通常の制作は同梱の手段で進められる。既に導入済みならそのスキルを読む。

追加前に入手先と必要なツール・アカウント・費用の有無を調べて説明し、依頼主が選んだものだけをサイトの `.claude/skills/<名前>/` に置く。下表の公式の版からスキル本体・参照資料・必要なスクリプト・ライセンスを取得する。作者の私用環境、他の案件、パソコン全体にはインストールしない。入手した手順を読んで依存する機能の有無を確かめ、追加料金や外部送信が必要なら先に知らせる。確認用のデータや参考にした第三者の素材を公開用サイトにコピーしない。

| 名前 | 用途 | 取得先 | ライセンス |
|---|---|---|---|
| hallmark | 見た目の方向を決め、新規ページに個性を出す | [公式のスキル](https://github.com/Nutlope/hallmark/tree/04977e15f3dfd6ee4b74c887dac3eb52665d6c92/skills/hallmark) | MIT |
| unslop | 既存画面の余白や文字の強弱、定型的な見せ方を改善する | [公式のスキル](https://github.com/heydamir/unslop/tree/8091f22aaf303843caf45528541f746b4767e3de/skills/unslop) | CC BY 4.0 |
| frontend-design | ページの構成と表現をまとめて設計する | [公式のスキル](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design) | Apache-2.0 |
| gemini-frontend-design | 配色・文字・写真・動きをそろえる | [公式のスキル](https://github.com/google-gemini/demolab/tree/6a5e364114af46a31afd64f833a41e3d83271da6/skills/gemini-frontend-design) | Apache-2.0 |
| taste-skill | 題材に合う画面構成を検討する | [公式のスキル](https://github.com/Leonxlnx/taste-skill/tree/952435f63acece7d2fcb4b4d3c1786c1c43603e0/skills/taste-skill) | MIT |
| anything-frontend-art-direction | 目的や参考資料から見た目の方針を決める | [公式のスキル](https://github.com/RNA4219/anything-frontend-art-direction/tree/046e42c7de149373993109cf4a211a577b1c3bcc) | MIT |
| frontend-skill | ページの主役と情報の強弱を設計する | [公式のスキル](https://github.com/nexu-io/open-design/tree/de4359c6ee6b4f36f9585b7d6c146e26ccb7f2bf/skills/frontend-skill) | Apache-2.0 |
| logo-design | ロゴの案を作り、小さな表示でも識別できるか確認する | [公式のスキル](https://github.com/kaankiziltug/logo-design-skill/tree/e9eaddc07895575253d6663320354a708f53e955/skills/logo-design) | MIT |
| make-font | 参照した書体の特徴からフォントを作る | [公式のスキル](https://github.com/arla6ka/design.how/tree/1ce5304466db2ba47a7a7524603e86df77c702bd/skills/make-font) | MIT |
| yomiyasu | 日本語の意味を保ちながら読みやすく推敲する | [公式のスキル](https://github.com/nanaism/yomiyasu/tree/3979c750b5e1fe9892bd47bb354f0fb51d534ff2/skills/yomiyasu) | MIT |
