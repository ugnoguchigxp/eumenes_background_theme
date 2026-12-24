# 町の土台を分ける：`parts/town/` と `parts/models/`

2026年12月24日　**実装済み。形・シェーダーの本文・GLB の一致、固定試験、消音 Chromium のブラウザー試験3本で検証済み（§11）。実機器と利用者の画面は未確認**

`src/parts/megacity/` が、ほかの町の共通の土台を兼ねている。巨大都市のつもりで直した物が、フォルダー名に出ないまま3つの町に届く。町が共有する物を町の名でない部品へ移し、`megacity/` には巨大都市だけの物を残す。**置き場所を変えるだけで、絵と動作は変えない。**

## 1. 今

2026-12-24の作業ツリー（コミット `9ef44f9` に未コミットの変更が載った状態）を、import を読んで数えた。`megacity/` の `.ts` は67、GLB は21。その外で `megacity/` を import するファイルは、`ringtown/` 34、`steamtown/` 26、`hangar/` 23、`craft/` 1、`themes/walk/` 11、`themes/space/` 1、`test/` 21、`browser/` 1、`scripts/` 5。ほかに `test/parts-boundary.test.ts`・`browser/files.js`・`scripts/megacity/make.ts` がパスを文字列で持つ（前の2つは import の数に入っていない）。

ほかの町と `craft/` が読むもの（数字は読むファイルの数）。

| モジュール | 輪 | 石 | 庫 | 船 | 読んでいる名前 |
| --- | --- | --- | --- | --- | --- |
| `kinds` | 21 | 17 | 17 | 0 | `BARE` `BLOCK` `Block` `Kind` `LAMPS` `LAMP_ARM` `LAP` `Plan` `PropName` `Road` `STRIDE` `Section` `Shop` `ShopKind` `Side` `Sign` `Stretch` `Tint` `WHARF` `across` `inks` `liesOpen` `sectionOf` |
| `writer` | 17 | 13 | 12 | 0 | `Draft` `Sorts` `createDraft` `hash` `randomOf` `scale` |
| `town` | 8 | 3 | 2 | 0 | `Company` `Layer` `Seen` `TownLight` `createSceneTown` `instanced` `rowsOf` |
| `box-glsl` | 4 | 2 | 2 | 0 | `boxVaryings` `boxVertex` `boxVertexOf` `casterFragment` |
| `company` | 1 | 1 | 0 | 0 | `airOver` `besideTheWay` `farOff` |
| `feet-glsl` | 1 | 0 | 0 | 0 | `feetFragment` |
| `floor-glsl` | 1 | 2 | 0 | 0 | `floorFragmentOf` `floorVertex` |
| `grime` | 0 | 3 | 0 | 0 | `GRIME` |
| `light-glsl` | 3 | 2 | 2 | 0 | `streetLight` `streetShadowMap` |
| `load` | 1 | 1 | 2 | 1 | `PropShape` `PropShapes` `Stuff` `fetchProps` `loadProps` |
| `morph` | 0 | 0 | 1 | 0 | `corners` `targets` |
| `prop-art` | 1 | 0 | 0 | 0 | `drawPropArt` |
| `prop-glsl` | 1 | 1 | 0 | 0 | `propFragment` `urbanVertex` |
| `props` | 1 | 1 | 1 | 0 | `createSceneProps` |
| `room-brush` | 0 | 1 | 0 | 0 | `C` `Roll` `halo` `oval` `path` `pick` `rect` |
| `rooms` | 1 | 0 | 0 | 0 | `drawRooms` |
| `shop-glsl` | 1 | 0 | 0 | 0 | `shopFragment` |
| `shops` | 1 | 3 | 0 | 0 | `Lot` `lotsOf` `shopTints` |
| `sign-glsl` | 1 | 0 | 0 | 0 | `signFragment` |
| `sign-pictures` | 1 | 0 | 0 | 0 | `drawPictures` |
| `signs` | 1 | 0 | 0 | 0 | `drawSigns` |
| `swapped` | 2 | 0 | 1 | 0 | `swapped` |

