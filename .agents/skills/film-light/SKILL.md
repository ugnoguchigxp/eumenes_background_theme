---
name: film-light
description: 光源の向き、陰影、材質、色、落ち影や接地感を調整して候補を比べるときに使う。
---

# 光と材質を分けて調べる

`examples/film/cup/main.ts` のように半球光と主光を分ける。カメラを固定し、光の向き、強さ、材質の粗さを一度に1つだけ変える。`bun run film contact examples/film/cup/main.ts --at 0,1.5 --last` で持ち手の影、底の接地、液面の見え方を確認する。

影が切れたら平行光の shadow.camera の範囲と投影行列、浮いたら受け面と normalBias を調べる。出力変換を二度かけない。色空間や影の設定を借りたら元に戻し、影用の描画先も解放する。
