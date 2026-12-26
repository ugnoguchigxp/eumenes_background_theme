# パラメトリック小物（メガネ・サングラス・指輪・腕輪・ネックレス）

日付: 2026-12-26　状態: **実装・検証済み**

## 決定した方針：二層構造

人物に装着できる小物5品目（メガネ・サングラス・指輪・腕輪・ネックレス）は、**物の実体（形・材質・持ち手・可動部）を `src/things/` の純 TypeScript パラメトリック関数として独立させ、人物側には体格・衣服へ合わせる装着フィッター（`scripts/people/worn-*.ts`）を置く二層構造**とする。

- **独立小物（`src/things/` + `scripts/play/made.ts`）**: 劇中での着脱・受け渡し・机置き・単体アップ撮影・`works/` からの再利用に対応し、`test/things.test.ts` と `bun scripts/thing.ts` の自動検査・GLB 書き出しにそのまま乗せる。
- **既存 `Person.wear` との住み分け**: 既存の `wear.glasses` / `wear.watch` / `wear.necklace` 等はモブ・背景キャラの軽量な常時装着として互換性を維持する。`Person` スキーマや Eumenes 側設定、既存の固定 GLB `necklace`（女神の首飾り）には影響させない。

## モジュールとパラメータ（`src/things/`）

メガネとサングラスは構造が共通なため `eyewear.ts` に統合し、小道具登録（`scripts/play/made.ts`）側で `glasses` / `sunglasses` の2入口として公開する。

| モジュール | 登録名 | 主なパラメータ (`values`) | 可動部 (`joints`) |
| --- | --- | --- | --- |
| `eyewear.ts` | `glasses` / `sunglasses` | `shape`（round / boston / square / wayfarer / catEye / aviator）、`rim`（full / half / rimless）、`wide`（0.125–0.155 m）、`tall`（0.65–1.05）、`thick`（0.0022–0.0055 m）、`bridge`（single / double）、`lens`（clear / smoke / green / amber）、`frame`（tortoise / black-steel / gold / silver / brass / lacquer-red） | 左右テンプルの折りたたみ（`left-temple` / `right-temple`） |
| `ring.ts` | `ring` | `size`（内径 0.015–0.022 m）、`wide`（0.0026–0.007 m）、`profile`（domed / flat / twisted）、`stone`（none / round / square / oval / signet）、`stoneSize`（0.0035–0.009 m）、`metal`（gold / silver / rose-gold / brass / black-steel）、`gem`（gem / ruby / sapphire / emerald / pearl / amber） | なし |
| `bracelet.ts` | `bracelet` | `kind`（bangle / cuff / chain / beads）、`wide`（内径 0.054–0.072 m）、`thick`（0.0032–0.014 m）、`count`（one / two / three）、`charm`（none / drop / bead）、`stuff`（gold / silver / rose-gold / brass / black-steel / brown-leather / walnut）、`accent`（pearl / ruby / sapphire / emerald / amber / gem） | なし |
| `necklace.ts` | `necklace` | `kind`（chain / pearls / choker / collar）、`drop`（0.12–0.28 m）、`thick`（0.0028–0.011 m）、`pendant`（none / drop / round / diamond / cross）、`pendantSize`（0.012–0.028 m）、`metal`（gold / silver / rose-gold / brass / black-steel）、`gem`（pearl / gem / ruby / sapphire / emerald / amber） | なし |

### 材料の追加（`src/parts/household/kinds.ts`）

原色を避け灰色を混ぜた落ち着いたトーンで `smoke-lens`・`green-lens`・`amber-lens`・`silver`・`rose-gold`・`pearl`・`ruby`・`sapphire`・`emerald` を追加する。また `src/props/made-drawn.ts` の `paintOf()` でガラス材の不透明度を固定値 `GLASS`（0.34）ではなく `stuff.hides` から読むようにし、透明レンズ（0.14）とサングラスレンズ（0.62–0.78）を正しく描き分ける。

## 人物フィッティングと `Worn` 拡張

`src/play/registered.ts` の `Worn` を `"neck" | "face" | "hair" | "waist" | "eyes" | "wrist" | "finger"` に拡張する。