（輪＝`ringtown`、石＝`steamtown`、庫＝`hangar`、船＝`craft`）

ほかに次のことがある。

- **共通の物と巨大都市の物が1つのファイルに混じる**：`kinds`・`writer`・`load`・`floor-glsl`・`shops`。
- **共通のシェーダーが巨大都市の表を読む**：`light-glsl` は `sections`・`lampAt`、`floor-glsl` は `sections.station` の値を本文に焼き込む。
- **町が町を読む所がもう1つある**：`hangar/hours.ts` が `ringtown/hours.ts` の `hourOf` を読む。

## 2. 案

| 置き場所 | 中身 | 読んでよい相手（`parts/` の中） |
| --- | --- | --- |
| `parts/random.ts`（新） | 番号で決まる乱数（`hash`・`randomOf`）。散歩の自然も使うので、町の下に置かない | なし |
| `parts/models/`（新） | GLB の小物を読む仕組み。`craft/` と宇宙旅行も使う | なし |
| `parts/town/`（新） | 町の本体、町が共有する形・描き方・絵・小物 | 上の2つと、町でない部品 |
| `megacity/` `steamtown/` `ringtown/` `hangar/` | その町だけの物 | `town/`・`models/`・町でない部品。**よその町は読まない** |

前の場所に、移した名前を書き出し直す行（互換の re-export）は残さない。使う側の import を書き換える。テーマは `town/` と町の両方を読んでよい。

| ほかの案 | 中身 | 採らない理由 |
| --- | --- | --- |
| 小さい案 | 移さない。よその町が読むモジュールの一覧を試験に固定し、`docs/` に書く | 手間はごく小さいが、名前は変わらず、町が町を読む形も残る |
| 大きい案 | 上に加え、灯りと床のシェーダーから巨大都市の値と景色（線路、荷船）を抜いて町ごとに組み立て、Blender の共通道具も移す | シェーダーの本文が変わり、「絵は同じ」を本文の一致で示せない。手も広がる |

勧めは上の表の案。町どうしの境界を試験で守れて、移すだけで済む。

## 3. `megacity/` の67ファイル

拡張子 `.ts` は省く。「そのまま」は同じ名前で移し、import の行と、パスを書いたコメントのほかは変えない。

| 扱い | ファイル | 行き先 |
| --- | --- | --- |
| そのまま（町の本体） | `town` `floor` `strip` `grime` `light-glsl` `box-glsl` `swapped` | `town/`（`light-glsl` の式4つは §4） |
| そのまま（道の脇の物） | `company` `feet` `feet-glsl` `steam` `props` `prop-glsl` | `town/` |
| そのまま（小物の絵） | `prop-art` `prop-brush` `prop-pictures` | `town/` |
| そのまま（部屋と店の中） | `rooms` `room-brush` `room-fittings` `room-clinic` `room-eatery` `room-lodging` `room-workshop` `store-glsl` `store-sheet` `store-goods` `store-wear` `store-cafe` `shop-glsl` | `town/` |
| そのまま（看板） | `sign-brush` `sign-arts` `sign-scenes` `sign-glsl` `sign-pictures` `signs` | `town/` |
| そのまま（モデル） | `morph` | `models/` |
| 分ける | `kinds` `writer` `load` `floor-glsl` `shops` | §4 |
| 残る（import は変わる） | `across` `arcade` `block` `boards` `boats` `bridge` `dressing` `festoon` `frontage` `ground` `hall` `kerb` `landmark` `lane` `market` `neon` `overhead` `pipes` `pods` `shop-front` `shut` `station` `three` `towers` `tunnel` `wall-glsl` | `megacity/` |

`megacity/assets/`（GLB 21点。回る輪の町も使う）は `town/assets/` へ移す。

## 4. 分けるファイル

### `kinds`

