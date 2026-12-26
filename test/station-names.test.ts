/** What signs of a station say (src/algorithms/station/wording.ts): any words that somebody asks for, on their boards, and for whoever stands on either side of these. */
import { join } from "node:path";
import { expect, test } from "bun:test";
import {
	eras,
	lands,
	planned,
	shaped,
	wordsOn,
} from "../src/algorithms/station";
import { clearUnder } from "../src/algorithms/station/clear";
import { nameBoards as boards, signsOf } from "../src/algorithms/station/signs";
import { printed, readLetters, types } from "../src/algorithms/writing";
import { playedAt } from "../src/stages/station/plan";

const letters = readLetters(
	await Bun.file(
		join(import.meta.dir, "../src/parts/writing/assets/neat.bin"),
	).bytes(),
);
const names = {
	name: "夢ノ崎",
	reading: "ゆめのさき Yumenosaki",
	before: "月見台",
	after: "星ヶ丘",
};
const kinds = lands.flatMap((land) => eras.map((built) => ({ land, built })));
const sizeOf = (places: readonly (readonly [number, number])[]) =>
	[0, 1].map(
		(k) =>
			Math.max(...places.map((it) => it[k]!)) -
			Math.min(...places.map((it) => it[k]!)),
	) as [number, number];

test("a station of which nobody says how it is called has marks on its signs, and is the same as ever", () => {
	for (const kind of kinds) {
		const { lines, ...rest } = shaped(planned(kind, 7));
		expect(lines).toEqual([]);
		const said = shaped(planned({ ...kind, ...names }, 7));
		// (There is less on the boards, and nothing else is otherwise.)
		expect(said.shape.position.length).toBeLessThan(rest.shape.position.length);
		expect(said.panes).toEqual(rest.panes);
	}
});

test("the names are on the boards of each land and time, the one before on the left as one looks over the rails", () => {
	for (const kind of kinds) {
		const { lines } = shaped(planned({ ...kind, ...names }, 7));
		const own = (words: string) => lines.filter((it) => it.words === words);
		expect([kind, own(names.name).length > 1]).toEqual([kind, true]);
		expect([kind, own(names.reading).length > 1]).toEqual([kind, true]);
		// (On both sides of a board each is where that station lies.)
		const places = [names.before, names.after].map((it) =>
			own(it).map(({ in: f, at }) => f.at[0] + f.x[0] * at[0]),
		) as [number[], number[]];
		expect(places[0].length).toBeGreaterThan(1);
		expect(places[1].length).toBe(places[0].length);
		for (const [k, x] of places[0].entries())
			expect(x).toBeLessThan(places[1][k]!);
		expect(new Set(own(names.name).map((it) => it.in.z[2] > 0)).size).toBe(2);
	}
});

test("only what is said is there: of a name alone nothing but that", () => {
	for (const kind of kinds) {
		const { lines } = shaped(planned({ ...kind, name: "夢" }, 7));
		expect(new Set(lines.map((it) => it.words))).toEqual(new Set(["夢"]));
	}
});

