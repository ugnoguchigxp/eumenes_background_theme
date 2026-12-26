/**
 * From a request to a work that can be played: its edits are written, checked and, if need be, put right once. What can
 * be played, but is silent for long, goes back once as well.
 */
import { z } from "zod";
import {
	check,
	edited,
	editForm,
	orderForm,
	silences,
	timetables,
	type Body,
	type Edit,
	type Fault,
	type Order,
	type Registered,
	type Work,
} from "../../src/play";
import { withOwn } from "../../src/play/own-stages";
import { said } from "../../src/play/wrong";
import { rules } from "./rules";
import { silent, unheard } from "./silent";
import { watching, type Watched } from "./watched";

export type Prompt = { system: string; user: string; schema: object };
/** What came back, and what it took, as far as whoever answers can tell. */
export type Answer = {
	text: string;
	seconds?: number;
	tokensIn?: number;
	tokensOut?: number;
	/** How often the model was called for it. */
	turns?: number;
};
/** Whoever writes: anything that makes an answer of a prompt. It gives up when `signal` says so. */
export type Ask = (prompt: Prompt, signal?: AbortSignal) => Promise<Answer>;

export type Request = {
	text: string;
	/** What there is already; it need not be such that it can be played. */
	work: Work;
	/** The ids of what the request speaks of. */
	selected?: readonly string[];
	/** There if it is being watched: what of it has been played stays as it is, and it may be told what to do. */
	watched?: Watched | undefined;
};
export type Written = {
	edits: Edit[];
	/** The work with the edits done. */
	work: Work;
	/** What the edits do, and what was asked for and could not be had, in the writer's words. */
	says: string;
	without: string[];
	/** What the show is to do, once the edits are done. */
	order?: Order | undefined;
};
/** Where nobody is heard for too long: the beats that go on then, and seconds. */
type Quiet = { beats: string[]; seconds: number };
export type Try = Answer & {
	faults: Fault[];
	/** There if it can be played. */
	quiet?: Quiet[];
};
export type Round = {
	/** One, or two if the first had faults or was silent for long. */
	tries: Try[];
	/** There if a try had none that the work did not have before: the last of these, or whichever is silent for less. */
	written?: Written;
};

const answer = z.strictObject({
	edits: z.array(editForm).max(200),
	says: z.string().max(200),
	without: z.array(z.string().max(200)).max(8),
});
const watchedAnswer = answer.extend({ order: orderForm.optional() });
/** Only a request to the writer needs a JSON schema. The command line tool knows no later draft than this. */
function schemaFor(form: z.ZodType) {
	let schema: object | undefined;
	return () =>
		(schema ??= silent(
			z.toJSONSchema(form, { reused: "ref", target: "draft-7" }),
		));
}
const schema = schemaFor(answer);
const watchedSchema = schemaFor(watchedAnswer);

/**
 * Letters of a work that are shown at once. Of a longer one only those scenes are shown whole that have to do with what
 * is selected, and the ones beside them; without any, all are.
 */
const LONG = 16_000;
function shown(work: Work, selected: readonly string[]) {
	// (What it was made with is nothing that a writer could use.)
	const { scenes, madeWith: _, ...rest } = unheard(work);
	const all = JSON.stringify({ ...rest, scenes });
	if (all.length <= LONG) return all;
	const near = new Set(
		scenes.flatMap((scene, i) => {
			// (Its own id, one of its parts, or whoever is in it.)
			const text = JSON.stringify(scene);
			return selected.some((id) => text.includes(`"${id}"`))
				? [i - 1, i, i + 1]
				: [];
		}),
	);
	if (!near.size) return all;
	return JSON.stringify({
		...rest,
		scenes: scenes.map(({ beats, ...scene }, i) =>
			near.has(i) ? { ...scene, beats } : { ...scene, beats: "not shown" },
		),
	});
}

