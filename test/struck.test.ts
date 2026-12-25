/** Swords: at a side, in a hand from the beginning of a scene, and coming down on what falls apart and lies there open. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { registered } from "../scripts/play/registered";
import {
	check,
	digest,
	sceneAt,
	timetables,
	type Judgement,
} from "../src/play";
import { palmOf, placed } from "./acting.fixture";
import {
	extremes,
	middleOf,
	offGrip,
	pairs,
	PICTURE,
	played,
	things,
} from "./acting-two.fixture";
import { bodies } from "./house.fixture";

type Loose = Record<string, unknown>;
const thing = (id: string, prop: string, values?: Loose) => ({
	id,
	name: id,
	prop,
	...(values && { values }),
});
const start = {
	god: "fall-path",
	girl: "fall-path-beside",
	sheath: "god",
	blade: "god",
	tail: "fall-path",
	hidden: "tail",
};
/** Two before a tail that has a sword in it: one with a sword in hand, and its sheath at their side. */
const work = (at: Loose, beats: Loose[][], are?: Loose, more: Loose[] = []) => {
	const scene = (own: Loose[][], begins: unknown, id: string) => ({
		id,
		title: "",
		stage: "waterfall-basin",
		time: "day",
		begins,
		beats: own.map((events, i) => ({
			id: `${id}b${i}`,
			events: events.map((it, k) => ({ id: `${id}e${i}-${k}`, ...it })),
		})),
	});
	return {
		format: 2,
		title: "",
		seed: 1,
		cast: ["god", "girl"].map((id) => ({ id, name: id, person: {} })),
		props: [
			thing("blade", "blade"),
			thing("other", "blade"),
			thing("sheath", "scabbard", { holds: "nothing" }),
			thing("full", "scabbard"),
			thing("tail", "tail"),
			thing("hidden", "blade", { long: 0.85 }),
		],
		scenes: [
			scene(beats, { at, ...(are && { are }) }, "s1"),
			...more.map((it, i) =>
				scene([[{ do: "wait", long: "usual" }]], it, `s${i + 2}`),
			),
		],
	};
};
const faults = (raw: unknown) =>
	check(raw, registered).faults.map(({ step, kind, names }) => [
		step,
		kind,
		names,
	]);
const swing = { do: "use", who: "god", what: "blade", how: "swing" };
const takes = { do: "pickUp", who: "girl", what: "hidden" };
const wait = { do: "wait", long: "usual" };
const falls = { do: "comeOpen", what: "tail" };
const tablesOf = (raw: unknown) =>
	timetables(check(raw, registered) as Judgement, registered, {
		bodies: { god: bodies.grandfather!, girl: bodies.grandmother! },
	});

test("a scene begins with a sword in a hand, but not with two", () => {
	const own = work(start, [[wait]]);
	expect(faults(own)).toEqual([]);
	const now = sceneAt(tablesOf(own)[0]!, 0);
	expect(now.people.get("god")!.holds).toBe("blade");
	expect(faults(work({ ...start, other: "god" }, [[wait]]))).toEqual([
		[3, "held", ["god", "blade"]],
	]);
	// One at their side already is one too many as well, and nobody has a serpent's tail in their hands.
	expect(faults(work({ ...start, full: "god" }, [[wait]]))).toEqual([
		[3, "worn", ["god", "sheath"]],
	]);
	expect(
		faults(work({ ...start, tail: "god", hidden: "fall-path" }, [[wait]])),
	).toEqual([[2, "cannotWear", ["tail"]]]);
});

test("what is struck falls apart in a later beat, by nobody's hands, and then gives what is in it", () => {
	const at = { ...start, god: "fall-path-beside", girl: "fall-path" };
	expect(
		faults(work(start, [[{ ...swing, on: "tail" }], [falls], [wait]])),
	).toEqual([]);
	expect(faults(work(at, [[falls], [takes]]))).toEqual([]);
	expect(faults(work(at, [[takes]])).map(([, kind]) => kind)).toEqual([
		"shutIn",
	]);
	// Nobody opens it as they open a chest, nor puts out their hands to it.
	const by = (own: string) => [[{ do: own, who: "girl", what: "tail" }]];
	expect(faults(work(at, by("open")))).toEqual([
		[3, "cannot", ["tail", "open"]],
	]);
	expect(faults(work(at, by("comeOpen")))).toEqual([[3, "byItself", ["tail"]]]);
});

