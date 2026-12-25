# 物を作る関数

`src/things/` は、マグや机のような**名前のある物**を作る層です。1つの物が、1つの関数と1つの値の表です。

```ts
import { mug } from "@eumenes/backdrops/things/mug";

mug(); // 普通の1つ
mug({ high: 0.12, ear: "none" }, 7); // 値と種
mug.means; // 何か（1文）
mug.values; // 変えられる値の表
```

返るのは数と名前だけです。three.js も、画面も、サーバーも要りません。塗り方は、使う側が材料の名前から決めます。

## いまある物

| 物 | 値 | 動く所 |
| --- | --- | --- |
| `bed` ベッド。長い側が正面 | `wide`・`long`、`seat`（腰掛ける高さ）、`headboard`（板・丸い山形・格子・布張り・なし）、`headrise`（その高さ）、`footboard`（低い板・なし）、`posts`（なし・高い柱・天蓋）、`stands`（脚・箱・引き出し）、`bedding`（掛け布団・折り込んだ毛布・たたんだ布団・シーツだけ）、`headside`（頭の側。右・左）、`fabric`（布）、`wood` | |
| `bench` 屋外のベンチ | `wide`、`seat`（座面の高さ）、`back`（背の高さ。0 は背なし）、`frame`（鉄・木・全部が石）、`wood` | |
| `bin` 屋外のゴミ箱 | `high`・`wide`、`kind`（木の桟・塗った鉄・飾りの無い筒） | |
| `blade` 片手で振る抜き身 | `long`、`blade`（反った片刃・まっすぐな両刃）、`edge`（傷みなし・大きく欠けた刃）、`metal` | |
| `barrel` 樽 | `high`・`wide`、`belly`（膨らみ。0 は酒樽のようにまっすぐ）、`hoops`（たが。竹・鉄）、`wood` | |
| `basket` 籐のかご | `wide`、`side`（側の高さ）、`handle`（弦の有無）、`holds`（なし・パン・果物・乾いたパスタ）、`stuff`（籐・濃い籐・わら） | |
| `bollard` 車止めの杭。船をつなぐ杭にもなる | `high`・`wide`、`kind`（鉄・石・木） | |
| `chair` 椅子。食卓の椅子、肘掛け椅子、カウンターの椅子、長椅子 | `seat`（座面の高さ）、`wide`（0.32〜2 m。広いと長椅子になり、脚や背の柱が増える）・`deep`、`back`（縦の桟・横の桟・一枚板・曲げ木・布張り・なし）、`rise`（背の高さ）、`lean`（背の傾き）、`arms`（なし・木・布張り）、`top`（板・すのこ・編みひも・布張り）、`stands`（貫のある脚・開いた脚・両端の板・鋼の枠）、`wood`、`cover` | |
| `chest` 蓋付きの箱 | `wide`・`deep`・`high`、`lid`（平ら・丸い）、`bands`（鉄の帯）、`stuff`（木3種・黒漆・朱漆・金・銀・鉛） | 蓋が開く |
| `clock` 柱の上の時計 | `high`、`face`（文字盤の幅）、`hour`（指す時刻。0〜12） | |
| `door` 扉と、その枠。壁の穴に入れる | `kind`（鏡板・平ら・ガラス・板張り・両開き・格子・引き戸）、`head`（上の形。平ら・アーチ・丸・尖り・馬蹄）、`wide`・`high`、`open`（開き具合。0〜1）、`stuff` | |
| `fence` 柵1つ分。並べてつなぐ | `wide`・`high`、`kind`（横木・縦の板・鉄の棒・石の手すり） | |
| `fountain` 泉。水も入る | `high`・`wide`、`bowls`（受け皿。1つ・2つ）、`basin`（池の形。丸・八角・四角） | |
| `fridge` 冷蔵庫 | `high`・`wide`・`deep`、`hinge`（扉の軸の側）、`holds`（なし・食べ物）、`stuff`（白・灰色・緑・青） | 扉が開く |
| `hammer` 槌 | `long`、`head`（頭の長さ）、`shape`（四角・丸）、`stuff`（鉄・木・金）、`wood`（柄） | |
| `hob` 台に載せるこんろ | `wide`・`deep`・`high`、`stuff`（ステンレス・黒い鋼・ほうろう） | つまみが回り、火がつく |
| `kettle` やかん | `high`・`wide`、`spout`（注ぎ口の長さ）、`grip`（木・金属のまま）、`stuff` | 蓋が外れる、つるが倒れる |
| `knife` 包丁 | `long`、`blade`（幅の広い・細い）、`wood`（柄） | |
| `lamp` 天井の灯り | `kind`（シャンデリア・傘・蛍光灯・天井に付く丸い灯り・紙・中華の灯籠・透かしの真鍮・ろうそくの輪）、`wide`、`high`（吊る長さを入れた高さ）、`stuff` | |
| `lamppost` 街灯 | `high`、`kind`（ガス灯・丸い灯・いまの街灯・石灯籠・たいまつ） | |
| `letter` 1枚の紙。手紙・書き付け・地図 | `wide`・`deep`、`says`（細かい字・大きな字・地図・なし）、`stuff`（白い紙・古い紙・茶色い紙） | |
| `laundry` 両手で集めた洗濯物1枚 | `wide`、`stuff`（白い布・綿・青い綿・麻） | |
| `monument` 段の上の石碑 | `high`、`kind`（とがった石柱・玉の載る柱・立てた石） | |
| `mug` マグ。耳を無くすと湯のみ | `high`・`wide`、`belly`（膨らみ）、`ear`、`drink`（注ぐと入る物。紅茶・緑茶・コーヒー・牛乳・水）、`stuff` | |
| `phone` 電話 | `like`（画面の付いた板・受話器）、`long`、`stuff`（黒・白・青のプラスチック） | |
| `pistol` 拳銃。構えるだけで、撃つ部品は無い | `long`、`like`（平たい形・回る弾倉）、`stuff`（黒い鋼・鋼・真鍮）、`grip`（握り。くるみ・黒いプラスチック・白い陶） | |
| `pillar` 柱 | `kind`（角・丸・台と頭のある柱・石に載る丸太・細い柱）、`wide`・`high`、`stuff` | |
| `planter` 植木鉢と、植えた物 | `wide`、`pot`（鉢の高さ）、`kind`（素焼き・石・木の箱）、`plant`（丸く刈った木・花・茂み） | |
| `plate` 皿。高くすると鉢 | `wide`・`high`、`rim`（縁の幅）、`uneven`（手作りのゆがみ）、`stuff` | |
| `scabbard` 腰に差す剣 | `long`、`blade`、`holds`（剣・なし。無ければ空の鞘）、`stuff`（黒漆・朱漆・くるみ）、`metal` | |
| `shield` 盾。伏せて置き、裏の握りを片手で持つ | `wide`、`shape`（丸・下のとがった形）、`stuff`（なら・くるみ・革・青い塗り・鋼）、`metal`（縁と中央の金具） | |
| `sofa` ソファ。狭くすると1人掛け | `wide`・`deep`・`high`、`seat`（座面の高さ）、`clear`（床からの隙間。0 は床まで）、`arms`（箱形・丸い・木の枠・なし）、`back`（クッション・固い張り・縦の畝）、`plump`（柔らかさ）、`pillows`（小さい枕。なし・1つ・2つ）、`cover`、`wood` | |
| `staff` 棒 | `long`・`thick`、`like`（丸い棒・握りの曲がった杖・木の枝・平たい物差し）、`wood` | |
| `stall` 布の屋根の屋台 | `wide`・`high`、`crates`（台の上の木箱の有無） | |
| `stool` 腰掛け | `high`・`wide`、`seat`（丸・四角）、`legs`（3本・4本）、`splay`（脚の開き）、`wood` | |
| `sword` 刀と剣 | `long`、`blade`（反った片刃・まっすぐな両刃）、`sheath`（黒漆・朱漆・くるみ・抜き身）、`metal`（鍔と柄頭） | |
| `table` 机。低くすると座卓 | `wide`・`deep`・`high`、`leg`（脚の太さ）、`top`（四角・丸）、`wood` | |
| `tap` 蛇口 | `high`、`reach`（先の長さ）、`fall`（水の落ちる高さ）、`stuff` | レバーを押し下げると、水が流れる |
| `toggle` 灯りのスイッチ | `wide`・`high`、`stuff` | 押した側へ傾き、印が光る |
| `toilet` 便器。ふたは上げてある | `high`（タンクの上まで）、`seat`（座面の高さ）、`wide`、`stuff`（白い陶・せっ器・鋼） | |
| `tub` たらい | `wide`、`side`（側の高さ）、`holds`（なし・洗濯物）、`hoops`、`wood` | |
| `well` 井戸 | `wide`・`high`、`over`（上に載る物。屋根・梁） | |
| `window` 窓と、その枠。壁の穴に入れる | `kind`（上げ下げ・外開き・引き違い・細かい格子・はめ殺し・障子・中華の格子・透かし彫り）、`head`（上の形。平ら・アーチ・丸・尖り・馬蹄）、`wide`・`high`、`across`・`up`（桟で分ける数。0 は大きさから決める）、`stuff` | |

