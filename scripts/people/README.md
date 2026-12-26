# 人の作り手

ゲームのキャラクリエイトのように、数値と型で1人を決めます。顔、体、髪、服、靴、小物、表情、姿勢、6つの動きまで作り、セル調（2階調の塗りと輪郭線）で描きます。顔の立体感を強めると、顔には中間の色も付きます。絵やスキャンの素材は使わず、全部を計算で作ります。画面もサーバーも要らない関数が本体です。設計と採点の経緯は [`spec/avatar-character-creator-2026-12-24.md`](../../spec/avatar-character-creator-2026-12-24.md) にあります。

| 命令 | すること | 出す所 |
| --- | --- | --- |
| `bun scripts/people/make.ts --seed 12 --out person.glb` | 1人を GLB にして終わる。`--json person.json` なら、画面の「数値」で出した人。骨70本と、動き `idle`・`walk`・`run`・`wave`・`talk`・`nod` が入る。影と輪郭線も絵と形に入れるので、素の `GLTFLoader` でも描いた絵に見える。1人 1.2〜2.3 MB。場面の光で照らしたいときは `--plain`（影も線も入れない。約1.1 MB） | `--out` で指した所 |
| `bun scripts/people/creator.ts` | つまみと絵で人を作る画面を、1つの HTML にする。そのまま開けば動く。通信はしない | `verification-reports/people/creator.html`（git の対象外） |
| `bun scripts/people/look.ts [名前…]` | 確認の一覧の絵を撮る。何も付けなければ全部。`lineup-1`〜`3`（番号だけの24人が3組）、`crowd`（番号だけの100人）、`examples-1`〜`3`（出来合いの36人）、`faces`、`hair`、`hats`、`world-<世界>`、`tops`、`overs`、`bottoms`、`patterns`、`blocks`、`marks`、`shoes`、`shoulders`、`waists`、`slungs`、`ways`、`moods`、`poses`、`walk`、`origins`、`sexes`、`ages`、`brows`、`beards`、`bodies`、`contour`、`eyes`、`nose`、`mouth`、`ears` | `verification-reports/people/<名前>.webp`（git の対象外） |
| `bun scripts/people/reduce.ts <GNM の3つのファイルがあるフォルダー>` | `people.bin` を作り直す。頂点、寸法、表情の選び方を変えたときだけ要る | `scripts/people/people.bin`（git に残す） |

## 外見の特徴で設定を探す

顔、髪、体形の観察を1人1枚の JSON にまとめる。画像を読むことと、どの特徴が大切かを判断するのは作り手の役割。数値のつまみと型の選択は [検索処理](portrait-search.ts) が行う。名前、人物番号、既存の人物の設定は入力に含めない。

```json
{
  "age": 48,
  "sex": "woman",
  "traits": {
    "tilt": { "level": "low", "importance": "main" },
    "opening": "normal",
    "jaw": "high",
    "mouthWidth": "high",
    "shoulders": "low",
    "waist": "low"
  },
  "hair": { "length": "jaw", "texture": "straight", "flow": "side", "colour": "black" },
  "finish": { "expression": "smile" }
}
```

上の例を `card.json` に保存した場合は `bun scripts/people/find-portrait.ts card.json`。4枚までファイル名を並べられる。出力は `verification-reports/people-feature-search-2026-12-26/custom/`。正面と斜めを上下に並べた `faces.webp`、全身の `bodies.webp`、入力・人物設定・測定結果の `results.json` が入る。同じ場所に再度出すと上書きする。

