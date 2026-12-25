# 実在の人物を似せて作る：骨格の再現・記号パーツ・マルチモーダルLLM／LARM VLM による反復調整

2026-12-25。**段0〜段5（案1〜案5）すべて実装・検証済み（絵は利用者の確認待ち）。**

## 1. 背景と目的

[シアターの題材22](theater-tales-2026-12-25.md) のうち、実在の人物を扱う14本で、登場人物が本人と全く似ておらず、誰が話しているのか直感的に分かりにくい問題がある。本計画は、既存の人の作り手（`scripts/people/`）を拡張し、**セル調の似顔絵（カリカチュア）として一目で誰だか分かる水準**まで再現度を高めるための設計と進め方を定める。

- **方針改定の提案**：[theater-tales-2026-12-25.md](theater-tales-2026-12-25.md) の「実在の人は、亡くなった人も、本人に似せない」という運用を改定し、特徴的な骨格・髪・生え際・眼鏡・ひげ・体型・服で本人らしく見せる方向へ切り替える。フォトリアルな顔面複製は行わない。話や会話が脚色・創作である旨の断りと、`test/tales.test.ts` の検査は維持する。
- **維持する前提**：
  - 外部の画像・スキャン素材や個別 Blender ヘッドは持ち込まず、`Asked` JSON（数値と型名）のみで表現する。
  - 70本ボーン、表情8種、まばたき、口パク、Full HD・毎秒24コマの描画性能を維持する。
  - 既存のモブ生成（`settled({ seed })`、`crowd.ts`、`examples.ts`）の後方互換性を壊さない。
  - `src/play/`・`src/player/`・`studio/` のランタイム境界を変えない。
  - 確認用の絵・参照写真・中間出力は `verification-reports/`（git 対象外）にのみ置く。

## 2. 現状の原因（コードと絵の実測から確認した4層）

| 層 | 問題 | 確認した根拠 |
| --- | --- | --- |
| **層1：入力と運用** | 台本の `cast[].person` で `kinds`・`face`（つまみ81本）・`drawn`・`hair.recess / bald / grey`・`look.brow / skin` がほぼ未使用。執筆 LLM 向けの選択肢一覧もモブ最小項目だけに絞られている | [theater-tales-2026-12-25.md](theater-tales-2026-12-25.md) の運用、`scripts/play/tales/*.json`、`scripts/write/people.ts`。なお `src/play/script.ts` 自体は深さ4・4000文字以内の任意の `Asked` JSON を受け入れ済み |
| **層2：`drawn: 0.8` によるアニメ幼顔への強制収束** | 既定値 `drawn: 0.8` で `drawnBy(0.8) = 1.0`・`lidsDrawn(0.8) = 1.0` となり、GNM 100次元骨格とまぶた形状が共通のアニメ曲線に100%上書きされる。さらに自動補正で目が拡大・鼻が縮小され、成人男性にも頬紅の下限が常時入り、しわも年齢固定で個人差を出せない | `scripts/people/asked.ts`（`drawn` 既定 `0.8`）、`contour.ts`（`kept = 0.3`）、`eye-drawn.ts`、`numbers.ts`（`eyeSize`・`eyeUpper`・`noseSize`・`faceLow`・`mouthCorner` の自動補正と `sane` クランプ）、`paint.ts`（頬紅の下限 `0.38`）、`face-lines.ts`（`folds` が年齢のみで算出） |
| **層3：記号パーツの不足と未活用** | 既存の `hair.bald`・`recess`・`grey`、立体口ひげ `bigMoustache`、革ジャン `leatherJacket` がほぼ未活用。加えて似顔絵のアイコンになる髪型・眼鏡が不足している | `scripts/people/hair-beard.ts`、`wear-overs.ts`、`hair.ts`、`extras-face.ts`。左右に広がるボサボサ白髪、細かい短めカール、後ろへ流す短〜中髪、リムレス／細縁の丸眼鏡・細縁スクエア眼鏡が無い |
| **層4：逆算パイプラインの不在** | 81本のつまみと型を本人像へ合わせるための、描画→批評→差分調整の反復ツールが無い | `scripts/people/` には確認シート（`look.ts`）と手作業画面（`creator.ts`）のみ |

