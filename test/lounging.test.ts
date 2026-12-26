/** How people sit of themselves: when they change it, when they leave it, and what they never do. */
import { expect, test } from "bun:test";
import { type Given, played, wrong } from "./acted.fixture";
import type { Loose } from "./play.fixture";

const wait = { do: "wait", long: "long" };
const waits = (count: number) => Array.from({ length: count }, () => [wait]);
const sits = (who: string, on: string) => ({ do: "sit", who, on });
/** A place where one sits as on a chair, and one where it is on the floor. */
const bench: Given = {
	stage: "station-platform",
	at: { ann: "bench", ben: "bench-beside" },
};
const boards: Given = {
	stage: "temple-veranda",
	at: { ann: "middle", ben: "middle-beside" },
};
const both = [sits("ann", "bench-seat"), sits("ben", "bench-seat-beside")];
const getsUp = [[{ do: "stand", who: "ann" }], ...waits(2)];
const act = (own: Loose[][], given = bench) => {
	const it = played(own, { ...given, made: true });
	return {
		...it,
		rests: (who: string) => it.table.people.get(who)!.manners?.rests ?? [],
	};
};

test("whoever sits for long sits in more ways than one, and no two change it at once", () => {
	const { rests } = act([both, ...waits(24)]);
	const [ann, ben] = ["ann", "ben"].map(rests) as [
		ReturnType<typeof rests>,
		ReturnType<typeof rests>,
	];
	for (const all of [ann, ben])
		expect(new Set(all.map(({ how }) => how)).size).toBeGreaterThan(1);
	// (With nothing before them there is room for that too.)
	expect([...ann, ...ben].map(({ how }) => how)).toContain("crossed");
	const starts = [...ann, ...ben]
		.map(({ from }) => from)
		.toSorted((a, b) => a - b);
	for (const [i, from] of starts.entries())
		if (i) expect(from).toBeGreaterThan(starts[i - 1]!);
});

test("before they do anything they sit upright again, and stay so while they do", () => {
	const { rests, table, person } = act([
		both,
		...waits(12),
		[{ do: "gesture", who: "ann", how: "wave", to: "ben" }],
		...waits(12),
		...getsUp,
	]);
	const all = rests("ann");
	expect(all.some(({ how }) => how !== "upright")).toBe(true);
	const { moves } = table.people.get("ann")!;
	for (const { from, to } of moves) {
		// (None begins in the midst of it.)
		for (const it of all)
			if (it.how !== "upright")
				expect(it.from < from || it.from >= to).toBe(true);
		expect(all.findLast((it) => it.from <= from)?.how ?? "upright").toBe(
			"upright",
		);
	}
	const end = person("ann", table.to);
	expect(end.sits).toBeUndefined();
	expect(end.manners?.rests).toBeUndefined();
});

test("who gets up with a leg over the other sits down again with both feet on the ground", () => {
	for (const count of [6, 9, 12, 15]) {
		const { table, person } = act([
			both,
			...waits(count),
			...getsUp,
			[sits("ann", "bench-seat")],
			...waits(1),
		]);
		const { down } = table.people.get("ann")!.sits!.at(-1)!;
		expect(person("ann", down).manners?.rests).toBeUndefined();
	}
});

test("whoever holds something neither folds their arms nor lays a leg over the other", () => {
	const { rests } = act([both, ...waits(24)], {
		...bench,
		props: { letter: "letter" },
		at: { ...(bench.at as Loose), letter: "ann" },
	});
	for (const { how } of rests("ann"))
		expect(["upright", "back"]).toContain(how);
	expect(rests("ann").length).toBeGreaterThan(0);
});

test("under a table nobody lays a leg over the other", () => {
	const { rests } = act(
		[
			[sits("ann", "table-stool"), sits("ben", "table-stool-beside")],
			...waits(48),
		],
		{ stage: "kitchen", at: { ann: "dining", ben: "dining-beside" } },
	);
	const all = [...rests("ann"), ...rests("ben")].map(({ how }) => how);
	expect(all.length).toBeGreaterThan(8);
	expect(all).not.toContain("crossed");
});

test("whoever drives has their hands on the wheel, and sits in no other way", () => {
	const { rests } = act(
		[
			[sits("ann", "seat")],
			[{ do: "use", who: "ann", what: "seat", how: "drive" }],
			...waits(16),
		],
		{
			stage: "stone-square",
			props: { seat: "drivingseat" },
			at: { seat: "meeting" },
		},
	);
	expect(rests("ann")).toEqual([]);
});

test("the same work has them sit the same way each time, on the floor as well", () => {
	const once = () =>
		act(
			[
				[sits("ann", "boards-middle"), sits("ben", "boards-middle-beside")],
				...waits(16),
			],
			boards,
		).rests("ann");
	expect(once()).toEqual(once());
});

test("whoever sits writes on the table before them, and nobody who sits writes on the ground", () => {
	const writes = { do: "use", who: "ann", what: "pen", how: "write" };
	const pen = { props: { pen: "pen" } };
	const kinds = (on: string, given: Given) =>
		wrong([[sits("ann", on)], [writes]], {
			...given,
			...pen,
			at: { ...given.at, pen: "ann" },
		}).map(([, kind]) => kind);
	expect(kinds("bench-seat", bench)).toEqual(["sits"]);
	expect(
		kinds("table-stool", {
			stage: "kitchen",
			at: { ann: "dining", ben: "dining-beside" },
		}),
	).toEqual([]);
	// (On the floor it is within reach.)
	expect(kinds("boards-middle", boards)).toEqual([]);
});
