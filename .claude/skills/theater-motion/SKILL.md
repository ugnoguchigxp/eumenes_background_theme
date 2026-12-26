---
name: theater-motion
description: シアターの人に新しい動き（身ぶり、物の構え方・使い方、倒れ方・起き方、歩き方、表情）を足すとき、今ある動きが跳ぶ、手や体がめり込む、足が滑るのを直すときに使う。場所は scripts/play/acting と src/play。
---

# シアターの人の動きを足す

動きは、時刻と場面だけで決まる計算。前のコマを覚えず、乱数も使わない。どの秒からでも同じ絵になる。
今ある作品の見え方と秒は変えない。新しい言葉を書いた作品だけが、新しい動きになる（版は上げない）。

## 1. どの種類かを決める

一番軽い種類で足りないかを、上から順に見る。似た動きがもう無いかも先に見る（`docs/play.md` の表、`scripts/people/motion.ts`）。

| 種類 | 触る所 | 手本 |
| --- | --- | --- |
| 身ぶり（立つ・座るまま、手・頭・背中だけ） | `src/play/gestures.ts` に1項目 → `scripts/play/acting/gestures.ts` の `TIMES` と `gestured` の `case`（要れば `LEANS`・`BENDS`・`DOWN`・`AWAY`・`nods`） → `scripts/play/japanese.ts` → `docs/play.md` の表 | 片手 `thumbs-up`（`fists.ts`）、頭に触れる `cheek`・座るだけ `brood`（`at-head.ts`）、体に触れて場所を移る `search`（`outbursts.ts`）、足も動く `one-foot`（`balancing.ts`・`footwork.ts`） |
| 物の使い方 | `script.ts` の `uses` → `deeds.ts` の `ON` → `uses.ts`（秒） → `acting/using.ts` の `using`・`usedAt` → `act.ts` の `mannerIn` → `japanese.ts` の `doings`・`usedSo` → `studio/web/src/domains/editor/choices.ts` の `doneTo` → 物の `uses` | `guard`（`arming.ts`） |
| 懐・ポケット | `src/play/pocketing.ts`（秒、しまえる大きさ） → `standing.ts` の `keeps` → `acting/pocketing.ts` | `take-out`、`put-away` |
| 当たる動き（拳・足・剣） | `src/play/blows.ts` の `BLOWS`（当たる秒）と `striking.ts`（時刻表） → `acting/fighting.ts`・`blades.ts`。受ける側は `MEETS` 秒前に始まる | `punch`、`slash` と `parry` |
| 座ったまま続く動き | `src/play/driving.ts`（秒だけの計算） → `seats.ts` → `acting/driving.ts` | `drive` |
| 表情 | `script.ts` の `mood` → `manners.ts` → `acting/faces.ts`・`feeling.ts`・`gaits.ts` → `japanese.ts` | `smirk` |
| 歩き方 | `ways.ts` の `walking`・`paced` → `script.ts` の `pace` → `acting/gaits.ts` の `gaitOf`。足の着く時刻は `steps.ts`、姿は `going.ts` の `posture` | `run`、`crouch` |
| 立ったまま崩れる（ぐらつく、よろける） | `script.ts` → `falling.ts`（秒と歩幅） → `doable.ts` → `acting/rocking.ts` → `src/player/fallen.ts`（頭の場所） | `totter`、`stagger` |
| 全身（倒れる、起きる、床の上） | `script.ts` → `falling.ts`（秒と場所） → `doable.ts`（できる条件） → `acting/tumbling.ts` のキー → `src/player/fallen.ts`（頭の場所） | `prone`、`slip` |

型検査が忘れた所を教えるのは一部だけ。最後に、手本の名前で `grep` して、同じ所が全部埋まったかを見る。
台本の書き方を変えたら、LLM への説明 `scripts/write/rules.ts` と `docs/play.md` も直す。

身ぶりは、`src/play/gestures.ts` に値を書けば、検査・LLM への説明・制作画面に自動で載る。