## 3. 改良設計（4つの柱）

### 3.1 アルゴリズム改修：セル調の絵柄と「幼顔化」の分離（`scripts/people/`）

セル調の2階調塗りと輪郭線はそのまま保ちつつ、骨格や目鼻立ちを本人へ寄せられるようにする。

1. **`likeness` 軸の追加（`asked.ts`、`understood.ts`、`dials.ts`）**
   - `Asked` / `Person` に `likeness`（`0〜1`、既定 `0`）を追加する。
   - `likeness === 0` のときは既存の計算結果と完全一致させ、既存のモブ・`examples.ts`・`crowd.ts` を一切変化させない。
2. **`likeness > 0` 時のプロポーション制御**
   - `numbers.ts`：幼顔補正（`eyeSize`・`eyeUpper`・`noseSize`・`faceLow`・`mouthCorner` の自動加算）を `(1 - 0.75 * likeness)` で減衰させる。明示指定した `p.face` に対する `sane` クランプの押し戻しを緩和し、特徴的な顎・頬骨・鼻の主張を通す。
   - `contour.ts`：元の GNM 骨格の保持率 `kept` を `0.3` から `0.3 + 0.5 * likeness` へ引き上げる。
   - `face-wish.ts` / `face-rules.ts`：`likeness > 0` かつ明示指定のつまみの重み（`weightOf`）を強化し、破綻しない範囲で細目・大きな鼻・長い顎等の許容幅を広げる。`agreed()` 後の `broken(sizes) === []` と連続性（微小変化で跳ばない性質）は維持する。
   - `eye-drawn.ts`：細目・彫りの深さ・垂れ目など、`p.face` の効き幅を広げる。
3. **頬紅下限の解除（`paint.ts`、`chance.ts`）**
   - `paint.ts` で成人男性など `look.blush: 0` を指定したときにチークが完全に消えるようにする（既存モブの見た目は `chance.ts` 側で維持するか、`likeness > 0` のときのみ下限を `0` にする）。
4. **固有の顔線つまみ4本の追加（`asked.ts`、`dials.ts`、`understood.ts`、`face-lines.ts`）**
   - `Look` に以下を追加（各 `0〜1`、既定 `0`）。`face-lines.ts` の `folds()` で、`age` 自動算出値との `max` を取って描く。
     - `nasolabial`：ほうれい線
     - `eyeBags`：目の下のたるみ
     - `browFurrow`：眉間の縦じわ
     - `foreheadLines`：額の横じわ

### 3.2 記号パーツの追加（`scripts/people/`）

セル調キャラの認識率に最も効くシルエット（髪・生え際・眼鏡・ひげ）を優先して足す。

| 種別 | 追加・見直し対象 | 内容・主な用途 | 変更先 |
| --- | --- | --- | --- |
| 髪型 | `wildElder`（新設） | 左右・後方に大きく広がるボサボサの髪（アインシュタイン） | `hair.ts`、`hair-cuts.ts`、`hair-sheets.ts` |
| 髪型 | `tightCurls`（新設） | 前髪が短く揃った細かいカール（ザッカーバーグ） | `hair.ts`、`hair-curls.ts` |
| 髪型 | `sweptBack`（新設） | 額を出して後ろへ流す短〜中髪（ジェンスン・フアン、中年期のマスク等） | `hair.ts`、`hair-cuts.ts`、`hair-sheets.ts` |
| 眼鏡 | `rimlessRound`（新設） | 細縁／リムレス風の丸眼鏡。チューブ半径を細くし、セル調輪郭線で潰れない設定にする（ジョブズ等） | `extras.ts`、`extras-face.ts` |
| 眼鏡 | `thinSquare`（新設） | 細縁スクエア眼鏡（ジェンスン・フアン、現代の技術者等） | `extras.ts`、`extras-face.ts` |
| ひげ | `bigMoustache`（既存調整） | 白髪・灰髪にした際の見え方とボリュームを確認・微調整する（アインシュタイン） | `hair-beard.ts` |

