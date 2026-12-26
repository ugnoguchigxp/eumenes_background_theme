---
name: film-model
description: 既製の部品で足りず、形や関節を自作する場合や GLB、画像、Worker を作品に持ち込む場合に使う。
---

# 素材を作って読み込む

`docs/algorithms.md` の回転体・掃引と `src/things/chest.ts` の可動部を確認する。作品固有の形は作品の隣に置ける。寸法、原点、正面、蝶番と持ち手を決め、単色の光で裏面と法線を確かめる。GLB の検査は `scripts/look.ts` と `scripts/models/check.ts` にある。Blender を使う場合は AGENTS.md の実行数と入口を守る。

ファイルは隣に置き、`new URL("./scene.glb", import.meta.url)` のように文字列リテラルで参照する。`film/people.ts` がバイナリの例。依存を組み立てる関数は `scripts/film/neighbours.ts`。`validate` で読み込み、`frame` で実際の向き、寸法、表面を確認する。`models/things/` の GLB は meshopt で詰めてあるので、`GLTFLoader` に `setMeshoptDecoder` で `MeshoptDecoder` を渡す（関数から直接作るなら要らない）。出所と配布可否を確認し、未知の添付スクリプトを実行しない。