| 行き先 | 名前 |
| --- | --- |
| `town/kinds.ts`（今の37） | `Side` `Section` `liesOpen` `across` `RoadPoint` `DECK` `Stretch` `Road` `sectionOf` `Plan` `BLOCK` `LOOP` `LAP` `PUT_EVERY` `LAMPS` `TRACKS` `WHARF` `FLOODS` `FLOOD` `LAMP_ARM` `STRIDE` `Kind` `BARE` `Sign` `Shop` `ShopKind` `propNames` `PropName` `PropPlace` `Foot` `Vent` `Glow` `Cover` `Front` `Tint` `Block` `inks` |
| `town/kinds.ts`（加わる） | `shopTints`（`shops` から）、新しい `openRight` `LAMP_IN` `GLOBE_IN` `PLATFORM` |
| `megacity/kinds.ts`（残る13） | `districts` `District` `sections` `wallAt` `VIADUCT` `LANE_LAMP` `lampAt` `openSides` `STEP` `WALKS` `LINES` `CUTS` `Bore` |
| `megacity/kinds.ts`（加わる） | `sorts`（`writer` の `citySorts`。`hangar/kinds.ts` の `sorts` と同じ形）、`CityRoad = Road<District>`、`CityStretch = Stretch<District>`、`CityDraft = Draft<District, PropName>` |

- `Road`・`Stretch`・`RoadPoint`・`Plan` の既定の型引数 `= District` を外す。引数なしで書いていた所は、`CityRoad`・`CityStretch`・`Plan<District>` にする（型検査がすべて指す）。
- 新しい値は、共通のシェーダーが知っている通りの寸法。`megacity` の `sections` と `lampAt` はこれを使って書き、値は変えない。

```ts
/** 灯りの位置がシェーダーに焼かれている通りの、開いた側の端までの距離（m）。 */
export const openRight = { avenue: 3.6, quay: 2.9, neon: 5.8, bridge: 3.1 } as const;
/** 端から街灯の柱までと、球形の灯りを載せた柱まで。 */
export const LAMP_IN = 0.45;
export const GLOBE_IN = 2.3;
/** 道の中心からホームの端まで。 */
export const PLATFORM = 3.2;
```

本文を変えないために、式は次の形にする（出てくる数字は今と同じ）。

| 場所 | 今 | 後 |
| --- | --- | --- |
| `light-glsl` の `lampRow` | `lampAt("avenue")`（`quay`・`bridge` も同じ） | `openRight.avenue - LAMP_IN` |
| 同 | `sections.neon.right - lampAt("neon") - LAMP_ARM` | `openRight.neon - (openRight.neon - GLOBE_IN) - LAMP_ARM` |
| `floor-glsl` の線路の判定 | `sections.station.right + 0.105` | `PLATFORM + 0.105` |

### ほかの4つと `hourOf`

| 今 | 行き先 | 名前 |
| --- | --- | --- |
| `writer` | `parts/random.ts` | `hash` `randomOf` |
| | `town/writer.ts` | `scale` `Tone` `toneOf` `lengthsOf` `facing` `Look` `Sorts` `createDraft` `Draft` と、中だけで使う物 |
| | `megacity/kinds.ts` | `citySorts`（`sorts` に改名） |
| `load` | `models/read.ts` | `Stuff` `distances` `Distance` `PropShape` `PropShapes` `readProp` `fetchProps` と、中だけで使う物 |
| | `town/load.ts` | GLB の一覧と `loadProps`（`steamtown/load.ts`・`ringtown/load.ts` と同じ形） |
| `floor-glsl` | `town/floor-glsl.ts` | `floorVertex` `floorFragmentOf`（地面・線路・映り込みの本文） |
| | `megacity/paving-glsl.ts` | `cityPaving` `floorFragment` |
| `shops` | `town/lots.ts` | `Lot` `lotsOf` |
| | `town/kinds.ts` | `shopTints` |
| | `megacity/shops.ts` | `Bay` `groundOf` `mouths` `shopWidth` `nextKind` と、中だけで使う物 |
| `ringtown/hours` の `hourOf` | `town/hour.ts`（新） | `hourOf`（`lampsAt` などは各町に残る） |