- **`eyes`（`scripts/people/worn-eyes.ts`）**: `iris_l` / `iris_r`・`bridge`・`earroot_l` / `earroot_r` と顔前面・側面の頂点から幅・高さ・前方クリアランス・テンプル開き幅を算出し、`head` ボーンへ 100% リジッドバインド。装着時は目元が黒ずまないよう `castShadow = false` にする。
- **`finger`（`scripts/people/worn-finger.ts`）**: 左薬指基節（`left_hand_ring_1`）を既定とし、断面半径を実測して内径を `radius + 0.5 mm` に合わせ、同ボーンへ 100% リジッドバインド。
- **`wrist`（`scripts/people/worn-wrist.ts`）**: `extras-wrist.ts` の手首断面（`hull(cut(...))`）を流用し、素手時は手首断面へ、長袖で覆われる場合は袖外径を測って袖上へ自動フィットする。`left_forearm_wrist` へ 100% バインド。
- **`neck`（`scripts/people/worn-neck.ts` 拡張）**: 既存の幅広カラー（`maxX - minX > 0.21 m`、固定 GLB `necklace`）の経路は完全維持し、それ以下のパラメトリックなネックレス（`pendant`）は `necks()` の前面デプス面と首周り半径へ投影して垂らす。

## 検証の基準

1. `test/things.test.ts`（新4品目）と `test/parts-boundary.test.ts` がすべて pass すること。
2. `test/worn-accessories.test.ts` で 3 体型（細身・標準・大柄・長袖ジャケット込み）に対する 5 小道具（`glasses`・`sunglasses`・`ring`・`bracelet`・`pendant`）のめり込み・ボーンウェイト・`castShadow`・`put-on` / `take-off` 台本検証が pass すること。
3. 既存の `test/wearing.test.ts`・`test/wearing-lies.test.ts`・`test/kept-files.test.ts` が退行しないこと。
4. `bun scripts/thing.ts eyewear ring bracelet necklace` の単体シートと、人物装着確認画像（`verification-reports/parametric-accessories/`）を目視確認すること。

## 検証結果（2026-12-26）

- **単体生成（`bun scripts/thing.ts`）**: 4品目すべて fault 0 件で GLB / WebP シート出力済み（`eyewear`: 0.142 × 0.046 × 0.137 m / 2,068 tris / 32.9 KB、`ring`: 0.022 × 0.006 × 0.025 m / 1,208 tris / 18.1 KB、`bracelet`: 0.074 × 0.006 × 0.074 m / 720 tris / 9.6 KB、`necklace`: 0.144 × 0.191 × 0.011 m / 864 tris / 12.6 KB）。
- **型検査・整形・Lint**: 対象18ファイルすべて `bun fmt`（差分0件）・`bun lint`（0件）。`bun run typecheck` は全1,906ファイル中、本件関連ファイルは 0 エラー（並行作業中の `scripts/animals/animal.ts` / `rig.ts` のみ既存エラー11件）。
- **自動試験**:
  - `test/things.test.ts -t "bracelet|eyewear|necklace|ring"`: 20 pass / 0 fail（365 expect）。
  - `test/worn-accessories.test.ts`: 2 pass / 0 fail（98,010 expect）。
  - `test/kept-files.test.ts`・`test/wearing-lies.test.ts`・`test/parts-boundary.test.ts`・`test/wearing.test.ts`: 19 pass / 0 fail（393 expect）。
- **目視確認（`verification-reports/parametric-accessories/worn.webp`）**:
  - `glasses` / `sunglasses`: レンズの透過とセル輪郭除外を `src/props/made-drawn.ts`・`src/props/cel.ts` で反映し、透明レンズ越しに目元が明瞭に見え、スモークレンズも適度に透けることを確認。
  - `pendant`: 肩側で半径が膨らんでいた問題（`round(π/2, neck.y + 0.032) = 0.105 m`）を首元の実測クランプ（`<= 0.068 m`）と `front()` 下限維持の連続2区間カーブに修正し、白襟リブ付近まで途切れず沿うことを確認。
  - `bracelet` / `bracelet-sleeve`: 素手では2連バングル＋チャームが手首に密着。長袖ジャケットは `clothes` 頂点を直接走査して袖外径（コーナー半径含む）を測り、C字カフの開口部を内側（`-back`）へ向けることで袖外周に食い込みなく収まることを確認。
  - `ring`: 左薬指基節に密着して装着されることを確認。
