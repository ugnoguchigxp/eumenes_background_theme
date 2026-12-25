---
name: film-sound
description: 手元にある声や効果音をつけるとき、台本の音、口の動き、字幕が区間の頭でずれるときに使う。
---

# 使える音を合わせる

既存の例は `bun run film preview scripts/play/momotaro.json --from 7 --to 8.5 --width 640`。`film/play.ts` は台本の音を準備してから時刻表を作る。音声が欠けたらファイルと台詞の対応を確認する。生成や外部取得は収録の工程に含めない。

自作の Shot は `film/audio.ts` の `sound([{ url: new URL("./voice.wav", import.meta.url), start: 2 }])` を audio に渡す。start は素材の秒、offset は音源内の秒、gain は線形倍率。無音なら audio を省く。全体を48 kHz、ステレオで合成してから切る。境界のサンプルは `scripts/film/clock.ts` の sampleAt で照合する。音声を端末で鳴らさずトラック長、波形、同時刻の字幕を確認する。
