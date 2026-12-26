/** Two who walk in one beat never come too near to each other: they go round each other, or whoever is asked later waits. */
import { expect, test } from "bun:test";
import { registered as everything } from "../scripts/play/registered";
import {
	check,
	type Judgement,
	type Registered,
	sceneAt,
	type StagePlan,
	timetables,
} from "../src/play";
import { routeOf } from "../src/play/ways";
import { beat, body, type Loose } from "./play.fixture";

const registered: Registered = {
	stages: everything.stages,
	props: everything.props,
};
/** The marks of a stage at which one can stand, with their places. */
const stoodOn = ({ marks, ways }: StagePlan) =>
	Object.entries(marks).filter(([name]) =>
		ways.some(({ between }) => between.includes(name)),
	);
type Goes = { from: string; to: string; pace?: string };
type Has = { props?: Loose[]; at?: Loose };
const work = (
	stage: string,
	goes: readonly Goes[],
	{ props = [], at }: Has,
) => ({
	format: 2,
	title: "Walks",
	seed: 1,
	cast: goes.map((_, i) => ({ id: `p${i}`, name: `p${i}`, person: {} })),
	props,
	scenes: [
		{
			id: "s1",
			title: "",
			stage,
			time: "day",
			begins: {
				at: {
					...Object.fromEntries(goes.map(({ from }, i) => [`p${i}`, from])),
					...at,
				},
			},
			beats: [
				beat(
					"b1",
					...goes.map(({ to, pace }, i) => ({
						id: `e${i}`,
						do: "walk",
						who: `p${i}`,
						to,
						...(pace && { pace }),
					})),
				),
			],
		},
	],
});
function played(stage: string, goes: readonly Goes[], has: Has = {}) {
	const judged = check(work(stage, goes, has), registered) as Judgement;
	expect(judged.faults).toEqual([]);
	const [table] = timetables(judged, registered, {
		bodies: Object.fromEntries(goes.map((_, i) => [`p${i}`, body])),
	});
	return table!;
}
const kinds = (stage: string, goes: readonly Goes[]) =>
	(check(work(stage, goes, {}), registered).faults as { kind?: string }[]).map(
		({ kind }) => kind,
	);
type Table = ReturnType<typeof played>;
function nearest(table: Table) {
	let least = Infinity;
	for (let t = table.from; t < table.to; t += 0.05) {
		const all = [...sceneAt(table, t).people.values()].map(({ at }) => at);
		for (const [i, a] of all.entries())
			for (const b of all.slice(0, i))
				least = Math.min(least, Math.hypot(a[0] - b[0], a[1] - b[1]));
	}
	return least;
}
const walkOf = (table: Table, who: string) =>
	table.people.get(who)!.moves.find(({ act }) => act === "walk")!;

/** Each of the stages; those that differ in nothing but what is seen round them are one here. */
const stages = Object.entries(registered.stages).filter(
	([, { marks, ways }], i, all) =>
		all.findIndex(
			([, other]) => other.marks === marks && other.ways === ways,
		) === i,
);
const wide = stages.filter(([, it]) => !it.narrow);
test.each(wide.map(([name, plan]) => ({ name, plan })))(
	"$name: whichever two change places, they go round each other, and nobody waits long for it",
	({ name, plan }) => {
		const marks = stoodOn(plan).map(([mark]) => mark);
		const found: string[] = [];
		for (const [i, a] of marks.entries())
			for (const b of marks.slice(i + 1)) {
				const goes = [
					{ from: a, to: b },
					{ from: b, to: a },
				];
				const table = played(name, goes);
				const least = nearest(table);
				const waits = walkOf(table, "p1").from - walkOf(table, "p0").from;
				// (Past a third mark they may have to, and where their ways only cross.)
				const long = routeOf(plan, a, b)!.marks.length > 2 ? 5 : 1;
				if (!(least >= 0.5) || Math.abs(waits) > long)
					found.push(`${a} ${b}: ${least.toFixed(2)}, ${waits}`);
			}
		expect(found).toEqual([]);
	},
);

