/** Has the work written on by an LLM: what is asked for comes back as edits, and is undone in one step. */
import { useEffect, useState } from "react";
import { deeds, namesIn, partsOf } from "@shared/play";
import { useEditing, useEditor } from "./context";

const examples = [
	"このセリフをもっと驚いた感じに。",
	"桃が流れてくるところをもっとゆっくりに。",
	"おじいさんを出して、最後に一言言わせて。",
];

export function Ask() {
	const { session } = useEditor();
	const { judged, doing, selected } = useEditing();
	const [request, setRequest] = useState("");
	const nameOf = namesIn(judged.work);
	const part =
		selected === undefined
			? undefined
			: [...partsOf(judged.work)].find(({ it }) => it.id === selected);
	const about =
		part?.kind === "event"
			? `「${deeds[part.it.do]}」のカード`
			: part?.kind === "scene"
				? `場面「${part.it.title}」`
				: part && nameOf(part.it.id);
	const asking = doing === "asking";
	const send = async () => {
		const about = { ...(selected && { selected: [selected] }) };
		if (await session.ask(request.trim(), about)) setRequest("");
	};
	return (
		<form
			className="ask"
			onSubmit={(event) => {
				event.preventDefault();
				void send();
			}}
		>
			<div className="field">
				<label htmlFor="request">どう直しますか</label>
				<textarea
					id="request"
					rows={5}
					maxLength={1000}
					value={request}
					disabled={asking}
					placeholder="例：おばあさんを少しゆっくり歩かせて。"
					onChange={(event) => setRequest(event.target.value)}
				/>
			</div>
			<p className="hint">
				{about
					? `「この」「これ」は、選んでいる${about}のことになります。`
					: "カードや人を選んでから頼むと、「この」で指せます。"}
			</p>
			{asking ? (
				<Asking />
			) : (
				<div className="tools">
					<button
						type="submit"
						className="primary"
						disabled={!request.trim() || doing === "going"}
					>
						頼む
					</button>
				</div>
			)}
			{!asking && (
				<ul className="examples" aria-label="頼み方の例">
					{examples.map((text) => (
						<li key={text}>
							<button type="button" onClick={() => setRequest(text)}>
								{text}
							</button>
						</li>
					))}
				</ul>
			)}
		</form>
	);
}

/** That it is being written on, for how long, and the way out. */
export function Asking() {
	const { session } = useEditor();
	const [seconds, setSeconds] = useState(0);
	useEffect(() => {
		const timer = setInterval(() => setSeconds((it) => it + 1), 1000);
		return () => clearInterval(timer);
	}, []);
	return (
		<div className="tools">
			<span role="timer">書いています… {seconds}秒</span>
			<button type="button" onClick={session.giveUp}>
				やめる
			</button>
		</div>
	);
}
