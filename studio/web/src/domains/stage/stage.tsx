/** The picture, with the marks on it that a card can be sent to. */
import { useEffect, useRef } from "react";
import { nameOf, partsOf } from "@shared/play";
import { useEditing, useEditor, usePlaying } from "../editor/context";

export function Stage() {
	const { session, host } = useEditor();
	const { judged, selected } = useEditing();
	const place = useRef<HTMLDivElement>(null);
	const state = usePlaying((now) => now.state);
	const marks = usePlaying((now) => now.marks);
	useEffect(() => host.mount(place.current!), [host]);

	const part =
		selected === undefined
			? undefined
			: [...partsOf(judged.work)].find(({ it }) => it.id === selected);
	/** What of the selected card names a mark. */
	const key =
		part?.kind === "event" && part.it.do === "walk"
			? "to"
			: part?.kind === "event" && part.it.do === "look"
				? "at"
				: undefined;
	const chosen = key && part ? Object(part.it)[key] : undefined;
	return (
		<div className="room">
			<div className="picture-place" ref={place} data-state={state}>
				{state === "ready" &&
					key &&
					marks.map(({ mark, x, y }) => (
						<button
							key={mark}
							type="button"
							className="mark"
							style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
							aria-pressed={chosen === mark}
							onClick={() =>
								session.edit([
									{ op: "change", id: selected!, set: { [key]: mark } },
								])
							}
						>
							{nameOf(mark)}
						</button>
					))}
				{state !== "ready" && (
					<div className="instead" role="status">
						{state === "making" && "舞台を用意しています…"}
						{state === "empty" &&
							"まだ見せられる場面がありません。左で場面を、右でカードを足してください。"}
						{(state === "lost" || state === "failed") && (
							<>
								<p>
									{state === "lost"
										? "絵を描く装置が使えなくなりました。"
										: "舞台を描けませんでした。"}
									作品は保存されています。
								</p>
								<button type="button" onClick={() => location.reload()}>
									開き直す
								</button>
							</>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