export async function round(
	{ text, work, selected = [], watched }: Request,
	registered: Registered,
	ask: Ask,
	signal?: AbortSignal,
): Promise<Round> {
	const system = rules(registered, watched !== undefined);
	// (What is played now is to be shown, however long the work is.)
	const near = [
		...selected,
		...(watched?.played ? [watched.played.scene] : []),
	];
	const asked = [
		`The work:\n${shown(work, near)}`,
		...(watched ? [watching(work, watched, registered)] : []),
		...(selected.length ? [`Selected: ${selected.join(", ")}`] : []),
		`The request:\n${JSON.stringify(text)}`,
	].join("\n\n");
	const tries: Try[] = [];
	const attempt = async (user: string): Promise<Round> => {
		const form = watched ? watchedSchema() : schema();
		const given = await ask({ system, user, schema: form }, signal);
		const { faults, written } = judged(given.text, work, registered, watched);
		const quiet = written && quietIn(written.work, work, registered);
		tries.push({ ...given, faults, ...(quiet && { quiet }) });
		return { tries, ...(written && { written }) };
	};
	const first = await attempt(asked);
	const { text: before, faults, quiet = [] } = tries[0]!;
	if (first.written) {
		// (Whoever watches waits for it: they are not made to wait twice.)
		if (!quiet.length || watched) return first;
		const once = attempt(
			`${asked}\n\nYou answered:\n${before}\n\nThat can be played. But nobody is heard for long, though somebody watches:\n${quiet
				.map(
					({ beats, seconds }) =>
						`- ${seconds.toFixed(0)} seconds, in ${beats.map(namedBy(first.written!.work)).join(", ")}`,
				)
				.join(
					"\n",
				)}\n\nNone of your edits has been done. Answer again with all of them, the same but for these silences: have something told or said there, another voice in the same beat, or a wait where the silence is meant.`,
		);
		// (Whatever comes of that, there is a work that can be played.)
		const second = await once.catch((error: unknown) => {
			if (signal?.aborted) throw error;
			return first;
		});
		const lasting = ([, two]: Try[]) =>
			two?.quiet?.reduce((sum, { seconds }) => sum + seconds, 0) ?? Infinity;
		const had = quiet.reduce((sum, { seconds }) => sum + seconds, 0);
		return second.written &&
			keeps(second.written, first.written) &&
			lasting(tries) < had
			? second
			: first;
	}
	return attempt(
		`${asked}\n\nYou answered:\n${before}\n\nWith that the work cannot be played. What is wrong, with the names that would do under "may", and under "fix" edits that would help:\n${faults
			.map(({ step, of, why, may, fix }) =>
				JSON.stringify({ step, of, why, may, fix }),
			)
			.join(
				"\n",
			)}\n\nNone of your edits has been done. Answer again with all of them, put right. Change what is wrong and what hangs on it, and keep the rest.`,
	);
}

/** What fills a silence, or is as well left out for it: of all else there is as much in the second answer. */
const FILLS = new Set(["wait", "look", "shot", "feel"]);
/** Whether an answer does all that another did: the same changes to what was there, and no less put in. */
function keeps(second: Written, first: Written): boolean {
	const changes = ({ edits }: Written) =>
		edits.flatMap((it) => {
			if (it.op === "change")
				return Object.keys(it.set).map((key) => `${it.id} ${key}`);
			return it.op === "move" || it.op === "remove"
				? [`${it.op} ${it.id}`]
				: [];
		});
	const parts = ({ work }: Written) => {
		const { cast, props, scenes } = work;
		const events = scenes.flatMap(({ beats }) =>
			beats.flatMap(({ events }) => events),
		);
		const many = new Map([
			["cast", cast.length],
			["props", props.length],
			["scenes", scenes.length],
		]);
		for (const { do: kind } of events)
			if (!FILLS.has(kind)) many.set(kind, (many.get(kind) ?? 0) + 1);
		return many;
	};
	const changed = new Set(changes(second));
	const there = parts(second);
	return (
		changes(first).every((it) => changed.has(it)) &&
		[...parts(first)].every(([kind, many]) => (there.get(kind) ?? 0) >= many)
	);
}