型の決まりを3つ直す。

- `createDraft` の `sorts` は省けなくする。巨大都市の2か所（`block.ts`・`boats.ts`）は `createDraft<District, PropName>(…, sorts)` と書く。
- `createDraft` と `Draft` の道の型でない方の型引数（出してよい小物の名前）の既定は `string` にする。
- `PropShapes<N>` の既定を外す。

## 5. ほかに直す物

| 物 | 直し方 |
| --- | --- |
| `test/parts-boundary.test.ts` の `drawing` | `megacity/` の `company` `feet` `props` `steam` `strip` `town` を `town/` に、`megacity/load.ts` を `models/read.ts` に、`megacity/morph.ts` を `models/morph.ts` にする。`megacity/three.ts` は残る。並びは名前順 |
| 同じファイルに試験を足す | 下の1件 |
| `test/` | import のパス。`ringtown.test.ts` の `hourOf`、`megacity-props.test.ts` の GLB のパス。`steamtown.test.ts` の巨大都市の `lampAt("quay")` は `openRight.quay - LAMP_IN` にする。試験のファイル名は変えない |
| `browser/` | `files.js` の `parts/megacity/assets` を `parts/town/assets` に、`megacity.fixture.ts` の import。Worker の一覧は変わらない |
| `scripts/` | `megacity/make.ts`（`assets` の書き出し先と import）、`megacity/look.ts`、`props.ts`、`hangar/specs.ts`、`steamtown/look-page.ts`。`kit.py`・`art.py`・`glb.ts`・`tank.py` のコメントのパス |
| [`docs/avatar-parts.md`](../docs/avatar-parts.md) | 決まりに「町はよその町を読まない。町が共有する物は `town/`」を足し、一覧に「町の土台」「モデルの読み込み」の2行を足す。4つの町の節にある `megacity/` のパスを直す |
| `README.md` | 部品の一覧に上の2つを足し、部品の数を直す |

`package.json` の `exports` は、町も `models/` も名指ししていないので変えない。Eumenes は `exports` の入口だけを読み、`megacity` が出るのはメニューの絵のコメント1行だけなので、変える物はない。版はここでは上げない。

足す試験（`imports` は今の試験の関数）。

```ts
const towns = ["megacity", "steamtown", "ringtown", "hangar"];
test("a town reads no other town, and what the towns share reads none", () => {
	const found = files.filter(isPart).flatMap((path) =>
		imports(path)
			.filter((to) => {
				const read = to.split("/")[1]!;
				return to.startsWith("parts/") && towns.includes(read) && read !== path.split("/")[1];
			})
			.map((to) => `${path} -> ${to}`),
	);
	expect(found).toEqual([]);
});
```

## 6. 順番

段ごとに `bun run check` を通してから次へ進む（`drawing` の一覧は、ファイルを移した段で直す）。コミットは、頼まれたときに段ごとに分ける。

| 段 | 内容 |
| --- | --- |
| 0 | §8 を確かめ、§7 の「前」の値を取る |
| 1 | `random.ts`（`writer` から分ける）と `town/hour.ts` |
| 2 | `models/`（`read.ts`・`morph.ts`）。`megacity/load.ts` には一覧と `loadProps` だけが残る |
| 3 | `kinds` を分ける。定数と型の直し |
| 4 | 町の本体：`town` `floor` `strip` `grime` `light-glsl` `box-glsl` `swapped` `writer`、`floor-glsl` と `shops` の分割 |
| 5 | 道の脇の物：`company` `feet` `feet-glsl` `steam` `props` `prop-glsl` `load` と `assets/`、`browser/files.js`、`make.ts` |
| 6 | 絵と店：小物の絵、部屋と店の中、看板 |
| 7 | 境界の試験、`docs/`、`README.md`、`grep -rn "megacity/" src test browser scripts` でコメントの古いパスを直す。ブラウザー試験 |

