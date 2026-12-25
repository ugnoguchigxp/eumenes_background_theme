/** What whoever watches says to the show: it does as it is told, or the rest of the work is written anew while it waits. */
import { useState } from "react";
import { heard } from "@shared/play";
import { Asking } from "../editor/ask";
import { useEditing, useEditor, usePlaying } from "../editor/context";

const CANNOT = "今の場面では、それはできません。";

export function Call() {
	const { session, host } = useEditor();
	const { doing } = useEditing();
	const ready = usePlaying(({ state }) => state === "ready");
	const [words, setWords] = useState("");
	const [answer, setAnswer] = useState<string>();
	/** It was said here, and not where the whole work is asked for. */
	const [waits, wait] = useState(false);

	const send = async () => {
		const said = words.trim();
		setAnswer(undefined);
		const order = heard(said);
		if (order) {
			setWords("");
			if (!host.obey(order)) setAnswer(CANNOT);
			return;
		}
		wait(true);
		// (How far it has been seen is settled now, whatever is done to the clock while the answer is awaited.)
		const done = await session.ask(said, { watched: host.hold() });
		host.release();
		wait(false);
		if (!done) return;
		setWords("");
		if (done.order && !host.obey(done.order)) setAnswer(CANNOT);
	};
	return (
		<form
			className="call"
			onSubmit={(event) => {
				event.preventDefault();
				void send();
			}}
		>
			<div className="field">
				<label htmlFor="call">観ながら言う</label>
				<input
					id="call"
					maxLength={1000}
					autoComplete="off"
					value={words}
					disabled={!ready || waits}
					placeholder="例：もう一度。上から見せて。おじいさんにお礼を言わせて。"
					onChange={(event) => setWords(event.target.value)}
				/>
				<button
					type="submit"
					className="small"
					disabled={
						!ready || !words.trim() || doing === "going" || doing === "asking"
					}
				>
					言う
				</button>
			</div>
			{waits && doing === "asking" ? (
				<Asking />
			) : (
				<p className="hint" role="status">
					{answer ?? "もう観た所はそのままで、この先だけが変わります。"}
				</p>
			)}
		</form>
	);
}
