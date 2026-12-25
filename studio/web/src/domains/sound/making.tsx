/** Which lines have no voice yet, and having them said. */
import { Mic } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useEditor } from "../editor/context";

export function Making() {
	const { voices } = useEditor();
	const { speaks, missing, making, told } = useSyncExternalStore(
		voices.subscribe,
		voices.now,
	);
	return (
		<div className="making">
			{making ? (
				<span role="status">声を作っています（残り{missing}）</span>
			) : (
				missing > 0 &&
				(speaks ? (
					<button
						type="button"
						className="small"
						onClick={() => void voices.make()}
					>
						<Mic className="icon" aria-hidden="true" />
						声を作る（{missing}）
					</button>
				) : (
					<span className="hint">
						声の無い台詞が{missing}
						つあります。声を作る設定は、ここにはありません。
					</span>
				))
			)}
			{told !== undefined && !making && missing > 0 && (
				<span role="alert">{told}</span>
			)}
		</div>
	);
}
