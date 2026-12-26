/** How a scene is to begin, by names alone: who and what is where, as it is written or as the scene before has left it; and what is wrong with that. */
import type { Fault } from "./check";
import { isPit } from "./digging";
import type { Known } from "./doable";
import { fitsPocket } from "./pocketing";
import { opening, own, restingPlaces, type StagePlan } from "./registered";
import type { SceneScript } from "./script";
import { goingOn, insideOf, nothing, type Standing } from "./standing";
import { said, type Said } from "./wrong";

export function openingOf(
	{ id, stage: name, time, begins }: SceneScript,
	stage: StagePlan,
	last: { stage: string; end?: Standing } | undefined,
	known: Known,
	faults: Fault[],
): Standing | undefined {
	const { marks, fixtures = {} } = stage;
	const { cast, things, lost, can, alike, seenInto, backs } = known;
	const fault = (step: 2 | 3, wrong: Said) =>
		void faults.push({ step, of: id, ...wrong });
	if (begins === "as-left") {
		if (!last) return fault(3, said("nothingBefore", []));
		if (last.stage !== name) return fault(3, said("elsewhere", []));
		return last.end && goingOn(last.end);
	}
	// In the order of the work, whatever order they are written in.
	const placed = [...cast, ...things].flatMap((it) => {
		const where = own(begins.at, it);
		return where === undefined ? [] : [[it, where] as const];
	});
	/** Where somebody may stand, and where a thing may lie. */
	const places = restingPlaces(stage);
	const lies = (who: string, where: string) =>
		(things.includes(who) ? places : Object.keys(marks)).includes(where);
	const at = new Map(placed.filter(([who, where]) => lies(who, where)));
	const now: Standing = { ...nothing(), at };
	for (const [name, { on }] of Object.entries(fixtures))
		if (on?.includes(time)) now.much.set(name, 1);
	// Whoever comes from the scene before with something in their hands still has it, and what is in that.
	const { end } = last ?? {};
	const comes = (what: string, who: string) =>
		at.has(who) && own(begins.at, what) === undefined;
	const bring = (what: string, who: string) => {
		at.set(what, at.get(who)!);
		if (end!.turned.has(what)) now.turned.add(what);
		const much = end!.much.get(what);
		if (much !== undefined) now.much.set(what, much);
	};
	for (const [who, what] of end?.holds ?? []) {
		if (!comes(what, who)) continue;
		now.holds.set(who, what);
		bring(what, who);
		for (const inner of end!.within.keys()) {
			if (insideOf(inner, end!) !== what) continue;
			if (own(begins.at, inner) !== undefined) continue;
			now.within.set(inner, what);
			bring(inner, who);
		}
	}
	for (const [what, who] of end?.wears ?? []) {
		if (!comes(what, who)) continue;
		now.wears.set(what, who);
		bring(what, who);
	}
	for (const [what, who] of end?.keeps ?? []) {
		if (!comes(what, who)) continue;
		now.keeps.set(what, who);
		bring(what, who);
	}

	const named = faults.length;
	const all = [...cast, ...things];
	for (const who of Object.keys(begins.at))
		if (!all.includes(who))
			fault(2, said("missing", ["person or thing", who], all));
	const taken = new Set(now.within.values());
	// (What somebody has comes first: something may be in that.)
	const has = ([, where]: [string, string]) => +cast.includes(where);
	const begun = Object.entries(begins.at).sort((a, b) => has(b) - has(a));
	for (const [who, where] of begun) {
		if (lies(who, where)) continue;
		const may = things.filter(
			(it) =>
				at.has(it) &&
				!lost.has(it) &&
				opening(can(it)) &&
				it !== who &&
				!taken.has(it),
		);
		const rest = things.includes(who) ? places : Object.keys(marks);
		if (things.includes(who) && cast.includes(where)) {
			if (lost.has(who)) continue;
			const { wears } = known.plan(who, stage);
			const worn = [...now.wears].find(
				([it, by]) => by === where && known.plan(it, stage).wears === wears,
			);
			const carried = !wears && can(who).includes("pickUp");
			const kept = own(begins.are ?? {}, who) === "kept";
			const held = carried && !kept ? now.holds.get(where) : undefined;
			if (!wears && !carried)
				fault(2, said("cannotWear", [who], [...rest, ...may]));
			else if (!at.has(where)) fault(2, said("away", [where]));
			else if (held !== undefined) fault(3, said("held", [where, held]));
			else if (kept) {
				const { uses = [] } = known.plan(who, stage);
				if (!uses.includes("take-out") || !fitsPocket(known.room(who)?.size))
					fault(3, said("noPocket", [who]));
				now.keeps.set(who, where);
				at.set(who, at.get(where)!);
			} else if (carried) {
				now.holds.set(where, who);
				at.set(who, at.get(where)!);
			} else if (worn) fault(3, said("worn", [where, worn[0]]));
			else {
				now.wears.set(who, where);
				at.set(who, at.get(where)!);
			}
		} else if (!things.includes(where))
			fault(2, said("missing", ["mark", where], [...rest, ...may]));
		// (Nor is anything in it that could be opened itself: one would stand open in the other.)
		else if (!things.includes(who) || (!lost.has(who) && opening(can(who))))
			fault(2, said("cannotHold", [where, who], rest));
		else if (!may.includes(where))
			fault(2, said("cannotHold", [where, who], may));
		else {
			taken.add(where);
			now.within.set(who, where);
			at.set(who, at.get(where)!);
			if (now.turned.has(where)) now.turned.add(who);
		}
	}
	for (const [what, state] of Object.entries(begins.are ?? {})) {
		const all = [
			...things.filter((it) => at.has(it) && !lost.has(it)),
			...Object.keys(fixtures),
		];
		if (!all.includes(what)) {
			if (!lost.has(what)) fault(2, said("missing", ["thing", what], all));
			continue;
		}
		if (state === "kept" && now.keeps.has(what)) continue;
		const opens = !own(fixtures, what) && opening(can(what));
		if (opens && state === "open") {
			now.opened.add(what);
			continue;
		}
		const { states = opens ? ["open"] : [] } = known.plan(what, stage);
		const much = (states as readonly string[]).indexOf(state);
		if (much < 0) fault(3, said("state", [what, state], states));
		else now.much.set(what, much);
	}
	if (faults.length > named) return undefined;
	const here = (all: readonly string[]) =>
		new Set(all.filter((it) => at.has(it)));
	return {
		...now,
		people: here(cast),
		alike: here(alike),
		seenInto: here(seenInto),
		backs: here(backs),
		bears: new Map(
			things.flatMap((it) => {
				const top = at.has(it) && known.bears(it);
				return top ? [[it, top] as const] : [];
			}),
		),
		carries: new Map(
			things.flatMap((it) => {
				const goes =
					at.has(it) && !lost.has(it) && known.plan(it, stage).carries;
				return goes ? [[it, goes] as const] : [];
			}),
		),
		rugs: new Map(
			things.flatMap((it) => {
				const [wide, high, deep] = known.room(it)?.size ?? [1, 0, 1];
				return at.has(it) && !wide && !deep ? [[it, high] as const] : [];
			}),
		),
		pits: here(
			things.filter((it) => !lost.has(it) && isPit(known.plan(it, stage))),
		),
		legged: here(
			things.filter(
				(it) => !lost.has(it) && (known.bears(it) || known.sits(it, stage)),
			),
		),
	};
}
