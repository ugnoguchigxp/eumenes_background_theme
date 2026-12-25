/** Two hold hands, hug and dance: who can, how near they come for it, how long it goes on, and that they are back after it. */
import { expect, test } from "bun:test";
import { registered as everything } from "../scripts/play/registered";
import {
	check,
	type Judgement,
	type Registered,
	sceneAt,
	timetables,
} from "../src/play";
import { pairings } from "../src/play/pairs";
import { kitchen } from "../src/stages/kitchen/plan";
import { stoneSquare } from "../src/stages/stone-square/plan";
import { beat, body, type Loose } from "./play.fixture";

const registered: Registered = {
	stages: { kitchen, "stone-square": stoneSquare },
	props: everything.props,
};
type Begins = { stage?: string; at?: Loose; are?: Loose };
const work = (
	beats: Loose[][],
	{ stage = "stone-square", at, are }: Begins = {},
) => {
	const there = { ann: "meeting", ben: "meeting-beside", ...at };
	return {
		format: 2,
		title: "Two",
		seed: 1,
		cast: ["ann", "ben"].map((id) => ({ id, name: id, person: {} })),
		props: "cup" in there ? [{ id: "cup", name: "cup", prop: "mug" }] : [],
		scenes: [
			{
				id: "s1",
				title: "",
				stage,
				time: "day",
				begins: { at: there, ...(are && { are }) },
				beats: beats.map((events, i) =>
					beat(
						`b${i}`,
						...events.map((it, k) => ({ id: `e${i}-${k}`, ...it })),
					),
				),
			},
		],
	};
};
const join = (how: string, who = "ann", other = "ben") => ({
	do: "together",
	who,
	with: other,
	how,
});
const faultsOf = (beats: Loose[][], begins?: Begins) =>
	check(work(beats, begins), registered).faults;
function played(beats: Loose[][]) {
	const judged = check(work(beats), registered) as Judgement;
	expect(judged.faults).toEqual([]);
	const [table] = timetables(judged, registered, {
		bodies: { ann: body, ben: body },
	});
	return {
		table: table!,
		at: (second: number) => sceneAt(table!, second).people,
		does: (who: string) =>
			table!.people.get(who)!.moves.find(({ act }) => act === "together")!,
	};
}
const far = (one: readonly number[], other: readonly number[]) =>
	Math.hypot(one[0]! - other[0]!, one[1]! - other[1]!);

test.each(pairings)(
	"%s: they face each other, come near, and stand where they stood when it is over",
	(how) => {
		const { table, at, does } = played([
			[join(how)],
			[{ do: "wait", long: "short" }],
		]);
		const [ann, ben] = [does("ann"), does("ben")];
		expect(ann).toMatchObject({ how, with: "ben", leads: true });
		expect(ben).toMatchObject({ how, with: "ann" });
		expect(ben).not.toHaveProperty("leads");
		expect([ben.from, ben.to]).toEqual([ann.from, ann.to]);

		const during = at((ann.from + ann.to) / 2);
		const [one, other] = [during.get("ann")!, during.get("ben")!];
		expect(one.together).toMatchObject({ how, with: "ben", leads: true });
		expect(far(one.at, other.at)).toBeCloseTo(
			how === "hug"
				? 2 * body.front + 0.02
				: 2 * (how === "grapple" ? 0.76 : 0.62) * body.reach,
			2,
		);
		for (const [a, b] of [
			[one, other],
			[other, one],
		] as const) {
			const yaw = Math.atan2(b.at[0] - a.at[0], b.at[1] - a.at[1]);
			expect(Math.cos(a.yaw - yaw)).toBeGreaterThan(0.999);
		}

		const [before, after] = [at(table.from), at(table.to)];
		for (const who of ["ann", "ben"]) {
			const [was, is] = [before.get(who)!, after.get(who)!];
			expect(far(was.at, is.at)).toBeLessThan(0.001);
			expect(Math.cos(was.yaw - is.yaw)).toBeGreaterThan(0.999);
			expect(is.together).toBeUndefined();
		}
	},
);

test("it goes on for as long as they are heard, and no longer than it takes else", () => {
	const text =
		"ずっと、ずっと、あなたに会いたかった。もう二度と、どこへも行かないと約束してください。";
	const quiet = played([[join("hug")]]).does("ann");
	const spoken = played([[join("hug"), { do: "say", who: "ann", text }]]);
	const { from, to } = spoken.does("ann");
	expect(quiet.to - quiet.from).toBeCloseTo(5, 5);
	expect(to - from).toBeGreaterThan(5);
	const said = spoken.table.words[0]!;
	expect(to).toBeGreaterThanOrEqual(said.to);
});

test("only two people who stand by each other, with nothing in their hands", () => {
	const kinds = (...of: Parameters<typeof faultsOf>) =>
		faultsOf(...of).map(({ of }) => of);
	expect(kinds([[join("hug", "ann", "ann")]])).toEqual(["e0-0"]);
	expect(
		kinds([[join("hug", "ann", "cup")]], { at: { cup: "tower" } }),
	).toEqual(["e0-0"]);
	// (Whoever holds something, whichever of the two it is.)
	for (const who of ["ann", "ben"])
		expect(kinds([[join("dance")]], { at: { cup: who } })).toEqual(["e0-0"]);
	// (Too far from each other.)
	expect(kinds([[join("hug")]], { at: { ben: "tower" } })).toEqual(["e0-0"]);
	// (Neither does anything else meanwhile, but speak.)
	expect(
		kinds([[join("hug"), { do: "gesture", who: "ben", how: "wave" }]]),
	).toEqual(["e0-1"]);
	expect(
		kinds([[join("hug"), { do: "say", who: "ben", text: "はい。" }]]),
	).toEqual([]);
});
