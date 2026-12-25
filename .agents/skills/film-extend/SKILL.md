---
name: film-extend
description: 新技法を作品内で試す、複数作品から使う関数に移す、描画や書き出しの基盤を直すときに使う。
---

# 作品の中で試してから共有する

`works/autumn-train/reflection.ts` のように初回は作品に隣接して実装する。二つの使い方で同じ入力・出力を確認したら、ブラウザー側は `film/`、Bun の読み書きは `scripts/film/` に分ける。`src/` の配布範囲を保つ。変更対象と設計の合意条件は AGENTS.md を確認する。

`test/film-animation.test.ts` と同様に端点と再現性を調べ、`bun run test:browser browser/film.spec.ts` で途中のコマ、音と再出力を検査する。新しい入口は tsconfig.json と knip.json から検査できるようにする。動く最小例と該当する手引きも更新する。
