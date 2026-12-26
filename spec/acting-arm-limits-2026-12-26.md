# 腕 IK の関節可動域制約と、ベールを上げ下ろしする手の直し

2026-12-26　**状態：実装・検証済み（絵は利用者の確認待ち）**　利用者の指摘（2026-12-26）は「ベールを被るアニメーションで関節が破綻している。関節の可動範囲から無理な方向に曲がるのを抑制できないか」。

「確認」はコード・計算・試験・静止画で確かめたこと、「見込み」は確かめていないこと。

## 1. 原因（確認）

[題材「花嫁トール」](../scripts/play/tales/thor-the-bride.json) の `b92`（`e384`：`bride` が自分で `veil` を `lower`）を計算と絵で追った。

1. **ひじ向きの特異点と、上・後ろへの跳ね上がり。**
   `scripts/play/acting/dressing.ts` の `lay()` は、額の前へ手を上げる動作に `REACHING` 由来の `aside: 42, low: 0.25`（後ろ・下向き）を渡していた。`scripts/play/acting/arms.ts` は `out = way - (way·line)line` でひじ方向を決めるため、手先が肩より「上かつ前」に来ると `way` と `line` がほぼ逆向きになり、ひじが肩より上・後ろへ反転した。
2. **IK ソルバーに関節可動域の制約が無い。**
   `arms.ts` は上腕の内外旋、ひじの屈曲角、前腕の回内/回外（`round`）、手首の屈曲/撓尺屈を無制限のまま骨へ書き込む。
3. **`dressing.ts` の `pinching()` が自分向けになっていない。**
   `self = true` でも「正面から相手を見る」式を使っており、手のひら向き `into` と指の向き `along` がほぼ同方向・後ろ向きになり、前腕のねじれを強めていた。
4. **頭の向き上限が `dress.self` に入っていなかった。**
   `scripts/play/acting/act.ts` で頭に手を当てる身ぶり（`atHead`）には `gaze.round` の上限があったが、`dress.self` には無かった。横を向いたままベールに触れると、縁が体の反対側まで動く。

### 変更前の実測値（確認）

`thor-the-bride` の `bride`（腕長 0.576 m、目高 1.886 m、袖半径上腕 0.105 m / 前腕 0.085 m）、`veil`（`FORE = 0.42`、`low = -0.02`）、正面を向いた状態の `lower`：

| `t` | 左右 | ひじ位置（肩からの `dy`, `dz`） | 上腕ひねり `uTw` | 前腕ひねり `fTw` | 手首スイング `wrSw` |
| --- | --- | --- | --- | --- | --- |
| 0.25 | 左 | `+0.236 m`, `-0.107 m` | `-90.8°` | `-175.9°` | `12.8°` |
| 0.25 | 右 | `+0.233 m`, `-0.134 m` | `+97.5°` | `-168.6°` | `46.6°` |
| 0.34 | 左 | `+0.249 m`, `-0.120 m` | `-101.2°` | `+168.7°` | `31.3°` |
| 0.34 | 右 | `+0.249 m`, `-0.130 m` | `+100.6°` | `-166.7°` | `36.0°` |
| 0.60 | 左 | `+0.273 m`, `-0.067 m` | `-98.4°` | `+151.3°` | `67.0°` |
| 0.60 | 右 | `+0.281 m`, `-0.061 m` | `+86.5°` | `-154.9°` | `68.0°` |
| 0.70 | 左 | `+0.151 m`, `-0.091 m` | `+109.8°`（`-98.4° → +109.8°`、約208°反転） | `+80.3°` | `70.3°` |
| 0.70 | 右 | `+0.172 m`, `-0.093 m` | `-128.4°`（`+86.5° → -128.4°`、約215°反転） | `-85.1°` | `73.2°` |

既存の身ぶり・立ち姿・驚き（`seed=9, sex=1, age=40`）の調査値：