あわせて、既存の `hair.bald`（`receding`・`crown`・`horseshoe`）・`hair.recess`・`hair.line`・`hair.grey` と `wear.over: "leatherJacket"` をプリセット作成時に積極活用する。

### 3.3 マルチモーダルLLM と LARM VLM による特徴抽出・反復調整パイプライン

手探りで81本のつまみを調整するのではなく、**オフラインの開発用ツール**として視覚批評ループを組む。最終成果物は `Asked` JSON だけであり、実行時やリポジトリに写真・外部モデル・VLM 依存を残さない。

#### 役割分担

| 批評器 | 呼び出し経路 | 主な役割と強み |
| --- | --- | --- |
| **マルチモーダルLLM（主軸・既定）** | `scripts/judge/broken.ts`・`scripts/write/claude.ts` と同じ `claude` CLI（または同等のマルチモーダルLLM） | 著名人の年代別イメージを知識として持っており、**参照写真なしでも**特徴抽出と初期設計が動く。4面図のズレを81本つまみ・型・パーツ名への具体的な JSON 差分パッチへ落とす推論を担当 |
| **LARM VLM（オプション・補完）** | `scripts/sound/larm.ts` と同じく `LARM_BASE_URL`・`LARM_API_TOKEN`（環境変数のみ。コード・設定に書かない）で呼び出す | ローカルで高速・従量コストなしに回せる強みを活かし、① 手元の参照写真（git 対象外）との視覚差異の列挙、② 名前を伏せたブラインド逆当て検証のバッチ評価、③ マルチモーダルLLM との2系統クロスチェック（`--critic=llm \| larm \| both`）を担当 |

#### 処理フロー（新設：`scripts/people/likeness.ts`・`likeness-critic.ts`・`likeness-sheet.ts`）

1. **特徴カード作成**（`verification-reports/likeness/<id>/card.json`）
   - 人物名・年代（＋任意で手元の参照写真）から、輪郭、目、眉、鼻、口、肌色・系統配合（`origin`）、髪型・生え際・白髪、ひげ、眼鏡、体型、象徴的な服、および **上位3つの識別記号** を構造化する。
2. **初期 `Asked` JSON 合成**
   - 特徴カードと利用可能な全パーツ・つまみカタログから初期 JSON を生成し、`understood()` を通して未知のキーと範囲外の値を除去・正規化する。
3. **4面図レンダリング**
   - 既存の `scripts/people/studio.ts`（消音 Chromium）を使い、正面（0°）・斜め（28°）・横顔（80°）・上半身（服・体型の確認）の4枚組 WebP を `verification-reports/likeness/<id>/round-<n>.webp` に出す。
4. **視覚批評と差分パッチ反復（最大 4〜5 巡）**
   - 批評器に4面図・特徴カード・現在の JSON（＋任意で参照写真）を渡し、JSON スキーマで `gaps`（ズレ上位3点）と `patch`（`Asked` 差分）を出させる。
   - `patch` を適用して `understood()` で検証し、再描画する。各巡の変化を横に並べた `progress.webp` を出力し、利用者が目視確認できるようにする。
5. **ブラインド識別検証**
   - 名前と特徴カードを伏せた状態で、別セッション（マルチモーダルLLM または LARM VLM）に4面図だけを渡し、候補一覧選択および自由回答で本人を当てられるかを計測する。

#### 中長期オプション（段5・ゲート制）：写真ランドマーク → GNM 骨格フィッティング

段4を終えても骨格レベルでの似方が不足する人物が残った場合にのみ着手する（新設予定：`scripts/people/fit.ts`）。