/** Somebody of sixty or so: how long it takes this one or that one makes little difference to a silence. */
const usual: Body = {
	speed: 1,
	quickening: 1,
	turning: 1.5,
	lifting: 4.6,
	grasp: 0.45,
	handing: 4,
	reach: 0.55,
	front: 0.16,
};
/** Where nobody is heard for long in a work, and that was not so before. */
function quietIn(work: Work, before: Work, registered: Registered): Quiet[] {
	const all = (one: Work) => {
		const judged = check(one, registered);
		if (!judged.work) return [];
		const bodies = Object.fromEntries(one.cast.map(({ id }) => [id, usual]));
		const tables = timetables(judged, registered, { bodies });
		return silences(tables, one).map(({ from, to, beats }) => ({
			beats,
			seconds: to - from,
		}));
	};
	const had = new Set(all(before).map(({ beats }) => beats.join()));
	return all(work).filter(({ beats }) => !had.has(beats.join()));
}
/** A beat by its id and what is done in it: whoever has written it need not have given it one. */
const namedBy = (work: Work) => (id: string) => {
	const beat = work.scenes
		.flatMap(({ beats }) => beats)
		.find((it) => it.id === id)!;
	const done = beat.events.map((it) =>
		JSON.stringify({ ...it, id: undefined }),
	);
	return `the beat ${id} (${done.join(", ")})`;
};
/** Of a scene that is new the rule makes up what is left open. */
const byRule = (one: Edit): Edit =>
	one.op === "addScene"
		? { ...one, scene: { seen: "by-rule", ...one.scene } }
		: one;

function judged(
	text: string,
	work: Work,
	registered: Registered,
	watched: Watched | undefined,
): { faults: Fault[]; written?: Written } {
	const formless = (why: string) => ({
		faults: [{ step: 1 as const, ...said("form", ["the answer", why]) }],
	});
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return formless("it is not JSON");
	}
	const form: z.ZodType<z.infer<typeof watchedAnswer>> = watched
		? watchedAnswer
		: answer;
	const read = form.safeParse(raw);
	if (!read.success)
		return {
			faults: read.error.issues.map(({ path, message }) => ({
				step: 1,
				...said("form", [path.join(".") || "the answer", message]),
			})),
		};
	const { edits, ...rest } = read.data;
	const wanted = edits.map(byRule);
	const { order } = rest;
	if (!wanted.length) {
		const faults = order ? disobeyed(order, work, registered, watched) : [];
		if (faults.length) return { faults };
		return { faults, written: { edits: wanted, work, ...rest } };
	}
	const done = edited(work, wanted, registered, watched?.played);
	if (!done.work) return { faults: done.faults };
	const had = new Set(faultsOf(work, registered).map(keyOf));
	const faults = [
		...faultsOf(done.work, registered).filter(
			(fault) => !had.has(keyOf(fault)),
		),
		...(order ? disobeyed(order, done.work, registered, watched) : []),
	];
	return faults.length
		? { faults }
		: { faults, written: { edits: wanted, work: done.work, ...rest } };
}
/** What an order names that is not there. */
function disobeyed(
	order: Order,
	work: Work,
	registered: Registered,
	watched: Watched | undefined,
): Fault[] {
	const { stages } = withOwn(work, registered);
	if (order.do === "again" && order.of !== undefined) {
		const may = work.scenes.flatMap(({ id, beats }) => [
			id,
			...beats.flatMap(({ id, events }) => [id, ...events.map(({ id }) => id)]),
		]);
		if (!may.includes(order.of))
			return [
				{ step: 2, ...said("missing", ["part of the work", order.of], may) },
			];
	}
	if (order.do === "view" && order.shot !== undefined) {
		const scene =
			work.scenes.find(({ id }) => id === watched?.played?.scene) ??
			work.scenes[0];
		const may = Object.keys(stages[scene?.stage ?? ""]?.shots ?? {});
		if (!may.includes(order.shot))
			return [{ step: 2, ...said("missing", ["shot", order.shot], may) }];
	}
	return [];
}
/** (That it was made with another version is no fault of whoever writes.) */
const faultsOf = (work: Work, registered: Registered) =>
	check(work, registered).faults.filter(({ kind }) => kind !== "version");
/** A fault is the same one as before if it is of the same kind, about the same part. */
const keyOf = ({ step, of }: Fault) => `${step} ${of}`;
