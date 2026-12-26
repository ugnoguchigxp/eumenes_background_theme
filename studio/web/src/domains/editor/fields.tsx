/** What is asked of an event, each thing with what may be chosen for it. */
import { useEffect, useRef } from "react";
import {
	cameras,
	doings,
	faces,
	filmings,
	gestures,
	lightings,
	lights,
	moods,
	paces,
	pairings,
	pauses,
	registered,
	spellOf,
	startles,
	type Event,
	type NameOf,
	type Use,
} from "@shared/play";
import { Choose } from "../../components/ui/choose";
import { castElse, doneTo, usedElse, type ThereIs } from "./choices";
import { useEditing, useEditor } from "./context";
import { Values } from "./values";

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
	to: {
		label: "どこへ",
		of: ({ marks, places, built, things }) => [
			...marks,
			...places,
			...built,
			...things,
		],
	},
	at: {
		label: "見る相手",
		of: ({ things, people, built, places, marks }) => [
			...things,
			...people,
			...built,
			...places,
			...marks,
		],
	},
	what: { label: "何を", of: ({ things }) => things },
	where: {
		label: "どこに",
		of: ({ places }) => places,
		key: "at",
		none: "目の前",
	},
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
	seat: { label: "何に座る", of: ({ seats }) => seats, key: "on" },
	does: { label: "どの身ぶり", of: () => Object.keys(gestures), key: "how" },
	towards: {
		label: "だれに・何に",
		of: ({ people, things, built, marks }) => [
			...people,
			...things,
			...built,
			...marks,
		],
		key: "to",
		none: "なし",
	},
	beside: {
		label: "だれと並んで",
		of: ({ people }) => people,
		none: "ひとりで",
	},
	partner: { label: "だれと", of: ({ people }) => people, key: "with" },
	pairing: { label: "何をする", of: () => Object.keys(pairings), key: "how" },
	along: { label: "どの流れに", of: ({ streams }) => streams },
	pace: { label: "速さ", of: () => Object.keys(paces) },
	drifts: {
		label: "速さ",
		of: () => ["slow", "usual", "fast"],
		key: "pace",
	},
	long: { label: "長さ", of: () => Object.keys(pauses) },
};
const fields: Record<Event["do"], readonly string[]> = {
	narrate: [],
	say: ["who"],
	walk: ["who", "to", "pace", "beside"],
	look: ["who", "at"],
	pickUp: ["who", "what"],
	putDown: ["who", "what", "where"],
	give: ["who", "what", "whom"],
	open: ["who", "box"],
	comeOpen: ["itself", "about"],
	// (With what, how, and to whom or to what: <Using>.)
	use: ["who"],
	feel: ["who", "mood"],
	startle: ["who", "how"],
	sit: ["who", "seat"],
	stand: ["who"],
	gesture: ["who", "does", "towards"],
	together: ["who", "partner", "pairing"],
	// (All of it is asked for in <Casting>.)
	cast: [],
	drift: ["what", "along", "drifts"],
	// (Asked for in <Filming> and in <Lighting>.)
	shot: [],
	light: [],
	wait: ["long"],
};
const words: Record<string, Readonly<Record<string, string>>> = {
	pace: paces,
	long: pauses,
	mood: faces,
	how: { ...startles, ...gestures, ...pairings },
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
				// (A choice that has only one side is none.)
				if (none && said[key] === undefined && !of(there).length) return null;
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
			{event.do === "use" && (
				<Using event={event} there={there} nameOf={nameOf} />
			)}
			{event.do === "cast" && (
				<Casting event={event} there={there} nameOf={nameOf} />
			)}
			{event.do === "shot" && (
				<Filming event={event} there={there} nameOf={nameOf} />
			)}
			{event.do === "light" && (
				<Lighting event={event} there={there} nameOf={nameOf} />
			)}
			{"text" in event && <Words id={event.id} text={event.text} />}
		</div>
	);
}

/** What is asked of a use that is done to a person. */
const toWhom: Partial<Record<Use, string>> = {
	show: "だれに見せる",
	"put-on": "だれに着ける",
};
/** What is done with which thing, and to whom or to what: one of these says what the others can be. */
function Using({
	event,
	there,
	nameOf,
}: {
	event: Extract<Event, { do: "use" }>;
	there: ThereIs;
	nameOf: NameOf;
}) {
	const { session } = useEditor();
	const { judged } = useEditing();
	const { of, none } = doneTo(event, there);
	const other = (set: Parameters<typeof usedElse>[2]) =>
		session.edit([usedElse(judged.work, event, set, there)]);
	return (
		<>
			<Choose
				label="何を"
				value={event.what}
				options={Object.keys(there.uses).map((value) => ({
					value,
					label: nameOf(value),
				}))}
				onChoose={(what) => other({ what })}
			/>
			<Choose
				label="どう使う"
				value={event.how}
				options={(there.uses[event.what] ?? []).map((value) => ({
					value,
					label: doings[value],
				}))}
				onChoose={(how) => other({ how: how as Use })}
			/>
			{of.length > 0 && (
				<Choose
					label={toWhom[event.how] ?? "何に"}
					value={event.on ?? ""}
					options={[
						...(none ? [{ value: "", label: none }] : []),
						...of.map((value) => ({ value, label: nameOf(value) })),
					]}
					onChoose={(on) =>
						session.edit([
							{ op: "change", id: event.id, set: { on: on || null } },
						])
					}
				/>
			)}
		</>
	);
}