- [入力項目の一覧](portrait-card.ts)にある `age`（18〜85歳）、`sex`（`woman`、`man`、`neutral`）、`traits` を書く。分からない項目は省く。強さは `veryLow`、`low`、`normal`、`high`、`veryHigh` の5段階。例えば `tilt` は下がり目からつり目、`opening` は細い目から大きく開いた目、`jaw` はあごの幅、`shoulders` は肩幅。目印には `main`、判断しにくい所には `uncertain` を付けられる。
- 髪の `texture` は巻き具合、`flow` は流れ、`volume` は頭頂の高さ、`sides` は横への広がり、`forehead` は額の露出。顔の `traits.forehead` は骨格上の額の高さ。眼鏡、ひげ、目元の影や表情は `finish` に書く。
- 短い直毛の横分けは `"hair": {"parting":"9:1","frontLift":"high","sweep":"veryHigh"}` のように指定する。`parting` は正面から見た左と右の分量の目安。七三、八二、九一とその逆を選べる。`frontLift` で分け目の上の立ち上がり、`sweep` で反対のこめかみまで流す強さを変える。作成画面では「髪」で「七三」を選び、「分け目」で左右を、「七三・分け目の深さ」で端への寄せ方を調整する。
- `traits.noseToMouth` は鼻の下から口の中央までの距離。`finish.browGrey` は眉の白髪、`finish.lowerLid` は下まぶたのふくらみの陰影。`finish.squint` と `finish.pout` は目を細める強さと口をすぼめる強さで、指定した表情に重ねて使える。
- `traits.noseBridge` は左右の目頭から鼻筋までの奥行き。`projection` は鼻先の出。`arch` で眉山の高さを眉全体の傾きと別に探す。ひげの `circle` は口とあご、`trimmed` はあごの両側まで短く整えたひげ。
- `finish.relief` は顔の立体感。新しく検索するときは `veryHigh` が既定で、`veryLow` で従来の塗りと加齢の強さに戻る。年齢による頬とまぶたの動き、笑うときの下まぶたや口の開きにも効く。作成画面の「全体」の「肌」に「顔の立体感」、眉の調整に「眉山の高さ」がある。従来の人物設定を開くと、どちらも0から始まる。
- 新しく検索した人は `portrait: true` を保存する。目頭の間には鼻の付け根を収め、笑顔の口幅は頬の余白に合わせて広げる。以前の設定は従来の寸法で開く。`finish.expression` が `smile` か `grin` のとき、`traits.mouthWidth` は笑った顔の口幅。広がる量は自動で探し、`finish.smileWidth` で指定もできる。
- `balance` に `widerEye`（開いている目）、`higherBrow`（高い眉）、`higherCorner`（高い口角）を指定する。画面に向かって `left`、`slightLeft`、`even`、`slightRight`、`right` の5段階。新しい人は未指定なら左右同じ。作成画面では「目」「眉とひげ」「鼻と口」に左右差のつまみがあり、正の値で画面右が開くか高くなる。
- `bun scripts/people/portrait-balance.ts 正面写真.webp 観察カード.json` で、写真から左右差だけを自動で付けた観察カードを標準出力に書く。入力写真には正面を向いた1人を使う。Mac の Swift と Vision を使い、外部に送信しない。観察カードを省くと左右差だけを返す。写真の代わりに[特徴点の JSON](portrait-balance.ts) も読める。目と眉は左右2組の輪郭、唇は外周の点列。右が x の正、上が y の正で、単位は画素。
- `report.errors` の `steps` は指定から何段階ずれたか。負なら小さすぎる。原則は無表情で測る。笑顔の口幅は `basis: "smile"` が付き、`measured` に笑顔での値、`neutral` に無表情の値が入る。体の寸法は自然対数で記録し、`Math.exp(measured - initial)` で元の体形との比が分かる。髪の外形は `report.hair` に分けた。色と表情は指定から直接決める。これらの数に人物の識別率という意味はない。
- コードで使うときは `const find = portraitSearch(model)` とし、`find(card)` で1人を作る。`find(changes, previous.person)` は直前の人を基準に、指定した部位を再検索する。年代だけ変えるなら同じ性別と希望の年齢を指定し、`traits: {}` とする。髪形を指定し直すときはその髪全体の希望を書く。すでに「七三」で前髪がある場合は、分け目、立ち上がり、横に流す量の一つだけでも差し替えられる。

再現試験は `bun test/people-feature.fixture.ts` で4人、`bun test/people-holdout.fixture.ts` で答え合わせの3人を作る。出力は上記の `custom/` と並ぶ `four/`、`holdout/`。下記の数値を指定した試験とは別に走る。[検証記録](../../spec/people-feature-search-2026-12-26.md)に各列の順と目視した結果がある。

`bun test/people-revised.fixture.ts` で答え合わせ後に2人を見直した結果を `review/` に出す。正面の `changes.webp` と斜めの `angle.webp` は左から初回、髪とひげだけ変更、顔の特徴も修正。`parting.webp` は顔を固定して七三、八二、九一、一九とした比較。

`bun test/people-actors.fixture.ts` で、トム・クルーズとシルベスター・スタローンの[観察カード](../../test/people-actors.fixture.ts)から各1案を検索し、同じ順で `actors/` に出す。過去の検索結果は読み込まない。

同じ2人の2026年の写真を基にした[観察カード](../../test/people-recent.fixture.ts)は `bun test/people-recent.fixture.ts` で再検索する。出力は `verification-reports/people-face-depth-2026-12-26/recent/`。[顔の立体感と加齢の検証記録](../../spec/people-face-depth-2026-12-26.md)に従来の結果との違いを記した。

