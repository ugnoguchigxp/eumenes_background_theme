---
name: film-effects
description: 反射や魔法、天気、シェーダー、複数回の描画を作品に加え、効果だけを比較するときに使う。
---

# 作品の中に効果を足す

`bun run film sample spells/fire` で既製の効果を見る。独自の効果は `works/autumn-train/reflection.ts` のように素材と描画先を準備し、draw と dispose を持たせる。反射カメラでは面に垂直な方向の位置と向きを反転し、左右の対応を確かめる。反射の描画中に窓自身を映さない。

`bun run film contact works/autumn-train/main.ts --at 5,6.8,7.5,9 --takes off,soft,strong` で候補を比較する。映り込みで主役の目や背景の動きが消えていないかを見る。描画先や非表示にした物を戻し、描画回数と三角形数も比較する。