## 7. 絵が変わらないことの確かめ

確認の道具は `verification-reports/avatar-town-base/` に置き、git に入れない。段0で値を取り、各段の後に同じ値になることを見る。

| 何を | どう |
| --- | --- |
| 形の数値 | `buildBlock`・`buildTown`・`buildRing`・`buildHangar` を、番号 1・1007・54330、街区 0〜39、近くと遠くの両方で作り、JSON の SHA-256 を比べる。この4つの関数は場所が変わらないので、同じ道具が前後で動く |
| シェーダーの本文 | `test/stand-ins.ts` の代役で、散歩の4つの土地の全区画を描き、組み立てた本文（コメントと空行を除く）の SHA-256 の集まりを比べる。これも場所の変わらない `themes/walk` だけを呼ぶ |
| コード | 前のコミットと後で、`megacity/` と移し先の一番外の宣言を、コメントを除いて突き合わせる。違ってよいのは §4 の定数・式・型の直しと、`hourOf` の移動だけ |
| GLB | `git diff -M` で、21点が中身の同じ改名になっている |
| 固定試験 | `bun run check`。面の重なり（`*-planes.test.ts`）と、同じ番号から同じ街の試験を含む。同じ番号の試験は1回の中の比較なので、移す前との一致は上の値で示す |
| ブラウザー試験 | `browser/megacity.spec.ts`、`browser/walk-city.spec.ts`（4つの町）、`browser/space.spec.ts`（`models/` を通る施設）を1つずつ。見るのは GPU の誤り・明るさの幅・残り物で、前の絵との画素の一致ではない |

## 8. 始める条件

今は別の作業が `megacity/`・`ringtown/`・`steamtown/`・`hangar/`・`buildings/` と試験を直している。次がそろうまで始めない。

1. その作業が終わってコミットされたと、利用者が確かめた。
2. `git status --porcelain -- src test browser scripts docs README.md package.json` が何も出さない。
3. そのコミットで `bun run check` が通る。
4. §1 の数と §3 の一覧を数え直す。`megacity/` にファイルが増えていたら、よその町が読む物は `town/`、そうでなければ残す。よその町を読む import が増えていないかも見る。

## 9. 危険と大きさ

| 危険 | 抑え方 |
| --- | --- |
| 同じ時の別の作業と全面的にぶつかる | §8。移す間は、ほかの人に町と試験を直させない |
| 回る輪の町と格納庫は、シェーダーの本文の1か所を探して差し替える | 本文を変えない。§7 の本文の比較と、差し替え先がなければ例外になる仕組みで分かる |
| 分けた5ファイルは、行の履歴が追いにくくなる | 分割は中身を書き直さず、宣言をそのまま運ぶ |
| コメントの古いパスは試験に出ない | 段7の grep。コメントの `./kinds.ts` のような相対の書き方も見る |
| `town/` の灯りと床には、荷船・線路・ホームなど巨大都市の景色の本文が残る | 名前で「全部の町に届く」と分かるようになる。抜くのは別の仕事 |

大きさは約200ファイル（移動36、分割5、`megacity/` に残る26、外の import 元が約125。重なりを含む）と GLB 21点の改名。ほとんどは import の行だけの変更。

**含まないもの**：見た目と動作の変更、町ごとのシェーダーの作り直し、`scripts/megacity/` の共通道具（`kit.py`・`glb.ts`。ほかの町と宇宙の作るスクリプトも使うので、同じ問題があるが別の仕事）の置き場所、試験の名前、前の設計書の書き換え。

## 10. 確かめたことと見込み

- **確かめた**：§1 の数と名前。§3〜§4 の表の通りに移したと仮定して import のつながりを組み直し（宣言ごとに、使う名前を追った）、土台から町へ、町から別の町への import が0になること。`exports` と Eumenes（読んだだけ）。
- **見込み**：移しても形とシェーダーの本文が同じになること（§7 で確かめる）。ブラウザー試験が通ること。`test/stand-ins.ts` は、始める時点でコミットされていること（無ければ、本文の比較は `src/parts/` が書き出している文字列の比較に代える）。