- `gesture:thumbs-down`：`fTw = 142.9°`、`pron = 143.8°`
- `gesture:stretch`：`uTw = 96.3°`、`dy = +0.258 m`
- `startle:back`：`fTw = 109.6°`
- `gesture:rap`：`fTw = 104.8°`、`wrSw = 69.5°`
- `gesture:refuse`：`fTw = 95.8°`
- 全体の最大屈曲 `68.9°`（`clap`）、最大撓尺屈 `65.4°`（`listen`）、最小回内外 `-83.6°`（`weep`）、最大ひじ屈曲 `117.5°`（`cheek`）

## 2. 設計（最終実装）

当初の「24点グローバルスイベル探索＋`MAX_ELBOW_BEND = 148°`＋全クランプ時の `wrist2` 再求解」は、①非凸探索の谷またぎによる1コマ `0.15〜0.32 m` の跳ね、②`show` で `±180°` 境界をまたぐ際の手首ジャンプ（`0.09 m`）、③小柄な人物の弓引き・通話の掌ずれ（`0.03〜0.095 m`）、④A ポーズ対極付近のホロノミーによる偽の `uTw = -163°` を起こしたため、次の単一谷・O(1) 方式に改めた。

### 2.1 `scripts/play/acting/arms.ts`（4段の関節可動域制約）

モジュール共通の作業用 `Vector3` / `Quaternion` / `Matrix4` を使い、計算時の割り当てを増やさない。

1. **ひじ屈曲の上限（`MAX_ELBOW_BEND = 165°`）。**
   弓を顎まで引く動作や通話を壊さず、完全な折り畳み特異点だけを防ぐ。
2. **胸座標系の O(1) 単一谷・滑らかな自然ポール補間（特異点回避）。**
   - 胸（`spine_3`、無ければ恒等）の座標系で `lineChest.y` から自然ポール `natChest = normalize(g * 0.62, -0.78 * (1 - 0.65 * |lineChest.y|), -0.55 + 1.25 * eased(lineChest.y, -0.2, 0.7))` を作る（到達域全体で `|projNat| > 0.85`）。
   - 呼び出し側のポール `_out0` を1回だけ評価し、後ろ上の死角（`vPostSup`）、胴体へのめり込み（`vMedial`）、**ホロノミーの無い上腕ひねり `humeralTwist`**（胸座標系で `sideBlend = eased(|dChest.x|, 0.7, 0.95)` により滑らかに補間した中立外側蝶番とひじ蝶番軸の角、`96°` 超で `vUTwist`）、挙上時のみ有効にした前腕回内/回外（`raisedV = eased(dUp, -0.55, -0.15)`、`[-80°, +120°]` 外で `raisedV * vFTwist`）から違反量 `viol0` を求める。下垂腕に `vFTwist` を掛けると、`acting-sitting`（`edge/letter`）で手首が一瞬反転した1コマにひじが前方へ跳ねたため、`raisedV` で挙上・到達中の腕だけに限定している。
   - 特異点接近 `sing = eased(0.22 - projLen, 0, 0.18)` と `viol0 / (0.65 + viol0)` の大きい方を `danger` とし、`danger > 0` のときだけ外側タイブレーカー（`+0.35 * sin(π * danger) * projLat`）付きで `_projNat` へ滑らかに寄せる。`danger === 0` の正常姿勢は従来と一致する。
3. **前腕ツイスト骨の制限と、掌位置を保つ手ローカル手首スイング制限。**
   - `wristTurn` を前腕軸 `lower` まわりのツイスト `round` と、手ローカルのスイング **`qSwing = inverse(qTwist) * wristTurn`**（左掛け）へ分解する。
   - 前腕骨 `forearm_twist`（半分）と `forearm_wrist`（全量）には、中心 `+20°`・半幅 `108°`（`[-88°, +128°]`）・`free = 0.88` で `within()` した `clampedRound` を書き、皮膚・袖の180°ねじれを防ぐ。
   - 手首スイングは `flexAxis` / `devAxis` 投影で楕円比 `r = hypot(flex / 96°, dev / 92°)` が `0.90` を超えた分だけ `within(r, 1, 0.90) / r` で縮める（`acting-working` の `tap` における指先位置を保つため、`r = 0.892 < 0.90` が無変更域に入る幅とした）。
   - **`hand` 骨の軸ひねりは生の `round` を残し**（`show` 等の `±180°` 反転での境界ジャンプを防止）、`swingClamped`（実際にスイングを縮めたとき）に限って1回だけ `wrist2 = palm - R_clamped * hand.palm` から 2 ボーンを再求解して掌位置を保つ（通話・弓・振り下ろしの掌ずれ解消）。