- 手元の参照写真（正面＋斜め、git 対象外）から 2D/3D 顔ランドマーク（MediaPipe 等）を抽出する。
- GNM テンプレート上の対応点との幾何比率（目幅・目間隔・鼻長・鼻幅・口幅・顎長・頬骨幅・輪郭幅プロファイル）を一致させるよう、正則化最小二乗法で最適な `origin` + `face` つまみを解く。
- セル調で特徴が埋もれないよう平均顔からの差分にカリカチュア係数（1.2〜1.4倍）を掛け、上記反復調整ループの初期値として渡す。写真・外部モデルの重みは git に入れない。

### 3.4 人物プリセット管理と台本・制作への反映

- 確定した人物定義は **`scripts/people/portraits/`** に、**ベース特徴**（骨格・`origin`・`kinds`・`face`・`likeness`・不変の `look`）と**年代別バリアント**（`age`・`hair`・`beard`・`wear`）に分けて管理する。
- 同一人物が複数話・複数年代で登場する場合は同一 `seed` とベース骨格を共有する（例：セルゲイ・ブリン 25歳／46歳、ジェンスン・フアン 30歳／60歳、デミス・ハサビス 20歳／44歳、ジョン・スカリー 43歳／71歳）。
- `scripts/people/apply-portraits.ts` でプリセットを解決して `scripts/play/tales/*.json` の `cast[].person` へ展開する。台本 JSON の自己完結性を保つため、`src/play/` や `studio/` にプリセット読込の境界は増やさない。反映後は `studio/scripts/episode-thumbnails.ts` で一覧サムネイルを更新する。
- `scripts/write/people.ts` に、実在人物や特徴ある主役向けの任意項目案内（`likeness`・`kinds`・`hair.recess / bald / grey`・`look.brow / beard` および登録済みプリセット名）を追加する。

## 4. 対象人物と適用計画

### 第1陣（8人・7作品）

| 人物（作品） | 現状の主なズレ（JSON・絵の確認結果） | 狙う骨格・記号（改修・新設パーツの活用） |
| --- | --- | --- |
| **マーク・ザッカーバーグ**（`ten-minute-meeting`, 22歳） | `curly` だが顔が丸いアニメ美少年で輪郭も幼い | `likeness` 高め＋新設 `tightCurls`＋色白（`skin` 低め）・丸みのある鼻・薄い口（`thin`）・淡い眉・`hoodie` |
| **イーロン・マスク**（`fourth-launch`, 37歳） | `short`＋丸顔＋大きい目＋細めの肩幅 | 四角い輪郭（`square`）・高い頬骨・細めの目（`narrow`）・やや後退した広い額（`recess`）・長身がっしり体型（`height`, `shoulderWidth`） |
| **スティーブ・ジョブズ**（`sugar-water`, 28歳） | `northEuropean`・`sidePart`・丸顔で全く別人 | 細い面長＋高いわし鼻（`hooked`）・彫りの深い目（`deep`）。当時の髪・服を基本としつつ、合意次第で `rimlessRound` 眼鏡等の象徴要素の扱いを選定 |
| **ジェンスン・フアン**（`coffee-refills`, 30歳／60歳） | アニメ目に潰れ、60歳版も `sidePart`＋通常シャツ | 東アジア系骨格＋細身の目＋新設 `sweptBack`（60歳は `grey` 高め）。合意次第で 60歳版に `thinSquare` 眼鏡・既存 `leatherJacket` を適用 |
| **アインシュタイン**（`instead-of-a-tip`, 43歳） | 普通の `messy`＋薄い塗り口ひげ＋丸顔アニメ目 | 新設 `wildElder`＋既存立体 `bigMoustache`＋垂れ目・濃い眉・額と目元とほうれい線（`foreheadLines`, `eyeBags`, `nasolabial`）・大きめの鼻 |
| **デミス・ハサビス**（`game-boy-and-proteins`, 20歳／44歳） | `southEuropean` のみ指定で、44歳版が `buzz`・大柄に見え別人 | ギリシャ系×華人の配合（`origin: { white, asian, middleEastern }`）＋細身・やや面長・穏やかな目元・短髪（44歳は薄め／短髪を適切調整） |
| **セルゲイ・ブリン**（`check-for-no-company`, 25歳／`no-more-cafes`, 46歳） | 25歳版が恰幅のよい丸顔・大きい目になっており別人 | スリム体型＋面長＋通った鼻筋＋やや優しい目元。46歳版は同一 `seed` で生え際後退（`recess`）＋短髪＋`stubble` |
| **ラリー・ペイジ**（`check-for-no-company`, 25歳） | 特徴指定なしの `short`＋`northEuropean` モブ | スリム・面長・落ち着いた眉と口元で、ブリンとの並びで即座に区別できる輪郭と髪型 |

