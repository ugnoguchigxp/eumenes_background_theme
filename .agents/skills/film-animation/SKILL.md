---
name: film-animation
description: 人物・生き物・小道具に新しい動きを実装するとき、複数の動きやクリップを合成するとき、動作の継ぎ目や途中からの描画を直すときに使う。
---

# 動きを実装して確かめる

`bun run film contact examples/film/orrery/main.ts --at 0,1.2,2.1,3,4.8 --last` で機構を見る。
`examples/film/orrery/motion.ts` は全開後に支柱を伸ばし、回転後に収納してから閉じる。
`film/animation.ts` の keyframes、rotations、loop、simulation を使える。
通過点で速度を保つなら `trajectory([[0, 0, 0], [1, 2, 1], [3, 3, 0]])` を使う。
各組は秒、値、1秒あたりの速度。接線が急ならキーの間で行き過ぎないか確かめる。
四元数は短い経路を通る。何周も回す場合は経過時間から累積角を作る。
履歴がある処理は simulation の状態に速度や乱数の状態を含め、固定刻みで進める。

まずカメラを固定し、何がどの点を中心に動くかを決める。
既存の関節と基準姿勢を調べる。箱のふたなら `src/things/chest.ts` の `lid` と
`src/props/made-drawn.ts` の `opens.set` を使える。物の中心を回すと蝶番がずれる。

区間の開始・極点・終了を秒で決め、時刻から値を返す関数を作品に書く。
`src/algorithms/vector.ts` の `smooth(a, b, t)` は両端で静止し、区間外で値を保つ。
親から順に位置と回転を設定する。既に動いた量を毎コマ足すと途中からの描画が変わる。

- 骨を重ねて動かすなら `scripts/people/motion.ts` と `scripts/play/acting/act.ts` を読む。
  `blendPose(base, [{ turns, weight: 0.5, mode: "add" }])` では turns に指定した骨だけに局所回転の差を重ねる。
  `replace` は元の姿勢から指定した回転へ移す。角度の合成順は `test/film-animation.test.ts` に例がある。
  どの骨を置き換え、どの回転を基準姿勢からの差として重ねるかを決める。
- GLB の動きを使うなら `src/parts/birds/load.ts` の時刻指定を確認する。
  `const player = clipAt(root, clip)` を準備し、毎回 `player.set(time)` を呼ぶ。
  繰り返しは `player.set(loop(time, clip.duration))`。最後に `player.dispose()` で元の姿勢に戻す。
  素材ごとに対象の骨、原点、長さ、ループの有無を照合する。
- 手や足の位置を固定するなら `scripts/play/acting/arms.ts` と `scripts/play/acting/steps.ts` で
  目標点と接地する時間を調べる。

開始、接触、離れる瞬間、停止の前後を撮る。代表コマを先に直接描き、通しで描いた同じコマと比べる。
動きが飛ぶときは、親の座標、補間、複数の書き込み、前のコマの状態を順に調べる。
ループは末尾から冒頭へつないで、位置と速さを確認する。