test.each(stages.map(([name, plan]) => ({ name, plan })))(
	"$name: whichever two walk at once, they never touch",
	({ name, plan }) => {
		const marks = stoodOn(plan).map(([mark]) => mark);
		const least = name === "kitchen" ? 0.34 : 0.49;
		const found: string[] = [];
		for (const a of marks)
			for (const b of marks)
				for (const c of marks)
					for (const d of marks) {
						if (a >= c || a === b || c === d || b === d) continue;
						const goes = [
							{ from: a, to: b },
							{ from: c, to: d },
						];
						if (kinds(name, goes).length) continue;
						const near = nearest(played(name, goes));
						if (!(near >= least))
							found.push(`${a}-${b} ${c}-${d}: ${near.toFixed(2)}`);
					}
		expect(found).toEqual([]);
	},
	60_000,
);

/** Every so many of all the ways in which three who stand somewhere can go somewhere else. */
function* threes(marks: readonly string[], every: number) {
	let n = 0;
	for (const a of marks)
		for (const b of marks)
			for (const c of marks)
				for (const x of marks)
					for (const y of marks)
						for (const z of marks) {
							if (new Set([a, b, c]).size + new Set([x, y, z]).size < 6)
								continue;
							if (a === x || b === y || c === z || n++ % every) continue;
							yield [
								{ from: a, to: x },
								{ from: b, to: y },
								{ from: c, to: z },
							];
						}
}
test.each(stages.map(([name, plan]) => ({ name, plan })))(
	"$name: nor do three who walk at once",
	({ name, plan }) => {
		const marks = stoodOn(plan).map(([mark]) => mark);
		const found: string[] = [];
		let many = 0;
		for (const goes of threes(
			marks,
			marks.length > 6 ? 97 : marks.length > 5 ? 23 : 5,
		)) {
			if (kinds(name, goes).length) continue;
			many++;
			const near = nearest(played(name, goes));
			if (!(near >= 0.34)) found.push(`${JSON.stringify(goes)}: ${near}`);
		}
		expect(many).toBeGreaterThan(20);
		expect(found).toEqual([]);
	},
	60_000,
);

test("whoever is where they are to go stays there: others walk, but not through them", () => {
	const stays = { from: "meeting", to: "meeting" };
	const goes = { from: "tower", to: "square" };
	for (const both of [
		[stays, goes],
		[goes, stays],
	]) {
		const table = played("stone-square", both);
		expect(nearest(table)).toBeGreaterThan(0.6);
	}
	// (Past whoever stays where they are nobody goes.)
	expect(
		kinds("river-bank", [
			{ from: "bank", to: "shallows" },
			{ from: "washing-place", to: "washing-place" },
		]),
	).toEqual(["inTheWay"]);
});

test("in a small room three cannot change places all round, and where there is room they can", () => {
	const round = (marks: readonly string[]) =>
		marks.map((from, i) => ({ from, to: marks[(i + 1) % marks.length]! }));
	expect(kinds("kitchen", round(["dining-end", "sink", "cooker"]))).toEqual([
		"round",
	]);
	const goes = round(["washing-place", "bank", "shallows"]);
	expect(nearest(played("river-bank", goes))).toBeGreaterThan(0.34);
});

test("in a small room two cannot change places in one beat", () => {
	const narrow = Object.entries(registered.stages).filter(
		([, { narrow }]) => narrow,
	);
	expect(narrow.map(([name]) => name).toSorted()).toEqual([
		"cockpit",
		"kitchen",
		"old-house",
		"room",
		"station-hall",
	]);
	for (const [name, plan] of narrow) {
		const [a, b] = stoodOn(plan).map(([mark]) => mark) as [string, string];
		const goes = [
			{ from: a, to: b },
			{ from: b, to: a },
		];
		expect(kinds(name, goes)).toEqual(["towards"]);
	}
});

test("whoever carries something heavy walks slower", () => {
	const goes = [{ from: "bank", to: "shallows" }];
	const long = (prop?: string) => {
		const props = prop ? [{ id: "it", name: "it", prop }] : [];
		const has = prop ? { props, at: { it: "p0" } } : {};
		const { from, to } = walkOf(played("river-bank", goes, has), "p0");
		return to - from;
	};
	const free = long();
	expect(long("mug")).toBe(free);
	expect(long("baby") / free).toBeWithin(1.08, 1.18);
	expect(long("giant-peach") / free).toBeWithin(1.25, 1.43);
	expect(long("barrel")).toBe(long("giant-peach"));
});
