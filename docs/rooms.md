# 値から作る部屋

窓の数、扉の位置、天井の高さ、壁の材料、様式などの値から、部屋を1つ作ります。作るのは床・壁・天井・窓・扉・柱・灯りまでです。家具と窓の外の景色は作りません。

```ts
import { buildRoom, planRoom } from "@eumenes/backdrops/rooms";

const plan = planRoom({ style: "japanese", wide: 7 }, 5); // 値と種 → 計画
const room = buildRoom(plan); // 計画 → 形
room.pieces; // 部位ごとの名前・材料の名前・形
room.lamps; // 灯りの場所と大きさ
room.over([0, 0]); // その場所の天井の高さ
```

シアターでは、ふだんの室内の舞台 `room` として使います（[舞台として](#舞台として)）。

## 試す

```sh
bun scripts/room.ts                                   # 値の一覧と、様式ごとのふつうの値
bun scripts/room.ts page                              # つまみで試す HTML を1つ作る。サーバー無しで開ける
bun scripts/room.ts japanese loft                     # 様式ごとに、昼・夕方・夜・上からの絵
bun scripts/room.ts medieval --shape=round --wide=8   # 値を選んだ1枚
bun scripts/room.ts 計画.json --glb                   # 手で直した計画から。GLB も作る
```

出る所は `verification-reports/interior/` です。

## 層

| 場所 | 受け持つこと | 読む物 |
| --- | --- | --- |
| `src/algorithms/rooms/` | 値から計画、計画から殻、光が届くかの計算。材料の名前の意味は知らない | `algorithms` だけ |
| `src/things/` の `window`・`door`・`pillar`・`lamp` | 壁に入れる物、立てる物、下げる物。1つずつでも[使える](things.md) | `algorithms`、材料の名前の型 |
| `src/parts/rooms/` | 壁・床・天井の材料。色と、模様を描く GLSL | `parts/household` |
| `src/rooms/` | 値の表と様式。殻に物を取り付けて部屋にする | `algorithms`、`things`、材料の名前 |
| `src/stages/rooms/` | 部屋を舞台にする。机と席、立ち位置、道、見る場所、時刻の光 | 上の全部、three.js |

## 値

値は `src/rooms/values.ts` の `roomValues` にあります。どれも省けます。省いた値は様式が決め、書いた値はいつも様式に勝ちます。

| 分け | 値 |
| --- | --- |
| 様式 | `style`：`western`（洋風）・`japanese`（和風）・`chinese`（中華風）・`middle-eastern`（中東風）・`medieval`（中世の城）・`loft`（煉瓦と鉄の倉庫） |
| 間取り | `shape`（`box` 長方形・`L`・`T`・`bay` 奥に張り出し・`hexagon`・`octagon`・`round` 円に近い多角形）、`wide` 3〜12 m、`deep` 3〜10 m |
| 天井 | `high` 2.1〜5 m（壁の高さ）、`ceiling`（`flat` 平ら・`shed` 片流れ・`gable` 切妻）、`rise` 0.3〜2.5 m（上がる分）、`beams`（なし・細い竿縁・梁・太い梁）、`crown`（天井の縁の飾り） |
| 窓 | `windows` 0〜12、`window`（上げ下げ・外開き・引き違い・細かい格子・はめ殺し・障子・中華の格子・透かし彫り）、`windowHead`（上の形。平ら・アーチ・丸・尖り・馬蹄）、`windowWide`・`windowHigh`・`windowLow` |
| 扉 | `doors` 0〜3、`door`（鏡板・平ら・板張り・両開き・引き戸・ガラス・格子・扉の無い開口）、`doorHead`、`doorWide`・`doorHigh`、`doorOpen` 0〜1（開き具合） |
| 柱 | `pillars` 0〜8、`pillar`（角・丸・台と頭のある柱・石に載る丸太・細い柱）、`pillarWide`、`posts`（壁の中の柱の間隔。0 は無し） |
| 灯り | `lamps` 0〜8、`lamp`（シャンデリア・傘・蛍光灯・天井に付く丸い灯り・紙の丸い灯り・中華の灯籠・透かしの真鍮・ろうそくの輪） |
| 材料 | `wallStuff`、`dado`（腰壁）と `dadoHigh`、`floorStuff`、`ceilingStuff`、`trimStuff`（枠・幅木・梁）、`windowStuff`、`doorStuff`、`pillarStuff` |
| 見切り | `skirting`（幅木の高さ）、`casing`（窓と扉の額縁の幅） |
| 日 | `sun`：日の差す側。`front`・`left`・`right`、`none`（日の入らない部屋） |

- 知らない名前、範囲の外、選択肢に無い言葉は `RangeError` で止めます。
- 値どうしの無理（窓が壁に入りきらないなど）では止まりません。入る分だけ作り、できなかったことを計画の `told` に文で書きます。
- 同じ値と種からは、同じ部屋ができます。

## 計画

`planRoom` が返すのは、ただの JSON です。壁ごとに、窓と扉の位置・大きさ・種類・材料が並びます。窓を1つだけ動かす、壁を1枚だけ煉瓦にする、扉を1つだけ引き戸にする、といった直しは計画の側でします。手で直した計画も `buildRoom` が受け取ります。壁からはみ出す窓や重なる窓、自分と交わる壁などは、何が悪いかを付けて `RangeError` で止めます。

## 足し方

- **窓・扉・灯り・柱の種類。** `src/things/` の物に種類を1つ書き、`src/algorithms/rooms/kinds.ts` の表に1行足します。窓は光を通す割合、灯りは下がる長さと幅も書きます。
- **材料。** `src/parts/rooms/kinds.ts` に色を、模様があれば `looks-glsl.ts` に描き方を足し、`src/rooms/values.ts` の一覧に名前を足します。
- **様式。** `src/rooms/values.ts` の `styles` に、洋風と違う値だけを書きます。

足したら `bun scripts/room.ts <様式>` の絵を見ます。

## 舞台として

登録名は `room` です。場面の `stage` に `room` と書くと、ふつうの洋間になります。値を選ぶときは、作品に自分の舞台を書きます（[作品の舞台](play.md#作品の舞台)）。[制作画面](../studio/README.md)では、場面の設定の「部屋のつくり」で選びます。

```json
"stages": {
  "tea-room": { "name": "祖母の座敷", "like": "room", "values": { "style": "japanese" } }
}
```

どんな値でも、使える名前は同じです。値を替えても、台本はそのまま演じられます。ただし、ろうそくの部屋には灯りのスイッチ `light` がありません。

| 名前 | 中身 |
| --- | --- |
| 立ち位置 | `behind-table`・`behind-table-beside`（机の向こう）、`floor-middle`・`floor-middle-beside`（部屋の真ん中）、`by-the-window`（窓辺）、`inside-door`（戸口） |
| 座る所 | `table-seat`・`table-seat-beside`。ふつうは丸椅子、畳の部屋では座布団と座卓 |
| 置き場 | `table-middle`（机の真ん中） |
| 備え付け | `light`（灯りのスイッチ）。夕方と夜、日の入らない部屋では、初めからついている。ろうそくの部屋には無い |
| 見る場所 | `wide`・`medium`・`at-the-table`・`tabletop`・`at-the-window`・`at-the-door`・`above` |

- 立ち位置、道、見る場所は、間取りから計算します（`places.ts`・`ways.ts`・`plan.ts`）。道は、壁・柱・机・立っている人をよけます。
- 机と6つの立ち位置が入らない部屋は、入るまで1.12倍、1.25倍に広げます。それでも入らなければ、柱・扉・窓を少しずつ減らします。頼まれたとおりにできなかった値は、計画の `instead` に入り、再生の画面に「注意」として出ます。
- 手前の壁は描きません。影と光の計算には残ります。立ち位置は、全体の絵で柱の陰に入らない所から選びます。そういう所が無い部屋だけは、柱に隠れる人が出ます。
- 窓の外は、ぼかした空と木立だけです。雨と雪は窓の外に降ります。
- 光は `light.ts` の時刻ごとの表と、壁と床の色から決まります。光が壁を抜けないように、床の場所ごとに、どの窓と灯りが見えるかを先に計算します。

## 確かめ方

```sh
bun test --environment=jsdom test/rooms.test.ts        # でたらめな値の部屋。形の不良、窓と壁の重なり、光の届き方
bun test --environment=jsdom test/room-stage.test.ts   # 様式とでたらめな部屋の、立ち位置・道・見る場所・スイッチ
bun test --environment=jsdom test/own-stages.test.ts   # 作品の舞台の検査・直し・版・上演中の直し
bun run test:browser browser/stages.spec.ts -g room-   # 6つの様式。人の見え方、同じ秒の絵が同じこと、1枚の時間
```

## いまできないこと

- 家具は机と席だけです。様式に合わせた家具は置きません。
- 部屋は1階の1部屋です。続き間、階段、吹き抜け、曲面の壁はありません（円い部屋は多角形です）。
- 窓と扉を、上演中に開け閉めすることはできません。開き具合は値で決めます。