### 第2陣（残り7作品と実在の脇役）

- **ニコラ・テスラ**（`tesla-at-sunset`, 25歳）
- **アラン・チューリング**（`pretending-to-be-human`, 38歳）
- **ヘレン・ケラー、アン・サリバン**（`helen-answers`, 39歳／53歳）
- **レオ十四世**（`hung-up-on-the-pope`, 69歳）
- **クリスティーナ・コック**（`space-plumber`, 47歳）
- **レオナルド・ディカプリオ、ニッキー・グレイザー**（`three-baskets-of-pasta`, 51歳／41歳）
- 脇役の実在人物（ジョン・スカリー 43歳／71歳、ピーター・ティール、ジム・ブライヤー、ベクトルシャイム等）

## 5. 段階と合格の線

| 段 | 作る物・作業 | 主な対象ファイル | 合格の線 |
| --- | --- | --- | --- |
| **段0：方針合意と現状記録** | 本設計の合意。対象人物の現状ビフォーシート（4面図）を撮影して比較基準を作る | `spec/people-likeness-2026-12-25.md`、`verification-reports/likeness/` | 7章の合意事項が確定し、第1陣8人のビフォー画像が保存されている |
| **段1：アルゴリズム改修** | `likeness` 軸、頬紅下限の解除、固有しわ4本（`nasolabial`・`eyeBags`・`browFurrow`・`foreheadLines`）の実装 | `scripts/people/{asked,dials,understood,numbers,contour,face-wish,face-rules,eye-drawn,paint,face-lines,chance}.ts`、`test/people-face.test.ts` | `likeness: 0` の既存テスト出力が変化しない。`likeness: 0〜1` としわ両端で `broken(sizes) === []` と連続性が成り立つ。`bun run check`・`bun run test` 通過 |
| **段2：記号パーツ追加** | 髪型3種（`wildElder`・`tightCurls`・`sweptBack`）、眼鏡2種（`rimlessRound`・`thinSquare`）、`bigMoustache` 白髪・灰髪の確認調整 | `scripts/people/{hair,hair-cuts,hair-curls,hair-sheets,hair-beard,extras,extras-face}.ts` | 髪の内側から頭皮が抜ける点が無い（`test/people-face.test.ts`）。`browser/people.spec.ts` と `look.ts` の確認絵で全方向破綻無し |
| **段3：反復調整パイプライン** | 4面図レンダリング、特徴カード＋差分パッチ生成（`--critic=llm \| larm \| both`）、`progress.webp`・ブラインド検証の自動化 | `scripts/people/{likeness,likeness-critic,likeness-sheet}.ts` | 1人あたり 4〜5 巡のループがエラー無く完走し、全パッチが `understood()` を通る。`LARM_*` 未設定時は `llm` 既定で動作する |
| **段4：プリセット作成・台本反映** | 第1陣8人→第2陣のプリセット作成、台本 JSON 展開、サムネイル再撮影、`scripts/write/people.ts` 更新、ブラインド識別検証 | `scripts/people/portraits/`、`scripts/people/apply-portraits.ts`、`scripts/play/tales/*.json`、`scripts/write/people.ts`、`studio/scripts/episode-thumbnails.ts` | `test/tales.test.ts` 全件通過、`scripts/judge.ts broken` で顔崩れ・めり込み増加ゼロ。第1陣8人のブラインド識別検証で **8人中6人以上** が候補一覧から正答され、ビフォー／アフター比較を利用者が承認 |
| **段5：写真ランドマーク GNM フィッティング（必要時のみ）** | 段4で骨格の似方が不足する人物が残った場合だけ着手。ランドマーク幾何比率から `origin` + `face` 初期値を算出 | `scripts/people/fit.ts`（ゲート通過後のみ作成） | 対象人物で反復調整前後の骨格一致度とブラインド識別率が改善し、写真・外部重みが git に残らない |

