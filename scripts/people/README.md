# 人の作り手

ゲームのキャラクリエイトのように、数値と型で1人を決めます。顔、体、髪、服、靴、小物、表情、姿勢、6つの動きまで作り、セル調（2階調の塗りと輪郭線）で描きます。絵やスキャンの素材は使わず、全部を計算で作ります。画面もサーバーも要らない関数が本体です。設計と採点の経緯は [`spec/avatar-character-creator-2026-12-24.md`](../../spec/avatar-character-creator-2026-12-24.md) にあります。

| 命令 | すること | 出す所 |
| --- | --- | --- |
| `bun scripts/people/make.ts --seed 12 --out person.glb` | 1人を GLB にして終わる。`--json person.json` なら、画面の「数値」で出した人。骨70本と、動き `idle`・`walk`・`run`・`wave`・`talk`・`nod` が入る。影と輪郭線も絵と形に入れるので、素の `GLTFLoader` でも描いた絵に見える。1人 1.2〜2.0 MB。場面の光で照らしたいときは `--plain`（影も線も入れない。約1.1 MB） | `--out` で指した所 |
| `bun scripts/people/creator.ts` | つまみと絵で人を作る画面を、1つの HTML にする。そのまま開けば動く。通信はしない | `verification-reports/people/creator.html`（git の対象外） |
| `bun scripts/people/look.ts [名前…]` | 確認の一覧の絵を撮る。何も付けなければ全部。`lineup-1`〜`3`（番号だけの24人が3組）、`crowd`（番号だけの100人）、`examples-1`〜`3`（出来合いの36人）、`faces`、`hair`、`hats`、`tops`、`overs`、`bottoms`、`patterns`、`shoes`、`moods`、`poses`、`walk`、`origins`、`sexes`、`ages`、`brows`、`beards`、`bodies`、`contour`、`eyes`、`nose`、`mouth`、`ears` | `verification-reports/people/<名前>.webp`（git の対象外） |
| `bun scripts/people/reduce.ts <GNM の3つのファイルがあるフォルダー>` | `people.bin` を作り直す。頂点、寸法、表情の選び方を変えたときだけ要る | `scripts/people/people.bin`（git に残す） |

## 人の決め方

```ts
import { settled } from "./asked";
import { dresser } from "./dress";
const { dress } = dresser(model);
dress(settled({ seed: 12 })); // 番号だけ。同じ番号はいつも同じ人
dress(settled({ seed: 12, sex: -1, age: 34, origin: { asian: 0.7, white: 0.3 },
	kinds: { eyes: "long" }, face: { noseSize: 0.6 }, body: { height: 1, muscle: 1.2 },
	hair: { kind: "bob" }, wear: { top: "turtleneck", bottom: "wide" }, pose: "pockets", mood: { smile: 0.8 } }));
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
| `hair` | 髪35型、かぶり物6種、薄くなり方3通りと、長さ・量・分け目 |
| `wear` | 上26種、上着16種、下22種、履物11種、柄、眼鏡、耳飾り、首飾り、時計、帯、タイツ、色、袖まくり |
| `look` | 眉15種、ひげ11種、髪18色、目6色、入れ墨、肌・眉・化粧などの数値 |
| `mood`、`pose` | 表情8つの強さと、立ち姿10種 |

昔の日本の服は、上が `kimono`（着物）・`apronKimono`（前掛けの着物）・`shortKimono`（短い着物）・`noragi`（野良着）、上着が `haori`・`sleevelessHaori`（袖なし羽織）、下が `monpe`・`momohiki`（股引）・`hakama`、履物が `zori`（草履）、かぶり物が `kerchief`・`headband`（どちらも手ぬぐい）です。上・上着・下のどれか1つを頼むと、頼んでいない所も昔の物で決まります（`folk.ts`）。髪型と髪の色もその中に入り、眼鏡や時計のような今の物は付きません。番号だけで決まる人には出ません。

- **寸法**のつまみ（鼻の幅、えらの幅など）は、「その寸法を持つ、いちばんありそうな人」を解く。値は人のばらつき何個ぶんか。0 は変えない。
- **造形**のつまみ（目の大きさ、耳のとがりなど）は、場所を決めて直接動かす。実在の範囲を越えられる。1 で見て分かる変化になる。
- 端は `dials.ts` にある。皮膚が折れ重なる手前で止めている。
- 性別による体つきの差は体格調査のおおよその値、年齢のたるみやしわは手で決めた物で、学習した物ではない。

## 作り

- 体に付く物は全部 `Piece`（休めの姿勢の形、面、骨4本までの重み、塗りの絵）です。立ち姿も動きも、骨の回転だけで決まります。
- 服は、中くらいの体で骨の重みと「下に隠れる肌」を決め、縫うのは1人ずつその人の体に合わせます。上に重なる服の下で見えない所は描きません。
- 長い裾は、前後2本ずつの骨にぶら下がり、脚の前後に合わせて動きます。
- 髪は、その人の頭から先細りの房を生やし、頭・首・服の外へ押し出しながら垂らします。
- 肌と目は、画面では場所から計算して塗り、GLB では小さな絵に焼きます。輪郭線は、画面では材質で、GLB では裏返した外側の殻で描きます。

| ファイル | 役目 |
| --- | --- |
| `asked.ts`、`chance.ts`、`personas.ts`、`folk.ts`、`crowd.ts`、`understood.ts` | 頼める内容、番号で決まる所、人物像ごとの髪と服、昔の服を頼まれた人の残り、大勢、外から来た値の確かめ |
| `person.ts`、`numbers.ts`、`sculpt.ts`、`figure.ts` | 数値から頂点と骨の位置を解く所と、顔と体の造形 |
| `contour.ts`、`eye-drawn.ts` | 輪郭と目の、手で決めた曲線。型を足すときはここに1組足す |
| `choices.ts`、`dials.ts`、`examples.ts` | 型と色の一覧、つまみの名前と端、出来合いの36人 |
| `dress.ts`、`piece.ts`、`rig.ts`、`pose.ts`、`motion.ts` | 1人の組み立て、部品の形、骨、立ち姿、動き |
| `hair*.ts`、`wear*.ts`、`shoes*.ts`、`extras*.ts` | 髪とひげ、服、靴、小物。種類を足す所は `hair.ts`、`wear-tops.ts`、`wear-overs.ts`、`wear-bottoms.ts`、`wear-old.ts`（昔の服）、`shoes-kinds.ts`。前で合わせる服は `wear-crossed*.ts`、手ぬぐいは `hair-cloths.ts` |
| `jaw.ts`、`finer.ts` | あごの縁に当たる点を選ぶ所と、頭の輪郭の辺を半分に割って滑らかにする所 |
| `paint.ts`、`paint-beard.ts`、`toon.ts`、`scene.ts`、`actor.ts` | 肌と目の塗り、塗りのひげ、2階調と輪郭線、照明とカメラ、画面の上の1人 |
| `file.ts`、`laid.ts`、`make.ts` | GLB の書き出し |
| `creator*`、`page-*.ts` | 作る画面 |
| `look.ts`、`sheet-page.ts`、`studio.ts` | 確認の絵。画面なしのブラウザーで描く |
| `reduce.ts`、`measures.ts`、`moods.ts`、`npz.ts`、`model.ts` | 元のデータを縮める所と、その形式 |

試験は `test/people*.test.ts`（形、しわ、立ち姿、服の重なり）と、画面と GLB を確かめる `browser/people.spec.ts` です。

## できないこと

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
