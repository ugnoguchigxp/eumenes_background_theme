/** From a request to a work that can be played: its edits are written, checked and, if need be, put right once. */
import { z } from "zod";
import {
	check,
	edited,
	editForm,
	orderForm,
	type Edit,
	type Fault,
	type Order,
	type Registered,
	type Work,
} from "../../src/play";
import { said } from "../../src/play/wrong";
import { rules } from "./rules";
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
export type Try = Answer & { faults: Fault[] };
export type Round = {
	/** One, or two if the first had faults. */
	tries: Try[];
	/** There if the last try had none that the work did not have before. */
	written?: Written;
};

const answer = z.strictObject({
	edits: z.array(editForm).max(200),
	says: z.string().max(200),
	without: z.array(z.string().max(200)).max(8),
});
const watchedAnswer = answer.extend({ order: orderForm.optional() });
/** (The command line tool knows no later draft than this.) */
const [schema, watchedSchema] = [answer, watchedAnswer].map((form) =>
	z.toJSONSchema(form, { reused: "ref", target: "draft-7" }),
) as [object, object];

/**
 * Letters of a work that are shown at once. Of a longer one only those scenes are shown whole that have to do with what
 * is selected, and the ones beside them; without any, all are.
 */
const LONG = 16_000;
function shown(work: Work, selected: readonly string[]) {
	// (What it was made with is nothing that a writer could use.)
	const { scenes, madeWith: _, ...rest } = work;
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
		const form = watched ? watchedSchema : schema;
		const given = await ask({ system, user, schema: form }, signal);
		const { faults, written } = judged(given.text, work, registered, watched);
		tries.push({ ...given, faults });
		return { tries, ...(written && { written }) };
	};
	const first = await attempt(asked);
	if (first.written) return first;
	const { text: before, faults } = tries[0]!;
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
	const { edits: wanted, ...rest } = read.data;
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
	{ stages }: Registered,
	watched: Watched | undefined,
): Fault[] {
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