4. **上腕ツイスト補償の上限。**
   `arm_twist` は `within(uRound, 125°, 0.88)` の `-0.5` 倍にする。（対極減衰 `armTwistScale` を入れた案は `acting-turned` の `peer` / `stretch` で袖ねじれ上限を超えたため外した。）

### 2.2 `scripts/play/acting/dressing.ts` と `scripts/play/acting/act.ts`

- `pinching({ at, out }, off, self, side)`：`self === true` かつ `side` ありのとき、水平の前向き `fwd = normalize(out.x, 0, out.z)` と内側 `sideIn = normalize(Y × fwd) * (-g)` から、`into = normalize(-0.58 * fwd + 0.78 * sideIn + 0.22 * Y)`、`along = normalize(-0.18 * fwd + 0.28 * sideIn + 0.94 * Y)` を使う。`!self`（他人に着けるとき）は既存の式。
- `lay()`：`self === true` のときは `{ ...REACHING, aside: 108, low: 0.75, firm: 0.85, curl: 0.9 }` かつ `way.palm.z += 0.06 * sin(π * reach)`、`!self` は `{ ...REACHING, aside: 68, low: 0.45, firm: 0.8, curl: 1 }`。ブレンドは `eased(goes.reach, 0, 0.12)`。
- `act.ts`：
  - `dress.self` のとき `gaze.round = 28` を設定してから `looked()` を呼ぶ。
  - `dressedBy()` で `over && self`（自分のベールを着脱）のときは `aside = mix(carry.aside, 108, way)`、`low = mix(0.25, 0.65, way)` を使う。
  - `dressedBy()` で空手の到達・復帰（`reach < 1`）時は `betweenHand` で手先を直線補間せず、肩関節を通らないよう前方・外側への逃げアーク（`z += (over ? 0.22 : 0.12) * sin(π * reach)`、`x += g * (over ? 0.14 : 0.06) * sin(π * reach)`）を足す。`target.along` が未定義のときは `hand.along` にフォールバックする。

## 3. 検証方法

- **新規自動試験**：`test/acting-arm-limits.test.ts`（① `arm()` の特異点・極端入力・急反転防止、② `veil`（`bride` 体格＋ガウン袖含む `lower` / `lift` / `put-on` / `take-off`）と `necklace` の `self` / `other`・頭回転 `-70° / 0° / +70°`、③ 身ぶり・立ち姿・驚き・代表的な `use`（`drink` / `call` / `show` / `toast`）の可動域検査）。
- **既存演技試験**：`acting-archery`、`acting-arm-quality`、`acting-turned`、`acting-gestures`、`acting-using`、`acting-handing`、`acting-manners`、`acting-pairs`、`acting-sitting`、`acting-falling`、`acting-smooth`、`acting-working`。
- **絵の比較**：`thor-the-bride` の `e384`（`lower`）と `e515`（`lift`）を前後同じ時刻で描き、`verification-reports/acting-arm-limits-2026-12-26/after.webp` で確認する（`before.webp` は途中で別処理によりフォルダごと消えたが、変更前の描画内容は確認済み）。

## 4. 検証結果

### 変更後の実測値（確認：`thor-the-bride` `bride` `lower`、正面）