## 6. 選ばなかった案と理由

- **Blender で実在人物ごとに個別ヘッドを作る**：70本ボーン、表情8種、まばたき、口パク、年代差分、セル調統一感をすべて失い、人物が増えるたびに保守コストが膨らむため採用しない。
- **参照写真のテクスチャを顔に貼る**：リポジトリの「絵やスキャン素材は使わず計算で作る」原則とセル調の統一感に反し、公開リポジトリでの権利リスクも高いため採用しない。
- **LARM VLM 単体に一本化する**：ローカル高速実行は魅力的だが、著名人ごとの細かな特徴知識や81本つまみへの厳密な JSON 差分推論はマルチモーダルLLM の方が安定する。既定をマルチモーダルLLM にし、LARM VLM は参照写真比較・ブラインド逆当て・2系統クロスチェックで活かす。
- **いきなり GNM 100次元の生係数を `Asked` に露出する**：`src/play/script.ts` の JSON 上限や人間の可読性・つまみの連続性と相性が悪く、年代差分も扱いにくいため採用しない（段5のフィッティングを行う場合も `origin` + `face` 81本つまみへ射影して出力する）。

## 7. 着手前に決めてほしいこと（合意事項）

1. **方針改定**：[theater-tales-2026-12-25.md](theater-tales-2026-12-25.md) の「実在の人は、亡くなった人も、本人に似せない」を「セル調の似顔絵（カリカチュア）として本人の特徴が分かる水準まで似せる」に改定してよいか。
2. **若年エピソードでの表現**：1983年の28歳ジョブズや1993年の30歳フアンのような若い時期の話で、① **当時の髪型・服装に忠実にして顔と骨格で似せる**か、② **視聴者がすぐ気づけるよう後年の象徴アイコン（丸眼鏡・革ジャン等）を一部寄せる**か。
3. **参照写真の扱い**：段3〜4はまず **写真なしの知識ベース反復** から始め、似きらない人物だけ手元の一時参照写真（git 対象外）を使う方針でよいか。
4. **LARM VLM の接続仕様（段3着手時）**：LARM 側で利用する VLM モデル名と API エンドポイント形式（OpenAI 互換のチャット形式か等）を段3実装前に確認する。

## 8. 実装・検証の結果（段0〜段4）

- **段0（ベースライン撮影）**：第1陣11姿の改修前4面／2面シート `verification-reports/likeness/before.webp` を保存。
- **段1（アルゴリズム改修）**：`asked.ts`・`chance.ts`・`dials.ts`・`understood.ts`・`dress.ts`・`numbers.ts`・`contour.ts`・`face-wish.ts`・`eye-drawn.ts`・`paint.ts`・`face-lines.ts` を更新し、`likeness` 軸（既定 `0`、後方互換）、頬紅下限の解除、固有しわ4本（`nasolabial`・`eyeBags`・`browFurrow`・`foreheadLines`）を追加。
  - 検証：`test/people.test.ts`・`test/people-face.test.ts`・`test/people-shape.test.ts` → **26 pass / 0 fail（5,126 assertions）**。`likeness: 0.8 / 1.0` とつまみ両端で `broken(sizes) === []`。
