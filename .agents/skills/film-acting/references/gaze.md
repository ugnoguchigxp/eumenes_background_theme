# 視線を調べる

`film/cast.ts` の targets は舞台上の座標。カメラに親がある場合はワールド座標を求めて舞台座標へ戻す。`scripts/play/acting/act.ts` の gazeOf が人物の座標へ変換する。`scripts/play/acting/gaze.ts` の Gaze に直接渡す場合にだけその変換を自分で行う。

目、頭、胸が反応する順と限界、作業中の work による上書きを見る。瞳はシェーダーでも動く。眼の関節の投影位置だけでレンズとの角度を決めず、目の寄りも撮る。