- `hands` は空いていることが要る手の数。`long` は秒。`held` は、声が続く間そのまま保つ物だけ。`needs` は相手が無いと意味を成さない物。`seated: true` は座った人だけ、`false` は立った人だけ、書かなければ両方。`walks` は、歩きながらでもできる物だけ（片手か頭だけの物。`point` は、歩く向きと指す向きが合わないので入れない）。
- どちらの手でするかは `handFor` が決める。何もしないと5人に1人は左手。決まった手でする物は、そこに1行足す。
- 座った人には、`gestured` に `lap`（ひざの手）が渡る。`onTheWay(lap[side], touch, how, much)` の結果を `arm` に渡し、`laid(…, 1)` で置く（`onHead` と同じ形）。

## 2. 座標と道具

+x が本人の左、+y が上、+z が前。単位は m、角度は度。`g = sideOf(side)` は左が +1、右が −1。
`about(X, +)` はうつむく、`about(Z, +)` は頭を本人の右へ倒す。

| したいこと | 使う物 |
| --- | --- |
| 手のひらを場所に置く | `put(bones, built, side, { at, into, along, aside, curl })`。`at` は肩から、腕の長さを1として（外, 上, 前）。`laid(…, much)` で混ぜる |
| 頭や顔に手を当てる | `at-head.ts` の `onHead`（外へ出していないので、頭の身ぶりはこのファイルに書く）。中で `arm` を使う：`aside` はひじの向き、`low` を下げるとひじが上がる |
| 体や服の表面に手を置く | `palmAt` と `onTrunk(built.trunk, 高さ, 角度, 離れ)` |
| 0→1→0 の進み | `span(秒, 始め, 終わり, 0.35)`。もうなめらかなので、`eased` を重ねない |
| かがむ、しゃがむ | `crouched(bones, built, { knees, back }, much, 0)` |
| 全身の姿 | `lain()`：地面に対する角度（背、もも、すね）で書く。`key()` と `along()` でつなぐ |

## 3. 作る順

1. `scripts/play/acting/look.ts` に表を1つ足す（身ぶりは全身の `shown([...])`、指先と顔は `near([...])`、座った人は `sat([...])`。倒れるのは `tumbles(...)`、歩くのは `paced(...)`）。
2. 動きを書いて、絵を見る。`bun scripts/play/acting/look.ts <表の名前>`（約10秒。`verification-reports/play/acting-<名前>.webp`）。**影絵で何をしているか読めるまで、数は測らない。**
3. 数で測る（下の表）。`ACTING=1` を付けて試験を走らせると、最大値が出る。だれの何秒かまでは出ないので、落ちたら `bun -e` の短い計算で、人・秒・骨を出してから直す。
4. 台本の側（できる条件、秒、直し方の文）と試験、説明書を書く。

| 試験 | 線 |
| --- | --- |
| `test/acting-gestures.test.ts`（身ぶりは足すだけで自動で入る） | 手 0.03 m/コマ、頭 0.02、足 0、服へのめり込み 1 cm（行き帰り 3 cm）。殴る・蹴る・足を動かす物だけは、同じ試験の `FASTER` に別の線を書く |
| `test/acting-falling.test.ts` | 地面へ 2 cm まで、見られる頭の場所のずれ 0.3 m まで、起きた姿と立ち姿の差 5 cm まで |
| `test/acting-turned.test.ts`（身ぶりは自動で入る） | 横の人を見ながらしても、手が跳ばず、ひじが肩の上へ出ず、袖がねじれない |
| `test/acting-running.test.ts`・`acting-feet.test.ts` | 着いている足が滑らない |
| `test/acting-sitting.test.ts` | 座った人の身ぶり。遅いので `-t` で絞る |

コマは 1/60 秒。体格で崩れ方が違うので、低い人・高い人・太い人・着物の人で必ず測る。1つの角度は全員には合わない。

## 4. つまずく所