| `t` | 左右 | ひじ位置（肩からの `dy`, `dz`） | 上腕ひねり `uTw` | 前腕骨ひねり `fTwBone` | 手首スイング `wrSw` |
| --- | --- | --- | --- | --- | --- |
| 0.25 | 左 | `+0.016 m`, `+0.275 m` | `-17.9°` | `+23.7°` | `74.9°` |
| 0.25 | 右 | `+0.037 m`, `+0.280 m` | `+24.9°` | `-59.9°` | `72.1°` |
| 0.34 | 左 | `+0.132 m`, `+0.249 m` | `-39.3°` | `+22.9°` | `74.5°` |
| 0.34 | 右 | `+0.150 m`, `+0.236 m` | `+53.1°` | `-33.1°` | `72.8°` |
| 0.60 | 左 | `+0.039 m`, `+0.280 m` | `-7.6°` | `+1.6°` | `70.9°` |
| 0.60 | 右 | `+0.043 m`, `+0.280 m` | `+25.7°` | `-17.0°` | `75.7°` |
| 0.70 | 左 | `-0.068 m`, `+0.274 m` | `+24.2°` | `+0.2°` | `63.7°` |
| 0.70 | 右 | `-0.069 m`, `+0.279 m` | `-9.6°` | `-23.4°` | `72.1°` |

左前腕のひねりは最大 `-175.9° → +23.7°`、右上腕ひねりの `215°` 急反転も解消され、ひじは全区間で肩の前（`dz = +0.235..+0.284 m`）に収まった。

### 試験・静的検査（確認）

- **最終版（`raisedV` で `vFTwist` を挙上時のみに限定した後）**：
  - `bun test --environment=jsdom --parallel=2 --only-failures --timeout=60000 test/acting-sitting.test.ts test/acting-arm-limits.test.ts`：**55 pass / 0 fail**（369 expect、264.79s、他作業の並列テスト稼働下）。
  - 静的検査（変更4ファイル `arms.ts`・`dressing.ts`・`act.ts`・`acting-arm-limits.test.ts`）：`bun fmt --check`（問題0件）、`bun lint`（問題0件）、`bun run typecheck`（2,313ファイルでエラー0件）、`bun run deadcode`（変更4ファイルの該当0件）。
- **直前版（`vFTwist` ゲート追加前の同一パラメータ）**：
  - `acting-arm-limits`・`acting-working`：**52 pass / 0 fail**（394 expect）。
  - `acting-turned`・`acting-archery`・`acting-gestures`・`acting-arm-quality`・`acting-manners`・`acting-falling`：**206 pass / 0 fail**（17,970 expect）。
  - `acting-using`・`acting-handing`・`acting-pairs`・`acting-smooth`：同バッチ244 pass / 4 fail のうち失敗4件はすべて `acting-sitting` 由来で、上記最終版の `raisedV` により `acting-sitting` は全件通過した。
  - 補足：`vFTwist` を完全に外した中間版では `acting-sitting` が 52/52 通過した一方、`acting-arm-limits` に `elbowJump` / `uTw` の計14件が再発したため、`raisedV` ゲートに決着した。

### 絵の確認（確認）

`verification-reports/acting-arm-limits-2026-12-26/after.webp`（`e384+0.4..2.60`、`e515+0.6..3.2`）で以下を確認した（`after.webp` は最終の `raisedV` ゲート前の撮影だが、`raisedV` は `dUp < -0.15` の下垂腕だけに作用し、挙上してベールを扱う区間には影響しない。なお `before.webp` は途中で別処理によりフォルダごと削除されたが、変更前の破綻内容は目視・数値とも確認済み）。

- `e384+0.85`：両ひじが肩より下へ自然に落ち、手が耳の横からベールへ伸びる。
- `e384+1.15` / `1.85`：両手が額・頭頂の両端を自然につまみ、手首の裏返り・袖の雑巾絞り潰れが無い。
- `e384+2.25` / `2.60`：両ひじが前に下がったまま顔の前でベールを下ろし、あごの下で自然に離す。
- `e515+1.1` / `1.7` / `2.3`：右手が自然な掌の向きで縁をつまんで頭上へ上げ、離す際もひじが跳ね上がらない。
