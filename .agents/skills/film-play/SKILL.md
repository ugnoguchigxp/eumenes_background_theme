---
name: film-play
description: 既存の台本 JSON を撮り直す、芝居の状態だけを取り出す、既存作の一部を新作に使うときに使う。
---

# 既存の台本を再利用する

`bun run film frame scripts/play/momotaro-river.json --at 7.5` で既存の絵をそのまま撮る。`docs/play.md` と `film/play.ts` で検査、時刻表、描画の順を確認する。既存の台詞に音が必要なら音付きの `scripts/play/momotaro.json` も調べる。

芝居だけ必要なら `await script(raw, track)` の戻り値で `at(time)` を呼ぶ。全体を描くなら `await play(raw, track)` で Film を得る。途中から使う場合も最初からの状態を引き継ぐ。編集リストに JSON と開始コマを書く方法は film-edit を参照する。Studio の保存データや音の鍵は作品に混ぜない。
