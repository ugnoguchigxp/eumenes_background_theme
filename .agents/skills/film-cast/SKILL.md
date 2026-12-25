---
name: film-cast
description: 人物の顔、体格、髪、衣装を決め、カットをまたいで同じ配役を保つときに使う。
---

# 同じ人を撮る

`scripts/people/examples.ts` と `scripts/people/asked.ts` から近い指定を選ぶ。`works/autumn-train/main.ts` と同様に `const player = await cast()` で作り手を共有し、`player({ seed: 3209, age: 18 })` など役ごとに固定した指定を渡す。役の並び順を種にしない。

`actor.object` をシーンに追加し、描くたびに `pose` で姿勢を設定する。終了時に `actor.dispose()` を呼ぶ。正面、横顔、振り向きの途中を同じ光で比べて、髪、襟、肩の交差を調べる。着席と視線は film-acting、既存の台本は film-play を参照する。
