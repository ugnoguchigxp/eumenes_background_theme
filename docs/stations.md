# 値から作る駅

日本と西洋の駅を、1900年頃・1950年頃・1980年頃・現代の4つの年代で、値から作ります。ホーム、屋根、駅舎、跨線橋と地下道、階段・エスカレーター・エレベーター・スロープ、サイン、灯り、ベンチや売店までが1つの計画に入ります。シアターの3つの舞台と、車窓の駅が、同じ作り手を使います。電車は作りません。

**年代の値は2つあります。** `built` は建った年代、`seen` は見ている年代です。屋根の骨、駅舎、跨線橋、ホームの縁は `built` に、サイン、灯り、床の点字ブロック、ベンチ、券売機、改札、昇降機は `seen` に従います。`--built=1900 --seen=now` は「1900年に建ち、いまも使われている駅」です。`seen` を省くと `built` と同じになります。

## 試す

```sh
bun scripts/station.ts                                        # 値の一覧
bun scripts/station.ts page                                   # つまみで試す HTML を1つ作る。サーバー無しで開ける
bun scripts/station.ts eight                                  # 8つの様式を、同じ所から見て並べる
bun scripts/station.ts one --land=west --built=1900 --laid=terminus --size=great
bun scripts/station.ts one --built=1900 --seen=now --plan     # 計画も JSON で書き出す
bun scripts/station.ts one --stage=station-hall --shot=at-the-gates --time=night
bun scripts/station.ts views --from=<一覧.json>               # 値の一覧から、何枚かを並べる
```

出る所は `verification-reports/stations/` です。

## 値

省いた値は、`land`・`built`・`seen`・`size`・`laid` から、その駅のふつうの値になります。`exit` と `crossing` は、片方だけを書けば、もう片方がそれに合わせて決まります。範囲の外は `RangeError`、知らない名前は例外です。値どうしに無理があるときは、入る分だけ作り、直した所と理由を計画の `told` に書きます。

| 分け | 値 |
| --- | --- |
| 様式 | `land`（日本・西洋）、`built`、`seen`、`size`（無人・小・町・大きな駅） |
| 配置 | `laid`（片側・向かい合わせ・島・行き止まり）、`tracks` 1〜6、`long`、`wide`、`high` |
| 屋根 | `roof`（無し・切妻・片流れ・蝶形・平ら・跳ね上げ・かまぼこ・のこぎり・大屋根）、`bears`（鋳鉄・木・古レール・コンクリート・鉄骨・鋼管）、`rows`、`edge`、`cover`、`covered` |
| 昇降 | `exit`（平ら・上へ・下へ・両方）、`stairs`、`stairWay`、`escalators`（無し・上り・下り・両方）、`lifts`、`ramp` |
| 渡り | `crossing`（無し・踏み板・跨線橋・地下道・線路の上の駅舎） |
| 駅舎 | `house`（無し・木造・煉瓦・コンクリート・パネル・ガラス） |
| 持ち物 | `lamp`、`signs`、`clock`、`benches`、`kiosk`、`vending`、`platformDoors`（無し・腰の高さ・天井まで） |
| 仕上げ | `paint`、`wear` |

- **どちらへ続くか（`exit`）と、どちらへ動くか（`escalators`）は別の値です。** 下へ続く階段の横に、上りのエスカレーターを並べられます。
- **下りの階段は、床を本当に抜きます。** 穴の三方に腰壁が立ち、上に小さな屋根が付き、地下道まで段と壁が続きます。
- **大屋根（`roof: "hall"`）** は、線路とホームをまとめて覆う1つの屋根です。`built` が1900・1950なら鉄を組んだ梁、1980・現代なら1本の太い梁になります。頂の3分の1と両端はガラスで、`cover: "glass"` なら全部がガラスです。柱は線路の外側と柵の後ろに立ち、駅舎の通り道には立ちません。跨線橋の手前で終わり、その先の階段には切妻の屋根が付きます。立てる場所が無ければ、ふつうの切妻に直して `told` に書きます。西洋の1900年の大きな行き止まりの駅では、これがふつうの値です。
- **壁に沿う屋根（`rows: "wall"`）** は、柱の後ろに、屋根まで届く壁が立ちます。後ろが線路の島式ホームと、奥行き5 m を超える屋根では使えず、柱の列に直します。
- サインの字は、実在の駅名や言葉に見えない、点のような記号だけです。

## 作り

| 場所 | 受け持つこと |
| --- | --- |
| `src/algorithms/climbs/` | 階段・スロープ・エスカレーター・エレベーターの形と、動く所の秒ごとの場所。駅を知らないので、ほかでも使える |
| `src/algorithms/station/` | 値の表（`values.ts`）、8つの様式（`styles.ts`）、計画（`plan.ts`）、形（`index.ts` の `shaped`）。three.js を知らない |
| `src/parts/grounds/` | 形の描き方。瓦・波板・鉄・ガラス・点字ブロックなどの材料、灯り、雪と濡れ |
| `src/stages/station/` | シアターの3つの舞台 |
| `src/places/railway/stations.ts`・`stations-drawn.ts` | 車窓の駅。どの景色にどの駅が建つかと、その描き方 |