`bun test/people-balance.fixture.ts 写真1.webp 写真2.webp` は同じ2枚の観察カードで各1回検索し、同じ人に写真から左右差を加えた結果も比べる。写真を両方省くとカードだけで検索する。出力は `verification-reports/people-face-balance-2026-12-26/`。[笑顔と左右差の検証記録](../../spec/people-face-balance-2026-12-26.md)に測り方と限界を記した。

## 顔と体形を比べる試験

`bun test/people-portrait.fixture.ts` で、アルトマン、アモデイ、ピチャイ、ベゾスの順に静止画を撮ります。`verification-reports/people-portrait-test/all/` に正面と斜めの顔、全身、体形の前後比較、各人の設定を出します。`bun test/people-portrait.fixture.ts altman pichai` のように名前を絞ると、指定順で別のフォルダーに出します。指定できる名前は `altman`、`amodei`、`pichai`、`bezos` です。

[試験用の入力](../../test/people-portrait.fixture.ts)には、写真を見て見積もった顔の特徴、髪形、眼鏡、表情と体形を記しています。`fitFace` で骨格を求め、同じ特徴から眉の高さや口幅などの線画用の値も決めます。4人とも同じ番号、服、立ち方です。

`comparison.webp` と `side.webp` は上段が体形の指定を空にした人、下段が指定を加えた人です。`ratios.json` は着衣前のモデルで下段の寸法を上段の寸法で割った値です。1より小さければその部分が細く、身長なら低くなっています。体形の指定と比率は描き分けを確かめるためのもので、本人の実測値ではありません。

## 人の決め方

```ts
import { settled } from "./asked";
import { dresser } from "./dress";
const { dress } = dresser(model);
dress(settled({ seed: 12 })); // 番号だけ。同じ番号はいつも同じ人
dress(settled({ seed: 12, sex: -1, age: 34, origin: { asian: 0.7, white: 0.3 },
	kinds: { eyes: "long" }, face: { noseSize: 0.6 }, body: { height: 1, muscle: 1.2 },
	hair: { kind: "bob" }, wear: { top: "turtleneck", bottom: "wide" }, pose: "pockets", mood: { smile: 0.8 } }));
dress(settled({ seed: 12, costume: "gaslight.inventor" })); // 19世紀末の発明家。服、靴、髪、帽子、色がそろう
dress(settled({ seed: 13, costume: "medieval", wear: { topColour: "#4c658c" } })); // 中世の誰か。上の色だけ書いた物
```

指定しない所は番号で決まります。人から受け取った JSON は、先に `understood` に通します（知らない名前を落とし、数を範囲の中に収める）。似た人が並ばない大勢は `crowd.ts` で作ります。

| 項目 | 中身 |
| --- | --- |
| `seed`、`bodySeed` | 人の番号。体だけ別の番号にできる |
| `sex`、`age`、`variety` | 女 -1 から男 1、18歳から、平均からの離れ方 |
| `looks`、`drawn` | 顔の整い方と、絵らしさ（大きい目、小さい鼻）。どちらも 0 から 1 |
| `origin` | 中東系・アジア系・白人系・黒人系。割合で混ぜられる。分け方は GNM の頭の生成器のまま。効くのは顔立ちと、番号で決まる肌・髪・目の色の出やすさ。体型には効かない |
| `kinds` | 固定の型。輪郭12、目14、鼻12、口10、耳6 |
| `face`、`body` | つまみ81本と23本 |
| `costume` | 衣装。世界と役（`ancient.teacher`）か、世界だけ（`ancient`） |
| `hair` | 髪35型、かぶり物22種、薄くなり方3通りと、長さ・量・分け目 |
| `wear` | 上57種、上着33種、下28種、履物11種、柄21種とその大きさ・太さ・色、切り替え9種、胸の印6種、肩に掛ける布、腰に巻く物、かばん、手袋、靴下、眼鏡、耳飾り、首飾り、時計、帯、色、開けたボタン、まくった袖と裾 |
| `look` | 眉15種、ひげ11種、髪18色、目6色、入れ墨、肌・眉・化粧などの数値。`tint`（0〜1）と `hue`（色相の角度。0 赤・120 緑・210 青）を書くと、現実には無い肌の色を重ねる。明るさは元の肌のまま。書かなければ付かない |
| `times` | 体を何倍の大きさにするか（1〜4）。巨人用。シアターで演じる人だけに効き、作る画面と書き出す GLB は元の大きさのまま |
| `mood`、`pose` | 表情8つの強さと、立ち姿10種 |

### 衣装

`costume` の1語で、時代と役に合う服、靴、髪、かぶり物、持ち物、色がそろいます。12の世界に111の役があります。名前の正本は `costumes.ts` が読む `worlds/` の表です。