test("words of any length stay on their boards, and look out from them", () => {
	const all = [
		"鷹".repeat(24),
		"W".repeat(24),
		"い",
		"ながいなまえのえきーです",
		"[[a]] {{b}} __c__",
		"🚉 é ｶﾞ",
	];
	for (const words of all)
		for (const type of Object.keys(types) as (keyof typeof types)[])
			for (const down of [false, true]) {
				const setting = { words, type, high: 0.3, most: 1.1, down };
				const { places, index } = printed(setting, letters);
				const [w, h] = sizeOf(places);
				const [long, across] = down ? [h, w] : [w, h];
				const what = `${words} ${type} ${down}`;
				expect([what, long < 1.1 * 1.08, across < 0.4]).toEqual([
					what,
					true,
					true,
				]);
				let back = 0;
				for (let i = 0; i < index.length; i += 3) {
					const [a, b, c] = [0, 1, 2].map((k) => places[index[i + k]!]!) as [
						readonly [number, number],
						readonly [number, number],
						readonly [number, number],
					];
					const area =
						(b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
					if (area < -1e-9) back++;
				}
				expect([what, back]).toEqual([what, 0]);
			}
	expect(
		printed({ words: " \n", type: "fine", high: 0.3, most: 1 }, letters).index,
	).toEqual([]);
});

test("what marks words on a blackboard is a sign like any other on these, and an o is no dot", () => {
	const wide = (words: string) =>
		sizeOf(
			printed({ words, type: "fine", high: 0.3, most: 9 }, letters).places,
		)[0];
	expect(wide("[[a]]")).toBeGreaterThan(wide("a") * 2);
	expect(wide("o")).toBeGreaterThan(0.08);
	expect(wide(".")).toBeLessThan(0.05);
});

test("the signs of a stage say it too, and what they say moves nobody", () => {
	for (const name of [
		"station-platform",
		"station-hall",
		"station-front",
	] as const) {
		const [plain, own] = [playedAt(name), playedAt(name, names)];
		expect(own.stage).toEqual(plain.stage);
		expect(own.plan.asked).toMatchObject(names);
		const { position, index } = wordsOn(shaped(own.plan).lines, letters);
		expect(position.length).toBeGreaterThan(1000);
		// (So much and no more is there to draw for it.)
		expect(index.length / 3).toBeLessThan(40_000);
		expect(position.every(Number.isFinite)).toBe(true);
	}
	expect(playedAt("station-platform").plan.asked.name).toBe("");
});

test("no name is longer than there may be signs", () => {
	expect(() => planned({ name: "駅".repeat(25) }, 1)).toThrow(
		"name has no more",
	);
	expect(
		playedAt("station-platform", { name: "駅".repeat(30) }).plan.asked.name,
	).toBe("駅".repeat(24));
});

test("the boards with the name hang wherever there is a roof, clear of all that holds it up, and stand where there is none", () => {
	for (const kind of kinds)
		for (const nameBoards of ["hung", "both"] as const) {
			const plan = planned({ ...kind, ...names, nameBoards, size: "town" }, 7);
			const all = plan.fittings.filter(({ kind }) => kind === "board");
			const [wide, tall] = boards[kind.land][signsOf(plan.asked)];
			const what = [kind, nameBoards, all.length] as const;
			if (!plan.sheds.length) {
				expect(plan.asked.nameBoards).toBe("standing");
				expect(all).toEqual([]);
				continue;
			}
			expect([...what, all.length > 0]).toEqual([...what, true]);
			for (const { on, x, y, z } of all) {
				const high = y - plan.platforms[on]!.high;
				// (Nobody runs against one.)
				expect(high - tall).toBeGreaterThan(2.3);
				const own = plan.sheds.filter((it) => it.on === on);
				const clear = clearUnder(own);
				const box = (z: number) =>
					[
						[x - wide / 2, high - tall, z - 0.06],
						[x + wide / 2, high, z + 0.06],
					] as const;
				expect([...what, clear(box(z))]).toEqual([...what, true]);
			}
			const says = shaped(plan).lines.filter((it) => it.words === names.name);
			const over = says.filter(
				({ in: f }) => f.at[1] > plan.asked.high + 2.3 && f.at[1] < 9,
			);
			// (Both sides of each say it.)
			expect(over.length).toBeGreaterThanOrEqual(all.length * 2);
			const stand = plan.fittings.some(({ kind }) => kind === "name");
			if (nameBoards === "both") expect([kind, stand]).toEqual([kind, true]);
		}
});

test("what holds a roof up is found where it is", () => {
	const { sheds } = planned({ land: "japan", built: "1950" }, 7);
	const [shed] = sheds;
	const clear = clearUnder([shed!]);
	const [x, z] = [shed!.xs[0]!, shed!.zs[0]!];
	const at = (x: number, z: number) =>
		clear([
			[x - 0.05, 1, z - 0.05],
			[x + 0.05, 1.1, z + 0.05],
		]);
	expect(at(x, z)).toBe(false);
	expect(at(x + shed!.bay / 2, z)).toBe(true);
});
