/** What is asked of an event, each thing with what may be chosen for it. */
import { useEffect, useRef } from "react";
import {
	faces,
	moods,
	paces,
	pauses,
	startles,
	type Event,
	type NameOf,
} from "@shared/play";
import { Choose } from "../../components/ui/choose";
import type { ThereIs } from "./choices";
import { useEditor } from "./context";

type Asked = {
	label: string;
	of: (there: ThereIs) => readonly string[];
	/** What it is called in an event, if not as here. */
	key?: string;
	/** What it is when nothing is said of it, if that is no choice like the others. */
	none?: string;
};
const asked: Record<string, Asked> = {
	who: { label: "だれが", of: ({ people }) => people },
	to: { label: "どこへ", of: ({ marks, things }) => [...marks, ...things] },
	at: {
		label: "見る相手",
		of: ({ things, people, marks }) => [...things, ...people, ...marks],
	},
	what: { label: "何を", of: ({ things }) => things },
	whom: { label: "だれに", of: ({ people }) => people, key: "to" },
	box: { label: "何を", of: ({ boxes }) => boxes, key: "what" },
	itself: { label: "何が", of: ({ boxes }) => boxes, key: "what" },
	about: {
		label: "手を伸ばす人",
		of: ({ people }) => people,
		key: "who",
		none: "いない",
	},
	mood: { label: "表情", of: () => moods },
	how: { label: "どう驚く", of: () => Object.keys(startles) },
	along: { label: "どの流れに", of: ({ streams }) => streams },
	shot: { label: "見る場所", of: ({ shots }) => shots },
	pace: { label: "速さ", of: () => Object.keys(paces) },
	long: { label: "長さ", of: () => Object.keys(pauses) },
};
const fields: Record<Event["do"], readonly string[]> = {
	narrate: [],
	say: ["who"],
	walk: ["who", "to", "pace"],
	look: ["who", "at"],
	pickUp: ["who", "what"],
	putDown: ["who", "what"],
	give: ["who", "what", "whom"],
	open: ["who", "box"],
	comeOpen: ["itself", "about"],
	feel: ["who", "mood"],
	startle: ["who", "how"],
	drift: ["what", "along", "pace"],
	shot: ["shot"],
	wait: ["long"],
};
const words: Record<string, Readonly<Record<string, string>>> = {
	pace: paces,
	long: pauses,
	mood: faces,
	how: startles,
};

export function Fields({
	event,
	there,
	nameOf,
}: {
	event: Event;
	there: ThereIs;
	nameOf: NameOf;
}) {
	const { session } = useEditor();
	const said: Record<string, unknown> = event;
	return (
		<div className="fields">
			{fields[event.do].map((name) => {
				const { label, of, key = name, none } = asked[name]!;
				return (
					<Choose
						key={key}
						label={label}
						value={String(said[key] ?? (none ? "" : "usual"))}
						options={[
							...(none ? [{ value: "", label: none }] : []),
							...of(there).map((value) => ({
								value,
								label: words[key]?.[value] ?? nameOf(value),
							})),
						]}
						onChoose={(value) =>
							session.edit([
								{
									op: "change",
									id: event.id,
									// (Nothing is said of what is usual.)
									set: {
										[key]:
											value === "" || (key === "pace" && value === "usual")
												? null
												: value,
									},
								},
							])
						}
					/>
				);
			})}
			{"text" in event && <Words id={event.id} text={event.text} />}
		</div>
	);
}

function Words({ id, text }: { id: string; text: string }) {
	const { session } = useEditor();
	const place = useRef<HTMLTextAreaElement>(null);
	const empty = useRef(!text);
	// Where nothing is written yet, that is what is done next.
	useEffect(() => {
		if (empty.current) place.current?.focus();
	}, []);
	return (
		<div className="field">
			<label htmlFor={`words-${id}`}>文</label>
			<textarea
				ref={place}
				id={`words-${id}`}
				rows={3}
				maxLength={120}
				value={text}
				onChange={(event) => session.type(id, { text: event.target.value })}
				onBlur={session.settle}
			/>
		</div>
	);
}