/** Who casts which spell at whom or what, and what it is like. */
function Casting({
	event,
	there,
	nameOf,
}: {
	event: Extract<Event, { do: "cast" }>;
	there: ThereIs;
	nameOf: NameOf;
}) {
	const { session } = useEditor();
	const { judged } = useEditing();
	const { id, who, how, on, into } = event;
	const { people, things, built, marks } = there;
	const spells = registered.spells ?? {};
	const spell = Object.hasOwn(spells, how) ? spells[how] : undefined;
	/** What is in the scene already nobody can become. */
	const others = (judged.work?.props ?? [])
		.map(({ id }) => id)
		.filter((it) => !things.includes(it) || it === into);
	const at = [...people, ...things, ...built, ...marks];
	return (
		<>
			<Choose
				label="だれが"
				value={who ?? ""}
				options={[
					...people.map((value) => ({ value, label: nameOf(value) })),
					{ value: "", label: "ひとりでに降る" },
				]}
				onChoose={(who) =>
					session.edit([castElse(judged.work, event, who || undefined, there)])
				}
			/>
			<Choose
				label="どの魔法"
				value={how}
				options={Object.keys(spells).map((value) => ({
					value,
					label: spellOf(value),
				}))}
				onChoose={(how) =>
					// (Each has values of its own, and hardly any makes a thing of somebody.)
					session.edit([
						{ op: "change", id, set: { how, values: null, into: null } },
					])
				}
			/>
			<Choose
				label="何に向けて"
				value={on ?? ""}
				options={[
					...(who === undefined
						? []
						: [{ value: "", label: "向けない（手の上）" }]),
					...at
						.filter((it) => it !== who)
						.map((value) => ({ value, label: nameOf(value) })),
				]}
				onChoose={(on) =>
					session.edit([{ op: "change", id, set: { on: on || null } }])
				}
			/>
			{(spell?.changes !== undefined || into !== undefined) && (
				<Choose
					label="何に変える"
					value={into ?? ""}
					options={[
						{ value: "", label: "変えない" },
						...others.map((value) => ({ value, label: nameOf(value) })),
					]}
					onChoose={(into) =>
						session.edit([{ op: "change", id, set: { into: into || null } }])
					}
				/>
			)}
			<Values
				of={spell?.values}
				values={event.values}
				onAsk={(values) =>
					session.edit([{ op: "change", id, set: { values: values ?? null } }])
				}
			/>
		</>
	);
}

/** From where it is seen, or how it is taken and of whom: one of these says whether the others are asked for. */
function Filming({
	event: { id, shot, how, on },
	there: { people, shots },
	nameOf,
}: {
	event: Extract<Event, { do: "shot" }>;
	there: ThereIs;
	nameOf: NameOf;
}) {
	const { session } = useEditor();
	const change = (set: Record<string, string | null>) =>
		session.edit([{ op: "change", id, set }]);
	const named = (all: readonly string[]) =>
		all.map((value) => ({ value, label: nameOf(value) }));
	// (All that a shot has in it can be come nearer to, but only of somebody is it taken in another way.)
	const ofAll = how === "push-in" && shot !== undefined;
	return (
		<>
			<Choose
				label="撮り方"
				value={how ?? ""}
				options={[
					{ value: "", label: "動かさない" },
					...cameras
						.filter((it) => it === "push-in" || people.length)
						.map((value) => ({ value, label: filmings[value] })),
				]}
				onChoose={(next) =>
					change(
						next === ""
							? { how: null, on: null, shot: shot ?? shots[0]! }
							: {
									how: next,
									...(on === undefined &&
										!(next === "push-in" && shot !== undefined) && {
											on: people[0]!,
										}),
								},
					)
				}
			/>
			{how !== undefined && (
				<Choose
					label="だれを"
					value={on ?? ""}
					options={[
						...(ofAll ? [{ value: "", label: "全体" }] : []),
						...named(people),
					]}
					onChoose={(next) => change({ on: next || null })}
				/>
			)}
			<Choose
				label={how === undefined ? "見る場所" : "どちら側から"}
				value={shot ?? ""}
				options={[
					...(how !== undefined && on !== undefined
						? [{ value: "", label: "おまかせ" }]
						: []),
					...named(shots),
				]}
				onChoose={(next) => change({ shot: next || null })}
			/>
		</>
	);
}

function Lighting({
	event,
	there,
	nameOf,
}: {
	event: Extract<Event, { do: "light" }>;
	there: ThereIs;
	nameOf: NameOf;
}) {
	const { session } = useEditor();
	const { id, how, on } = event;
	const takesTarget = how !== "off" && how !== "auto";
	const targets = [
		...there.people,
		...there.things,
		...there.built,
		...there.marks,
	];
	return (
		<>
			<Choose
				label="演出"
				value={how}
				options={lights.map((value) => ({
					value,
					label: lightings[value],
				}))}
				onChoose={(next) =>
					session.edit([
						{
							op: "change",
							id,
							set:
								next === "off" || next === "auto"
									? { how: next, on: null }
									: { how: next },
						},
					])
				}
			/>
			{takesTarget && (
				<Choose
					label="照らす相手"
					value={on ?? ""}
					options={[
						{ value: "", label: "全体" },
						...targets.map((value) => ({
							value,
							label: nameOf(value),
						})),
					]}
					onChoose={(next) =>
						session.edit([{ op: "change", id, set: { on: next || null } }])
					}
				/>
			)}
		</>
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