範囲は `bun scripts/thing.ts` が一覧にします。[値の両端の絵と GLB](../scripts/README.md)も同じ命令で出ます。

`table` のほかは、シアターの小道具として使えます（[小道具の値](play.md#小道具の値)）。小道具は、`grips.both` があれば両手で、登録に `hand: "one"` と書けば `grips.one` で持ちます。`works` のある物（`fridge`・`hob`・`tap`・`toggle`）は、舞台の備え付けにだけ使います（[置き場と備え付け](play.md#置き場と備え付け)）。

## 返る物（`Thing`）

| 項目 | 中身 |
| --- | --- |
| `parts` | 部位ごとの `name`・`stuff`（[日用品の材料の表](../src/parts/household/kinds.ts)の名前）・`shape`（[`Mesh`](algorithms.md#形mesh)）。`on` があれば、その名前の `joints` と一緒に動く |
| `size` | 閉じたときの大きさ（幅・高さ・奥行き）。出来た形から計算する |
| `grips` | 手のひらの場所 `palm` と、そこから物への向き `into`。片手は `one`（右手。指の向き `along` と、腕を下ろして提げる物の `hangs` も）、両手は `both` の `left`・`right`。指を回して握る所には、太さ `about`。`both` の `tilt` は、持ったときに奥の縁を起こす角度（ラジアン。紙を読む向き） |
| `uses` | 使い方（`drink`・`call`・`show`・`cut`・`swing`・`pour`・`eat`・`wipe`・`stir`・`wash`・`aim`・`guard`）ごとに、使う所の場所 `at`。まわりのどこでもよければ、そこからの距離 `round` |
| `joints` | 動く所の中心 `at`。回るなら `turns` に、軸 `about`（右ねじの向き）と、いちばん開いた角度 `most`（ラジアン）。`turns` が無ければ、外れるだけ |
| `spots` | 物を載せる所、入れる所。まん中 `at`、広さ `wide`・`deep`、上に限りがあれば高さ `high` |
| `seats` | 腰掛ける人が並ぶときの、尻の場所。`chair`・`sofa`・`bed` は、広さに合わせて何人分かを返す。奥行きのある物でも、手前の縁から0.27 m までに置くので、膝から下が前に出る |
| `pours` | 注ぎ口の場所 `at` と向き `way` |
| `fills` | 中に入る物。底から、いっぱいの高さまでの内側の半径（`inside`）と、材料（`stuff`） |
| `works` | 置いたまま手で動かす所。手のひらか、指先（`tips`）の場所 `palm`、物への向き `into`、指の向き `along`、一緒に動く継ぎ目 `on`。戻すときに違う所へ触れるなら `shuts` |
| `seconds` | 2つ目の状態のときだけ見える部品（流れる水、火、光る印）。`from` から大きくなる |

`cover`（張り地）は布4種と革、ベッドの `fabric` は同じ布4種です。柔らかい物の形（クッション、枕、垂れた布）は `src/things/kit/soft.ts` にあります。

持ち手や置ける所は値から計算するので、大きさを変えてもずれません。

## 約束

- 単位はメートル、+y が上、+z が正面です。床に立つ面が y = 0、まん中が原点です。左手は +x の側です。
- **同じ値と種からは、同じ形ができる。** 時刻と `Math.random` は使いません。
- **範囲の中なら、どの組み合わせでも形になる。** 値どうしの無理は、物の側で吸収します。`high` は、出来た物の高さと同じです（差は0.5 mm 以内）。
- **知らない値の名前、範囲の外、選択肢に無い言葉は `RangeError` で止める。** `high goes from 0.06 to 0.14, not 3` のように、名前と範囲を言います。
- **色は持たない。** 材料の名前までです。
- **値は意味で名付ける。** `high`・`belly` はよく、`radius3` や分け数は出しません。
- 物が読むのは、[アルゴリズム](algorithms.md)、`src/things/kit/`、材料の名前の型だけです。`test/parts-boundary.test.ts` が確かめます。

## 1点足す

1. `src/things/<名前>.ts` に、ファイルと同じ名前の物を1つ書く。形は [`algorithms/solid`](algorithms.md#ろくろと板algorithmssolid) の動詞で作る。
2. `package.json` の `exports` に `"./things/<名前>"` を足す。
3. `bun scripts/thing.ts <名前>` で、値の両端と、いくつもの値を同時に端へ寄せた物を並べた絵を見る。形は正しくても見た目が悪い所は、試験では見つかりません。悪ければ、作り方を直すか範囲を狭めます。

試験は書き足しません。`test/things.test.ts` が、入口にある全部の物について、表から値を選んで確かめます。形の不良、高さ、持ち手が表面にあること、置ける所に面があること、同じ種で同じ形になること、何も無い所で動くこと、GLB の検査です。