- **段2（記号パーツ追加）**：`hair.ts`・`hair-curls.ts`・`hair-sheets.ts`・`hair-cuts.ts`・`extras.ts`・`extras-face.ts` に髪型3種（`wildElder`・`tightCurls`・`sweptBack`）と眼鏡2種（`rimlessRound`・`thinSquare`）を追加。目視確認で `wildElder` の長さ・広がりと `sweptBack` の流れを微調整。
  - 検証：`test/people-face.test.ts`・`test/people-hats.test.ts`・`test/people-costumes.test.ts`・`test/people-wear.test.ts` → **30 pass / 0 fail（23,475 assertions、頭皮の穴あき0）**。
- **段3（反復調整パイプライン）**：`scripts/people/likeness-sheet.ts`・`likeness-critic.ts`・`likeness.ts` を作成。LARM VLM（環境変数 `LARM_BASE_URL`・`LARM_API_TOKEN`・任意の `LARM_VLM_MODEL`）は未設定時に `llm` へフォールバック。ブラインド検証で単体プリセットのランダム服ではなく台本の実際の装備を使うため `--from-tales` を追加した。
- **段4（プリセット作成・台本反映・サムネイル更新）**：
  - `scripts/people/portraits/{index,first-wave,second-wave}.ts` と `scripts/people/apply-portraits.ts` を作成し、実在14作品の `cast[].person` を更新（同一人物の年代差分は同一 `seed` と `base` を共有）。あわせて `scripts/write/people.ts` と [シアターの題材22](theater-tales-2026-12-25.md) の方針記述を更新。
  - 目視確認で直した所：`musk`・`thiel`・`leo` の `square` 輪郭＋強い `jawWide` によるあご脇のくびれ（角）を緩和、`leo` のひげを `circle` から `trimmed` に変更、`jobs` の鼻長・顔長と `hassabis` の顔長を微調整。眼鏡をかけない第1陣プリセットに `wear: { glasses: "none" }` を明示。
  - 台本検証：`test/tales.test.ts` → **37 pass / 0 fail（82 assertions）**。
  - **ブラインド識別検証（第1陣8人、合格線6/8）**：**6 / 8 正答**。
    - 正答：`mark:2006`（conf 0.30）、`jobs:1983`（conf 0.25）、`huang:2023`（自由回答で「ジェンスン・フアン」、conf 0.80）、`einstein:1922`（自由回答で「アルベルト・アインシュタイン」、conf 0.90）、`hassabis:2020`（conf 0.10、`--from-tales`）、`sergey:2019`（自由回答で「セルゲイ・ブリン」、conf 0.40、`--from-tales`）。
    - 誤答：`musk:2008`→`turing`（conf 0.15、`--from-tales`）、`larry:1998`→`mark`（conf 0.30、`--from-tales`）。
    - 所見：評価に用いた `claude` モデルは存命人物の顔立ちからの個人特定を自粛するため、服装・髪型・眼鏡などの記号を中心に判定している。実在14作品のサムネイル更新も完了（`studio/web/assets/episodes/`）。主要サムネイル（`sugar-water`・`instead-of-a-tip`・`coffee-refills`・`game-boy-and-proteins`・`check-for-no-company`・`fourth-launch`・`ten-minute-meeting`・`no-more-cafes`）を目視確認済み。
  - **全体検査・ブラウザー試験**：`bun fmt --check`（1,685ファイル整形済み）、`bun run typecheck`（1,638ファイル、型エラー0件）、`bun run test:browser browser/people.spec.ts`（1 passed, 12.9s）。`bun lint` と `bun run deadcode` は今回触ったファイルにエラー0件（既存の別作業中の未コミット変更 `src/play/`・`scripts/play/acting/`・`test/acting-manners.test.ts`・`test/manners.test.ts`・`src/play/uses.ts` のみ失敗）。
  - 確認用シート（git 対象外）：`verification-reports/likeness/before.webp`、`new-parts.webp`、`after-first.webp`、`after-second.webp`。