- **手が速すぎる。** 手を頭まで上げる目安は1.1秒、座った人は1.15秒。まだ速ければ `TIMES` を延ばす。
- **手が1コマで跳ぶ。** 骨の回転どうしを混ぜると、途中で回り方が入れ替わる。手のひらの場所を混ぜて、毎回 IK を解く（座った人は `onTheWay()`）。
- **ひじが腕のまわりを回る。** 口や頬の前に手が来るときは、`aside` を 105〜150 にして、ひじを前下へ出す。ひじを横に張る形（敬礼など）は 95 前後と低い `low`。
- **頭に当てた手がずれる。** 頭の向きは最後に決まる。`LEANS` に載せると、先に頭が決まる。手の場所は `bones.carried("head", …)` で取る。
- **横を向くと腕がつぶれる。** 頭に当てる手は、頭と一緒に回る。正面の絵だけでは出ない。手の行き先が反対の肩の前へ行く物は、`gestures.ts` の `TURNS` で頭の回る角度を抑える。腕を肩より上へ上げる物は、`shoulder` も一緒に上げる。
- **指が目を隠す。** 指先は手のひらから8 cm 先。口元の手は、口より3〜4 cm 下、2〜3 cm 前に置く。
- **継ぎ目で跳ぶ。** 始めと終わりの姿を手で書かない。その時刻の姿 `self({ … })` から取る。
- **キーの間で床に入る。** 先に、キーの姿そのものを測る。多くはそこでもう入っている。ひざが床に着いている間は、足首の場所を指定しない（ひざが沈む）。床の手は親指が下へ出るので `handDown()` を使う。
- **動きがぬるい。** つなぐと角が丸まる。途中のキーは、見せたいより1〜2割大げさに書く。
- **裾から脚が出る。** 裾は混ぜず、脚から計算し直す（`covered`）。
- **カメラと視線が外れる。** 頭が20 cm 以上動くなら `src/player/fallen.ts` に、骨から測った数を写す。式を想像で書かない。
- **胴の輪（`trunk.ts`）を直して1人を救う。** 輪は全員の腕の組み方に効き、今ある作品の姿が変わる。その動きの側で直す。
- **倒れた人の首が、見ていた相手へ曲がる。** 床の姿は `looks` を外した姿から作る。
- **試験は通るのに壊れている。** 値を `console.log` で出すだけの試験は、何も止めない。必ず `expect` で判定する。
- **紙を「よっこらしょ」と拾う。** 重さの無い物（片手で持つ物と、`tilt` のある紙）は `lifting.ts` の `light` で、片手で取る。背の低い人は届かないことがあるので、`test/acting-handing.test.ts` の一番低い人で測る。
- **持って来た物を、床から拾わせている。** 題材の側の間違い。`"are": { 物: "kept" }` で懐に入れ、`take-out` で出させる。
- **両腕を広げると、隣の人に刺さる。** 隣の立ち位置は0.7 m ほどしか離れていない。腕を曲げて前へ出す。
- **座った人の手が、膝へ1コマで跳ぶ。** 身ぶりは `lap`（何もしていない手の場所）から始まる。ハンドルのように膝以外に手を置くなら、その場所を `lap` に入れる（`driving.ts` の `lay`）。
- **膝が天板を突き抜ける。** 足を動かす座り姿は、目の前に台がある立ち位置（`high`）で選ばせない（`src/play/manners.ts`）。
- **触っていない動きの試験が落ちる。** 体つき（`scripts/people`）が別の仕事で変わったことがある。`git status` と `git log` を見てから疑う。

## 5. できる条件

身ぶりは、上の `hands`・`seated` を書けば自動で止まる。ほかは、手に物があるか、座っているか、場所があるか（立ち位置の `open`・`tight`）を `doable.ts` で止める。止めた理由の文は `src/play/wrong.ts` と `japanese.ts` の両方に要る。黙って形を崩すより、止めて直し方を言う。

終わりに `bun run check`。絵は git に入れない。