## 11. 実装の記録

2026-12-24に段0〜7を実施した。比べる相手はコミット `ec31070`。コミットはしていない。以下の「今」「後」で書いた §1〜§10 は、実施前の設計のまま残す。

### 始めた時の状態と数え直し

- §8 の2（作業ツリーが何も出さない）は満たさないまま、指示に従って始めた。ほかの作業の未コミットの変更は内容を変えず、移動で要る import の行だけを直した。
- §8 の4：`megacity/` は67ファイル、GLB は21点で同じ。よその町が読むモジュールと名前も §1 と同じ（`ringtown/` の `kinds` を読むファイルが21から22になっただけ）。後から増えた `test/planes.ts` などが読む `CUTS` は `megacity/` に残した。
- 移す前の対象の試験は、負荷が高い時（load average 約40）に4件が時間切れになった。移した後は、同じ4件を含めて通った。

### 設計との違い

| 物 | 違い |
| --- | --- |
| `test/ringtown-props.test.ts` | 小物の名前の重なりを見るフォルダー名を `megacity` から `town` にした（GLB の移動に伴う。§5 の一覧に無かった） |
| `test/` のほかの所 | §4 の型の直しで `CityRoad`・`CityStretch`・`PropShapes<PropName>` になった。`planes.ts`・`steamtown.test.ts` はパスを書いたコメントも直した |
| コメント | 移した先を指すように直した。`megacity/paving-glsl.ts` の1か所はシェーダーの本文の中のコメント（コメントを除いた本文は同じ） |
| 段ごとの確かめ | `bun run check` 全体ではなく、型検査・lint・対象の試験・下の値の比較を行った（`deadcode` は段3〜6と最後） |

### 移した後の数

`town/` 41ファイルと GLB 21点、`models/` 2、`megacity/` 29（残る26と `kinds`・`shops`・`paving-glsl`）、`parts/random.ts`。前の場所からの書き出し直しは無い。`town/` と `models/` から町への import、町から別の町への import は0で、`test/parts-boundary.test.ts` の足した1件が守る。

### 測った値

確認の道具は `verification-reports/avatar-town-base/`（git に入れない）。段0の値と、段1・2・3・4・5・6・7の後の値がすべて一致した。

| 何を | 前と後（同じ） |
| --- | --- |
| 形の数値（4つの関数 × 番号3つ × 近く・遠く。各40街区） | 24組。まとめた SHA-256 の先頭 `ab2382e3019ac808` |
| シェーダーの本文（コメントと空行を除く） | 131種（夜の街39・スチームパンク50・宇宙ステーション77・格納庫23。町の間で重なる物を含む）。`802c05c9a789b963` |
| GLB | 21点。`0bddf72835fc0af9`。各ファイルの git の blob も移す前と同じ |
| 一番外の宣言（コメントと import を除く） | 違いは §4 の定数・式・型の直し、`citySorts` の改名、`City*` の別名、`createDraft` の引数、`hourOf` の移動だけ |

型検査、lint、整形の確認、`deadcode` は通った。対象の試験は、4組で448件が通った。

移した後に、全部の検査とブラウザー試験を別に走らせた。整形・lint・型検査・`deadcode` は通り、固定試験は1,106件が通って1件が落ちた。落ちたのは、同じ時に別の作業で作りかけだった日用品（`household`）の寸法の試験で、この変更とは関係がない。ブラウザー試験は `megacity.spec.ts` 4件・`walk-city.spec.ts` 6件・`space.spec.ts` 2件が全部通った。

独立したレビューを1回行った。移動そのものへの指摘は無かった。境界の試験が `.ts` の URL しか見ず、よその町のモデルを `new URL` で読んでも通ることが分かったので、すべての URL を見るように直した。