```ts
import { planned, shaped } from "@eumenes/backdrops/algorithms/station";

const plan = planned({ land: "japan", built: "1950", seen: "now" }, 7); // ただの JSON
const { shape, panes, moves } = shaped(plan);
```

- 座標は、x が線路に沿う向き、y の0がレールの上面、+z が見る人の側です。一番手前のホームの縁が z = 0 です。
- `shape` は光を受ける形、`panes` は透けて見えるガラス、`moves` はエスカレーターの踏み段とエレベーターのかごです。`moves` の場所は秒だけで決まるので、好きな秒へ戻っても同じ絵になります。
- 計画は手で直してから `shaped` に渡せます。同じ値と種からは、いつも同じ形ができます。

昇降の寸法は、国土交通省のガイドラインとイギリスの基準に合わせてあります。現代の階段は蹴上げ16 cm 以下・踏面30 cm 以上、スロープは12分の1以下で75 cm 上がるごとに平らな所、エレベーターのかごは140×135 cm 以上です（[出典](../spec/parametric-stations-2026-12-26.md#5-昇降)）。

## シアターの舞台

| 舞台 | 中身 | 立ち位置 | 見る場所（ほかに `wide`・`medium`・`above`） |
| --- | --- | --- | --- |
| `station-platform` ホーム | 線路の側から見たホーム | `platform-left`・`platform-right`・`waiting`・`train-door`・`bench`（後ろの3つには隣の `-beside`） | `at-waiting`・`at-the-train-door`・`at-the-bench`・`along-the-platform` |
| `station-hall` 改札と待合室 | 駅舎の中。改札、切符の窓口、ベンチ | `inside-door`・`ticket-window`・`before-gate`・`beyond-gate`・`hall-side`・`hall-middle`・`bench`（後ろの2つには隣も） | `at-the-gates`・`at-the-ticket-window`・`at-the-door`・`at-the-bench` |
| `station-front` 駅前 | 駅舎の前の広場と、入口への段 | `forecourt`・`door`・`bench`（隣も）、`forecourt-left`・`forecourt-right`・`steps-foot` | `at-the-door`・`at-the-steps`・`at-the-bench` |

- 値は作品の `stages` で選べます（[作品の舞台](play.md#作品の舞台)）。立ち位置と見る場所の名前は、値を替えても同じです。場所は計画から計算するので、柱や階段の中に立つことはありません。
- `beyond`（丘・山・海・森・田・街）は、駅の後ろに見える物です。
- ホームと駅前では、2人が並んで歩くことも、すれ違うこともできます。段は、まっすぐ上り下りします。改札は1人ずつしか通れないので、`station-hall` は道の狭い舞台として扱います。
- どの舞台でも、ベンチに2人が座れます。階段とエスカレーターに乗る芝居はまだありません。
- 屋根の下には、雨も雪も降りません。ガラスの屋根は、雨だけを止め、光は通します。

```json
"stages": {
  "old-terminus": {
    "name": "昔の終着駅",
    "like": "station-platform",
    "values": { "land": "west", "built": "1900", "roof": "hall", "beyond": "city" }
  }
}
```

## 車窓の駅

線路は高さ8 m の高架なので、駅も高架の駅です。沿線はいまの町なので、`seen` はいつも現代です。

| 景色 | 建った年代 | 出口 |
| --- | --- | --- |
| 海・山 | 1900年頃の木造 | 小さな木造の駅舎 |
| 田園 | 1950年頃。古レールの柱 | 小さな駅舎 |
| 住宅地 | 1980年頃の鉄骨と折板 | 階段で下の通りへ |
| 工業地帯 | 1950年頃か1980年頃 | 階段で下の通りへ |
| 都市 | 現代。細い柱と木目の天井 | 階段・エスカレーター・エレベーターで下の通りへ |

- どの景色にも、屋根・柱・色の違う2種類があり、種と場所で決まります。
- 停車したときに、駅名標とベンチが窓に入り、柱が真正面に来ないよう、駅を線路に沿って最大12 m ずらします。
- 1つの駅は2万5千三角形までで、窓から260 m に近づいたときに作ります。灯りは近い8つを使います。

## 確かめる試験

| 試験 | 見ること |
| --- | --- |
| `test/climbs.test.ts` | 段の高さと踊り場、スロープの勾配、通り道に物が無いこと、秒を戻しても同じ場所、エレベーターの扉が止まった階でだけ開くこと |
| `test/stations.test.ts` | でたらめな値200通りと狭い駅で、柱が線路・通り道・穴に立たないこと、どのホームにも道があること、何も無い穴やはみ出すエレベーターが無いこと、大屋根の柱と高さ、面の重なり |
| `test/stations-walk.test.ts` | 通りから改札を通り、階段かエレベーターでどのホームへも歩けること |
| `test/stages-cut.test.ts`・`passing.test.ts` | 3つの舞台の立ち位置・道・見る場所、すれ違い |
| `test/station-stage.test.ts` | 屋根の下に雨が降らないこと、灯りの列の場所 |
| `test/train.test.ts`・`train-planes.test.ts` | 車窓の駅が決められた区間に収まり、停車位置に見る物があること、面の重なり |
| `browser/stages.spec.ts` | 舞台を4つの時刻と雨・雪で描き、人が見分けられること、毎秒24コマ |