test("what has fallen apart lies there so as another scene begins, with what is in it to be seen", () => {
	const open = work(start, [[wait]], { tail: "open" });
	expect(faults(open)).toEqual([]);
	const [table] = tablesOf(open);
	const now = sceneAt(table!, 0);
	expect(now.things.get("tail")!.open).toBe(1);
	expect(now.things.get("hidden")).not.toHaveProperty("shut");
	expect(faults(work(start, [[wait]], { tail: "full" }))).toEqual([
		[3, "state", ["tail", "full"]],
	]);
	// What is open is not opened again.
	expect(
		faults(work(start, [[falls]], { tail: "open" })).map(([, kind]) => kind),
	).toEqual(["openAlready"]);
});

test("a scene begins with a box in somebody's hands, and something in the box, in whatever order that is written", () => {
	const box = { chest: "god" };
	const people = { god: "fall-path", girl: "fall-path-beside" };
	for (const at of [
		{ ...people, ...box, fruit: "chest" },
		{ fruit: "chest", ...box, ...people },
	]) {
		const own = work(at, [[wait]]);
		own.props.push(thing("chest", "chest"), thing("fruit", "apple"));
		expect(faults(own)).toEqual([]);
		const { people: now } = sceneAt(tablesOf(own)[0]!, 0);
		expect(now.get("god")!.holds).toBe("chest");
	}
});

test("a sword at a side and one in a hand go along to the next scene, if nothing else is said", () => {
	const next = { at: { god: "fall-path", girl: "pool-shore" } };
	const [, table] = tablesOf(work(start, [[wait]], undefined, [next]));
	expect(sceneAt(table!, 0).people.get("god")).toMatchObject({
		holds: "blade",
		wears: [{ what: "sheath" }],
	});
});

test("whoever writes is told what is worn at a side, and what comes off by itself", () => {
	const told = digest(registered);
	expect(told).toContain("worn at the side");
	expect(told).toContain("comeOpen");
});

const sides = ["left", "right"] as const;
test.each(Object.entries(extremes))(
	"a sword comes down on what lies on the ground, held in one hand all the while: %s",
	(name, who) => {
		const found: string[] = [];
		for (const on of ["barrel", "bread"] as const) {
			const s = played(
				[who, pairs[0]![1]],
				[{ do: "use", who: "one", what: "blade", how: "swing", on }],
				{ one: "here", two: "there", blade: "one", [on]: "here" },
			);
			const [move] = s.moves.get("one")!.moves;
			if (move?.act !== "use" || !move.lies) throw new Error("no blow");
			const palms = sides.map((side) => palmOf(s.cast.one, side));
			let last: Vector3 | undefined;
			for (let t = move.from; t < move.to; t += PICTURE) {
				const { now, acted } = s.at("one", t);
				const body = placed(s.cast.one, acted);
				const side = now.turned ? 0 : 1;
				const off = offGrip(
					things.blade.grips,
					now.turned,
					sides[side]!,
					middleOf(body.shape(palms[side]!)),
					acted.holds!,
				);
				if (!((off ?? 0) < 0.012))
					found.push(`${on} ${t}: a palm is ${off} off`);
				const wrist = body.joint(`${sides[side]}_hand`);
				const far = last ? wrist.distanceTo(last) : 0;
				if (!(far < 0.2)) found.push(`${on} ${t}: a wrist goes ${far}`);
				last = wrist;
			}
			const { acted, around } = s.at(
				"one",
				move.from + 0.65 * (move.to - move.from),
			);
			const { at } = things.blade.uses!.swing!;
			const edge = new Vector3(...at).applyMatrix4(acted.holds!);
			const lies = around.lying(on, move.lies);
			const top = 2 * things[on].lies;
			const there = edge.clone().applyMatrix4(lies.clone().invert());
			// (A lid of a barrel is a little within its rim.)
			if (Math.abs(there.y + things[on].lies - top) > 0.05)
				found.push(
					`${name} ${on}: it stops ${there.y + things[on].lies - top} over it`,
				);
			if (Math.hypot(there.x, there.z) > 0.08)
				found.push(`${name} ${on}: ${there.toArray()}`);
			// Its point is further down than the hand that has it: nobody kneels for it.
			const hand = new Vector3(
				...(things.blade.grips.right ?? things.blade.grips.left)!.palm,
			).applyMatrix4(acted.holds!);
			if (!(hand.y - edge.y > 0.1)) found.push(`${name} ${on}: level`);
		}
		expect(found).toEqual([]);
	},
);