| 世界 | 中身 | 役の数 |
| --- | --- | --- |
| `today` | 今のふだん着。番号だけで決まる人は、ここから出る | 19 |
| `work` | 料理人、医師、駅員、工事の人など、今の仕事 | 18 |
| `occasion` | 結婚、喪服、卒業式、寝間着、雨の日、球技など | 12 |
| `oldJapan` | 昔話の日本 | 9 |
| `taisho` | 明治・大正の日本 | 5 |
| `ancient` | 古代の地中海と中東 | 8 |
| `medieval` | 中世のヨーロッパとおとぎ話 | 13 |
| `gaslight` | 19世紀末から1920年代 | 8 |
| `midcentury` | 1930〜1970年代 | 5 |
| `lands` | 各地で今も着る服。服の名前で呼ぶ | 9 |
| `future` | 近い未来 | 3 |
| `stage` | 影の人と語り手 | 2 |

- **書いた物 → 衣装 → 番号** の順に強い。衣装と一緒に書いた欄だけが替わる。ワンピースの役に、丈の短い上だけを書いたときなど、下に何も残らないときは、合う下を補う。
- その世界にしか無い服を1つ頼むと、`costume` を書かなくても、ほかの所がその世界の物で決まる。
- その時代に無い物（眼鏡、腕時計、染めた髪など）は付かない。書けば付く。
- 衣装は、顔立ちと肌の色を決めない。昔の日本と明治・大正だけは、書かなければアジア系の顔立ちになる。
- 役は、服を決め打ちせず2〜4通りから番号で選ぶ。同じ役の人を並べても、写しにならない。
- 兵士と騎士は、長衣とマントで出る。鎧とかぶとは作っていない。

### 布と持ち物

- **柄**（`pattern`・`overPattern`・`bottomPattern`）は、`patternSize`（0.5〜2.5倍）、`patternBold`（0〜1）、`patternColour`（2つ目の色）で変えられる。
- **切り替え**（`blocks`・`overBlocks`）は、袖だけ、胸から上、左右、裾、袖口などを `blocksColour` の布にする。**印**（`mark`）は胸に付く抽象的な形で、文字や実在の印は無い。
- **重ねる物**は、肩（`shoulders`：マント、短いケープ、ショール）、腰（`waist`：前掛け、胸当ての付いた前掛け、腰に巻いた上着）、ひもで掛ける物（`slung`：肩掛けかばん、背負いかばん、斜めの帯）、手袋（`gloves`）。
- **着方**は、`undone`（前を開ける）、`rolled`（裾を折る）、`pushed`（袖をまくる）。
- マント、ショール、肩掛けかばんの人は、歩くとき、腕を後ろへあまり振らない（かばんは掛けた側だけ）。

### つまみ

- **寸法**のつまみ（鼻の幅、えらの幅など）は、「その寸法を持つ、いちばんありそうな人」を解く。値は人のばらつき何個ぶんか。0 は変えない。
- **造形**のつまみ（目の大きさ、耳のとがりなど）は、場所を決めて直接動かす。実在の範囲を越えられる。1 で見て分かる変化になる。
- 端は `dials.ts` にある。皮膚が折れ重なる手前で止めている。
- 性別による体つきの差は体格調査のおおよその値、年齢のたるみやしわは手で決めた物で、学習した物ではない。

## 作り

- 体に付く物は全部 `Piece`（休めの姿勢の形、面、骨4本までの重み、塗りの絵）です。立ち姿も動きも、骨の回転だけで決まります。
- 服は、中くらいの体で骨の重みと「下に隠れる肌」を決め、縫うのは1人ずつその人の体に合わせます。上に重なる服の下で見えない所は描きません。
- 長い裾は、前後2本ずつの骨にぶら下がり、脚の前後に合わせて動きます。脇の布は、そちら側の脚の骨に付きます。ひざより上で終わるスカートや、前の開かない上着とワンピースは、左右の太ももだけに付きます。下に長いスカートやワンピースを重ねたときは、そちらと同じ付け方にします。
- 袖の無い服の腕ぐりは、底が丸く、わきの真下がいちばん低くて外にあります。
- 肩・腰・ひもの物は、服を着せたあとの体の外側を測って、その上に載せます。骨の重みは、すぐ下の服と肌からもらいます。
- 髪は、その人の頭から先細りの房を生やし、頭・首・服の外へ押し出しながら垂らします。
- 肌と目は、画面では場所から計算して塗り、GLB では小さな絵に焼きます。輪郭線は、画面では材質で、GLB では裏返した外側の殻で描きます。