- **段5（写真ランドマーク GNM フィッティング）**：`scripts/people/fit.ts`（`measureFace`・`zScoresFromLandmarks`・`fitFace` と `--input` / `--photo` CLI）および `test/people-fit.test.ts` を実装・検証済み。
  - **検証**：`test/people-fit.test.ts` → **3 pass / 0 fail（10 assertions）**。基準系統 `asian` と主要比率の符号を復元（RMSE 0.046）、カリカチュア増幅と 468点 MediaPipe 形式入力で `broken(sizes) === []` を確認。

## 9. 追加改善（案1〜案5）の実装・検証結果

- **案1（瞳・まつ毛・生え際・透過レンズ反射）**：
  - `scripts/people/paint.ts`：`likeness` に応じて虹彩を縦長 `1.28` から正円寄り `1.06` へ、ハイライトを控えめに、成人男性の上まつ毛ラインを細くし、短髪・`recess` 時の生え際 `scalp` をぼかして馴染ませる。
  - `scripts/people/piece.ts`・`actor.ts`・`file.ts`・`extras-art.ts`・`extras-face.ts`・`extras.ts`：`Piece.translucent` を追加し、通常眼鏡5種に薄い青白ティントと斜めハイライト2本を持つ半透明レンズ面を追加（Three.js・GLB `BLEND` 両対応、輪郭線なし）。
  - 検証：`test/people.test.ts`・`test/people-face.test.ts`・`test/people-wear.test.ts` → **26 pass / 0 fail（4,765 assertions）**、`browser/people.spec.ts` → **1 passed（24.8s）**、透過レンズ入り `jobs-lens-test.glb`（1.61 MB）→ **`gltf-validator` エラー0**。
- **案2（横顔シルエット強化＋舞台中景コマ）**：
  - `scripts/people/likeness-sheet.ts` の確認シートを **5面図**（正面0°・斜め28°・横顔80°・上半身14°・舞台中景 `upper` 35°）へ拡張し、全プリセットに横顔つまみ（`noseBridge`・`noseForward`・`noseHump`・`browRidge`・`chinForward`）を追加。
- **案3（LARM VLM 観察 → LLM 変換の2段パイプライン）**：
  - `scripts/people/likeness-critic.ts`・`likeness.ts` に `observeGeometry()` と `--critic=two-stage` / `--observe-only` を追加。個人特定を行わず純粋な幾何差・中景視認性だけを観察してから `Asked` パッチへ変換するため、`claude` の特定自粛に引っかからず顔造形を詰められることを確認（`musk:2008` で1巡完走、`verification-reports/likeness/musk-2008/progress.webp`）。
- **案4（GNM 骨格フィッティング）**：上記 段5 として `scripts/people/fit.ts` を実装済み。
- **案5（`restingMood`・`pose` の個性化）**：
  - `scripts/people/portraits/{first-wave,second-wave}.ts` の各人物に固有の `mood`（演技層で `calm` の基準顔になる）と `pose`（`pockets`・`open`・`front`・`hip`・`behind`・`plain`）を設定し、全14本の台本 JSON へ展開。
  - 確認シート（git 対象外）：`verification-reports/likeness/after-first.webp`・`after-second.webp`・`five-musk.webp`・`five-jobs.webp`・`five-huang-later.webp`・`five-einstein.webp`・`musk-2008/progress.webp`。中景コマで `rimlessRound` / `thinSquare` のレンズ反射・大人化した瞳・横顔・姿勢差を確認済み。
- **型検査・整形・lint**：`bun fmt`（触ったファイルすべて整形済み）、`bun run typecheck`（1,643ファイル、型エラー0件）、`bun lint`（エラー0件）。
- **残事項**：案1〜案5反映後のエピソードサムネイル再撮影（`studio/scripts/episode-thumbnails.ts`）は、別作業中の未コミット変更（`src/play/index.ts` の `BITE` 二重エクスポート）で起動できなかったため未実行。解消後に `bun studio/scripts/episode-thumbnails.ts <14作品>` で反映できる。
