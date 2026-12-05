# Aldustry LP 書き出し指示書

aldustry-lp.pen の「Aldustry LP」フレームを HTML/CSS にするときに読む。.pen を見ただけでは分からない決まりをここに書く。

## 背景の重なり

- ページ全体の地は紙のテクスチャ1枚（generated/paper.png）。CSS では body に `background: #F2ECE0 url(paper.png)` を並べ敷き（repeat）し、`background-attachment: fixed` で固定する。.pen では並べ敷きができないため、`bg_paper` フレームに 1920px 四方の画像（paper-1920.jpg）を縦に並べて表している。`bg_paper` は書き出さない。
- セクションに単色の背景（ベタ塗り）を付けない。抑揚は、紙の地の上に重ねる絵の層で付ける。
  - mv：多色の帯（ribbons-cut.png）を下半分に全幅で重ねる。
  - trades：道具の色面（shapes.png）を全幅で敷く。
  - steps（青）・publish（ピンク）・needs（黄）：ちぎれ紙のリソ刷り色面（band-*-trim.png）を、セクションの上下に 60px はみ出させて全幅に敷く（`top/bottom: -60px; background-size: 100% 100%`）。steps の見出しと本文は白。
  - cta：放射する弧（bg-arcs.png）を cover で敷く。左に文字、右の弧の上に Aldus と弟子。
  - footer：わき上がる形と紙ふぶき（bg-confetti.png）を cover で敷き、上の余白に印・Festina lente・説明・コピーライトを置く。
  - publish：2列。左に見出しと本文、右に子どもたちの群像（幅 800px）。
- セクションの順：header・mv・asks・steps・publish・trades・yours・needs・cta・footer。
- 人物と小物の画像は紙の地を抜いた透過 PNG（*-trim.png）。地の色を付け直さない。

## キャラクター

- 主役は Aldus Manutius をリソグラフ風の2頭身にしたもの。脇役として、同じ格好の弟子の女の子（girl-run・girl-stand・girl-duo）、校正係（c-scholar）、丸い帽子の子どもたち（s-kids・s-kids2）を出す。
- 人物は画面の内側（本文の側）を向かせる。外側を向く絵は `magick -flop` で反転した画像を使う（mv は d-talk-flop.png）。
- 画風はすべてリソグラフ風（ピンク・イエロー・ブルー・グリーン・オレンジ・墨のインク、網点、版ずれ、紙の粒）。写真・ほかの画風を混ぜない。
- 吹き出しの中の文字（mv_bubble、asks の返事）は、画像の吹き出しの内側を測った範囲の中央に置いている。画像の大きさを変えたら、位置も比例して直す。

## 見出しと文字

- 見出しに句読点を入れない。区切りは改行かスペースで表す。
- 見出しは和文だけにする。「How to ask」のような英字のラベルは付けない。英字は奥付の「Festina lente」だけ。
- mv の見出しは縦書き（`writing-mode: vertical-rl`）。白い帯は1列ごとの背景で、右の列から読む（話してつくる → 話してなおす）。
- 和文は Zen Kaku Gothic New（見出し 900、本文 500）。欧文は Instrument Serif のイタリック。
- 色・文字サイズ・余白は .pen の variables と同じ名前のカスタムプロパティにする（mc・sc・ac・bc・tx・gr、h1FZ〜bodyFZ、section-block・section-inline）。

## 幅

- コンテンツ幅 1440px（左右 240px）。帯・群像・色面はキャンバス全幅。