| ファイル | 役目 |
| --- | --- |
| `asked.ts`、`chance.ts`、`crowd.ts`、`understood.ts` | 頼める内容、番号で決まる所、大勢、外から来た値の確かめ |
| `costumes.ts`、`worlds/*.ts`、`dressing.ts`、`folk.ts` | 衣装の一覧、世界ごとの服と役の表、役から1人ぶんを選ぶ所（昔の日本だけは `folk.ts`） |
| `cloths.ts`、`laid-on.ts` | 番号で決まる柄・切り替え・印と、重ねる物・着方。色みのある色を3つまでに抑える |
| `person.ts`、`numbers.ts`、`sculpt.ts`、`figure.ts` | 数値から頂点と骨の位置を解く所と、顔と体の造形 |
| `contour.ts`、`eye-drawn.ts` | 輪郭と目の、手で決めた曲線。型を足すときはここに1組足す |
| `choices.ts`、`dials.ts`、`examples.ts` | 型と色の一覧、つまみの名前と端、出来合いの36人 |
| `dress.ts`、`piece.ts`、`rig.ts`、`pose.ts`、`motion.ts` | 1人の組み立て、部品の形、骨、立ち姿、動き |
| `hair*.ts`、`wear*.ts`、`shoes*.ts`、`extras*.ts` | 髪とひげ、服、靴、小物。種類を足す所は `hair.ts`、`wear-tops.ts`、`wear-overs.ts`、`wear-bottoms.ts`、`shoes-kinds.ts` と、その世界だけの服は `worlds/` の表。前で合わせる服は `wear-crossed*.ts` |
| `wear-cloth.ts`、`wear-blocks.ts` | 柄の表と、切り替え・印の表。1つ足すのは、表の1つ |
| `hat-shapes.ts`、`hair-veils.ts`、`hair-cloths.ts` | 形のある帽子（山とつばの数値の表）、頭から垂れる布、手ぬぐい |
| `over-body.ts`、`laid-over.ts`、`capes.ts`、`aprons.ts`、`slung.ts`、`straps.ts` | 服の上に重ねる物。体の外側と骨の重みを測る所、重ねる順、肩の布、前掛け、かばん、ひもと結び目 |
| `jaw.ts`、`finer.ts` | あごの縁に当たる点を選ぶ所と、頭の輪郭の辺を半分に割って滑らかにする所 |
| `paint.ts`、`paint-beard.ts`、`toon.ts`、`scene.ts`、`actor.ts` | 肌と目の塗り、塗りのひげ、2階調と輪郭線、照明とカメラ、画面の上の1人 |
| `file.ts`、`laid.ts`、`make.ts` | GLB の書き出し |
| `creator*`、`page-*.ts` | 作る画面 |
| `look.ts`、`sheet-page.ts`、`studio.ts` | 確認の絵。画面なしのブラウザーで描く |
| `reduce.ts`、`measures.ts`、`moods.ts`、`npz.ts`、`model.ts` | 元のデータを縮める所と、その形式 |

試験は `test/people*.test.ts`（形、しわ、立ち姿、服の重なり、衣装の表、帽子と髪、かばん・マントと腕）と、画面と GLB を確かめる `browser/people.spec.ts` です。

## できないこと

- 硬い物（鎧、かぶと、宇宙服のヘルメット）は無い。
- 座る、物を持つ、踊るなどの動きは無い。動きは、待機、歩く、走る、手を振る、話す、うなずくの6つ。
- 髪と裾は骨で動くだけで、揺れの計算はしない。
- 近くで見ると、髪の生え際や服のしわは手描きの絵より単純に見える。

## 元のデータとライセンス

`people.bin` は、Google の [GNM](https://github.com/google/gnm)（Generative aNthropometric Model）の `gnm_body.npz`・`gnm_head.npz`・`identity_decoder_model.npz` を変えた物です。ライセンスは Apache License 2.0 で、写しは [`GNM-LICENSE.txt`](GNM-LICENSE.txt) にあります。変えた所は次のとおりです。

- 頂点を 37,105 から 15,019 に減らし、歯と舌を外した。顔を一番細かく残した。
- 人ごとの差を1バイトの整数に丸めた。体の差は161方向から、効き目の大きい72方向を選んだ。
- 体の差が目のまわりをゆがめないように、眼球とまぶたがひとまとまりで動くようにした。
- 頭の生成器から、性別と系統ごとの平均の顔と、その中のばらつきだけを取り出した。
- 383個の表情の成分から、ほほえみ、笑い、まばたきなど8つの表情だけを解いて残した。
