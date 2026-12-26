# 値から作る乗り物の室内

飛行機の客室、電車の客室、貨車の内部を、席の並びや吊り革の有無などの値から作ります。流れは[値から作る部屋](rooms.md)と同じで、値と種から計画（JSON）を作り、計画から形を作ります。

```ts
import { buildCabin, planCabin } from "@eumenes/backdrops/rooms/cabins";

const plan = planCabin("coach", { style: "suburban", straps: "doors" }, 5); // 乗り物・値・種 → 計画
const cabin = buildCabin(plan); // 計画 → 形
cabin.pieces; // 部位ごとの名前・材料の名前・形
cabin.seats; // 座る場所と、そこからの向き
cabin.footings; // 床に立つ物の範囲
plan.told; // 場所が足りず、頼んだとおりにできなかったこと
```

作るのは中から見た室内だけです。外側の機体と車体、走る車窓、上演中のドアの開閉はありません。客室と貨車は、シアターの舞台にはまだ登録していません。飛行機の[操縦室](#操縦室)は、舞台として登録してあります。

## 試す

```sh
bun scripts/cabin.ts                                      # 値の一覧と、様式ごとのふつうの値
bun scripts/cabin.ts page coach                           # つまみで試す HTML を1つ作る。サーバー無しで開ける
bun scripts/cabin.ts plane                                # 3つのクラスの絵。通路から・席・端から全体・上から
bun scripts/cabin.ts coach commuter --straps=doors --ring=round --poles=all
bun scripts/cabin.ts coach commuter --seats=rows --layout=1-2 --facing=pairs   # 席の置き方だけ替える
bun scripts/cabin.ts plane economy --mood=blue --hour=night                    # 1枚だけ、時刻を選んで
bun scripts/cabin.ts coach local --view=window --weather=rain
bun scripts/cabin.ts 計画.json --glb                      # 手で直した計画から。GLB も作る
```

- 出る所は `verification-reports/cabins/` です。
- `--view` は `aisle`（通路）・`seat`（席）・`window`（窓）・`whole`（端から全体）・`above`（上から）です。
- 窓の外は、飛行機が雲の上、電車と貨車が木立です。部屋と同じ[窓の外の値](rooms.md#窓からの眺め)（`--outside=city` など）で替えられます。

## 様式

様式は、ほかの値の「ふつう」を決めます。書いた値は、いつも様式に勝ちます。

| 乗り物 | 様式 | ふつうの中身 |
| --- | --- | --- |
| 飛行機 `plane` | `economy` エコノミー | 3-3-3 の列、間隔0.81 m、中央と両側の荷物入れ |
| | `business` ビジネス | 1-2-1。肩の高さの殻に囲まれ、寝台になる席。どの席からも通路に出られる |
| | `first` ファースト | 1-1-1。高い壁と引き戸のある個室。大きい画面、荷物入れ無し |
| 電車 `coach` | `commuter` 通勤 | 壁に沿うロングシート、吊り革、中吊り、片側3ドア |
| | `suburban` 近郊 | ドアの脇にロングシート、その間に向かい合わせのボックス |
| | `local` ローカル | 背の高いボックス席、木の内装、網の荷棚、扇風機 |
| | `express` 特急 | 2-2 の倒れる席 |
| | `bullet` 新幹線 | 2-3 の倒れる席 |
| | `green` グリーン車 | 広い 2-2 の席 |
| 貨車 `wagon` | `boxcar` 有蓋車 | 板張り、鉄の柱と弓、荷を縛るレール |
| | `steel` 鋼の貨車 | 波板の壁、木箱 |
| | `parcels` 荷物車 | 壁沿いの棚、段ボール、灯り4つ |

## 値

値は `src/rooms/cabins/values.ts` にあります。3つの乗り物で別の表です。範囲は `bun scripts/cabin.ts` が出します。

### 電車

| 分け | 値 |
| --- | --- |
| 席 | `seats`（`long` ロング・`box` ボックス・`rows` 列・`mixed` ロングとボックス・`none` なし）、`layout`（通路の左右の人数）、`pitch`（前後の間隔）、`facing`（列の向き。手前・奥・2列ずつ向かい合わせ）、`seatWide`、`recline`、`table`、`places`（長い席の区切り）、`ends`（席の端。なし・パイプ・板・ガラス・肘掛け） |
| 吊り革 | `straps`（`none` なし・`doors` ドアの前・`seats` 席の前・`all` 両方）、`strapEach`（間隔）、`strapLow`（輪の高さ）、`ring`（輪の形。丸・三角・しずく）、`ringStuff`（輪の材料）、`bandStuff`（帯の材料） |
| 棒と棚 | `poles`（つかまる棒。なし・ドアの脇・席の前・両方）、`racks`（荷棚。なし・網・棒・ガラス・板） |
| 天井 | `adverts`（中吊り）、`fans`（扇風機。0〜6）、`screens`（ドアの上の画面）、`lights`（長い灯り・丸い灯り・天井を照らす隠れた灯り）、`tint` |
| ドアと窓 | `doors`（片側0〜5）、`doorWide`、`doorOpen`（右側の開き具合）、`gangway`（隣の車両への戸）、`windowWide`・`windowHigh`・`windowLow`、`blinds` |
| 車体 | `wide`・`long`・`high`、`roof`（平ら・丸い） |
| 材料 | `cover`（席の布）、`frameStuff`、`metalStuff`（棒と棚）、`wallStuff`、`floorStuff`、`ceilingStuff`、`doorStuff` |

### 飛行機

| 分け | 値 |
| --- | --- |
| 席 | `seat`（`slim` 薄い席・`wide` 広く深く倒れる席・`pod` 殻付き・`suite` 個室）、`layout`（`3-3-3` など14通り）、`rows`、`pitch`、`seatWide`、`facing`（手前・奥。奥なら背の画面が見える）、`recline`（殻付きの席では1で寝台）、`table`、`screen`、`bedding`（なし・枕・枕と掛け布団）、`linen`（頭の布） |
| 客室 | `wide`（3.5 m で通路1本、5.5 m で2本）、`high`、`bins`（荷物入れ。なし・両側・通路が2本なら中央も）、`curtains`、`mood`（灯りの色。白・暖かい・夕暮れ・夜の青） |
| 窓 | `windowWide`・`windowHigh`・`windowEach`、`blinds` |
| 材料 | `cover`・`shellStuff`・`trimStuff`・`curtainStuff`・`wallStuff`・`floorStuff` |

長さは値に無く、列の数と間隔から決まります。

### 貨車

`doors`（なし・右・両側）、`doorWide`、`doorOpen`（右側）、`load`（積荷。なし・木箱・段ボール・樽・混ぜる）、`fill`（量）、`shelves`、`rails`（荷を縛るレールの数）、`ribs`（壁の柱の間隔。0 は無し）、`lamps`、`wide`・`long`・`high` と、壁・床・天井・柱・ドアの材料です。棚を付けると、棚にも床にも、棚に収まる大きさの積荷が載ります（混ぜるときの棚は段ボールと樹脂の箱）。ドアの前と中央の通り道には積みません。上に載る箱は、下の箱より小さくなります。

## 操縦室

飛行機の操縦室は、客室とは別の関数で作ります。壁が機首に向かって狭まり、風防窓が内側へ傾くので、同じ断面を延ばす客室の殻では作れないためです。シアターの舞台 `cockpit` として使います（[立ち位置と見る場所](play.md#飛行機の操縦室cockpit)）。

```ts
import { buildCockpit } from "../src/rooms/cockpit";

const cockpit = buildCockpit({ style: "classic", sideWindows: "no" });
cockpit.pieces; // 部位ごとの名前・材料の名前・形
cockpit.footings; // 床に立つ物の範囲
cockpit.tops; // 物を置ける面
```

| 値 | 選べること |
| --- | --- |
| `style` | `jet`（灰色の壁と画面）・`classic`（灰緑の壁と丸い文字盤、革の席）。ほかの値のふつうを決めるだけで、書いた値が勝つ |
| `wide` | 操縦席の後ろの幅。3〜3.8 m |
| `sideWindows` | 操縦席の横の窓。`yes`・`no` |
| `panel` | 計器盤。`screens`（画面5枚）・`dials`（丸い文字盤） |
| `lining`・`trim`・`floor`・`cover` | 壁、計器盤と台、床、席の材料 |
| `light` | 灯りの色。`white`・`warm`・`blue`・`red` |
| `doorOpen` | 客室への引き戸の開き。0〜1 |

- 正面か後ろの外から見ると、壁の代わりに暗い面が立ち、その穴から中をのぞく形になります。計器盤の側からの絵は、こうして撮っています。
- 計器と、機体の外側はありません。

## 値どうしの無理

- 知らない名前、範囲の外、選択肢に無い言葉は `RangeError` で止めます。
- 入りきらないときは止まりません。席を狭くし、次に人数を減らし、入る分だけ作って `told` に書きます。例えば、幅の足りない機体の `3-4-3` は人数が減り、細い機体の `pod` は広い席に替わります。
- ドアの間に向かい合わせのボックスが入らなければ、そこはロングシートになります。ドアは、開いたときに壁の中へ収まる数と幅までです。
- 飛行機の中央の荷物入れは、左右の通路の間に収まるときだけ付きます。
- 列の間隔が狭いと、背もたれと机は、後ろの席に当たらない所までしか倒れず、開きません。これも `told` に書きます。
- 殻付きの席は、通路に面する分だけ並びます。`2-2-2` を頼むと `1-2-1` になります。
- 同じ値と種からは、同じ室内ができます。

## 計画

`planCabin` が返すのは、ただの JSON です。断面・窓・ドア・端の壁と、中に置く物が並びます。物は「どの[物](things.md)を、どの値で、どこに、どの向きで」と書いてあります。吊り革の棒を1本外す、1列だけ背を倒す、箱を1つ動かす、といった直しは計画の側でします（吊り革は棒ごと、列の席は並びごとに1つの物です）。手で直した計画も `buildCabin` が受け取ります。重なるドア、壁からはみ出す窓、数でない場所、9つ以上の灯りは `RangeError` で止めます。

## 層

| 場所 | 受け持つこと |
| --- | --- |
| `src/algorithms/cabins/` | 断面を前後に延ばした殻、窓とドアの穴、端の壁。材料の名前の意味は知らない |
| `src/things/` の `rowseat`・`podseat`・`carbench`・`strap`・`luggagerack`・`crate` | 席、吊り革、荷棚、箱。1つずつでも[使える](things.md) |
| `src/rooms/cabins/` | 値の表と様式、席と付ける物の配置、見る場所 |
| `src/algorithms/cabins/nose.ts` | 機首へ狭まる壁、風防窓、天井、扉の壁。高さごとの輪郭から作る |
| `src/rooms/cockpit/` | 操縦室の値の表、輪郭の寸法、計器盤・台・棚などの作り付け |
| `src/stages/rooms/cockpit-plan.ts`・`cockpit.ts` | 操縦室の立ち位置・席・道・見る場所と、描く所 |
| `src/stages/rooms/clouds.ts` | 雲の上の空。客室と操縦室が使う |
| `src/stages/rooms/cabin.ts` | 描く。光と材料は部屋と同じ仕組み |

光は、同じ大きさの箱の部屋として計算します。室内の灯りは、昼もついています。

## 足し方

- **様式。** `values.ts` の様式の表に1項目足し、`scripts/cabins/words.ts` に日本語の名前を足します。
- **付ける物。** `src/things/` に物を1つ書き、`kinds.ts` の `thingsIn` と `index.ts` の表に足して、`plane.ts`・`coach.ts`・`wagon.ts` のどれかで置きます。
- `test/cabins.test.ts` が、全部の様式と、でたらめな値の240通りを確かめます。形の不良、殻の隙間、物どうしの重なり、通路とドアの前がふさがること、通路の上の低い物を落とします。
