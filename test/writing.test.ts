/** Writing by hand on a board: what its letters are, that all of it stays on the board, and that each asks for the same twice. */
import { join } from "node:path";
import { expect, test } from "bun:test";
import { randomOf } from "../src/algorithms/random";
import {
	hands,
	lettersOf,
	packLetters,
	readLetters,
	runs,
	signsIn,
	starts,
	writing,
	type Hand,
	type Letters,
	type Written,
} from "../src/algorithms/writing";
import { board } from "../src/things/board";
import { faultsOfShape } from "../scripts/models/check";

const assets = join(import.meta.dir, "../src/parts/writing/assets");
const [neat, quick] = (await Promise.all(
	["neat", "quick"].map(async (name) =>
		readLetters(await Bun.file(join(assets, `${name}.bin`)).bytes()),
	),
)) as [Letters, Letters];
const lettersBy = (hand: Hand) => (lettersOf(hand) === "neat" ? neat : quick);
const usual: Written = {
	words: "今日の予定",
	wide: 1.8,
	high: 0.9,
	size: 0.1,
	hand: "neat",
	runs: "rows",
	from: "corner",
	slant: 0,
	broad: 0.006,
};
const made = (asked: Partial<Written> = {}, seed = 0) => {
	const all = { ...usual, ...asked };
	return writing(all, lettersBy(all.hand), seed);
};
/** How far a shape goes from the middle of its board: to the left, the right, down and up. */
function endsOf({ shape }: ReturnType<typeof made>) {
	const { position, extra } = shape!;
	const [xs, ys]: [number[], number[]] = [[], []];
	for (let i = 0; i < position.length; i += 3) {
		// (The ribbon is broader than what is seen on it.)
		const [across] = [extra.on!.data[(i / 3) * 4]!];
		const half = extra.own!.data[i + 1]!;
		const less = Math.max(0, Math.abs(across) - half);
		xs.push(Math.abs(position[i]!) - less);
		ys.push(Math.abs(position[i + 1]!) - less);
	}
	return [Math.max(...xs), Math.max(...ys)] as const;
}

test("both hands have all that is written every day, and a file reads as it was packed", () => {
	const everyday =
		"あいうえおがぎぐげごぱぴぷぺぽゃゅょっアイウエオヴー、。「」！？・日月火水木金土曜予定会議締切黒板算数国語０１２０９0123456789ABCXYZabcxyz+-=×÷%&()[]①②→○×△□★♪";
	for (const letters of [neat, quick]) {
		expect([...everyday].filter((it) => !letters.has(it))).toEqual([]);
		expect(letters.size).toBeGreaterThan(7000);
		const some = new Map([...letters].slice(0, 400));
		const again = readLetters(packLetters(some));
		expect(again).toEqual(some);
		for (const { wide, strokes } of letters.values()) {
			expect(wide).toBeWithin(0.1, 1.3);
			expect(strokes.length).toBeGreaterThan(0);
			expect(strokes.every((it) => it.length > 1)).toBeTrue();
		}
	}
});

test("whatever is written, however large and by whom, all of it is on the board", () => {
	const chance = randomOf(3);
	const texts = [
		"今日の予定",
		"締切は\n{{今日！}}",
		"The quick brown fox jumps over the lazy dog, twice.",
		"会議は三時から、[[第二会議室]]で行います。__資料__を忘れないこと。".repeat(
			4,
		),
		"Donaudampfschifffahrtsgesellschaftskapitän",
		"（一）\n\n「二」。\n三",
		"字".repeat(240),
		"__a__ {{b}} [[c]]",
	];
	const pick = <T>(all: readonly T[]) =>
		all[Math.floor(chance() * all.length)]!;
	for (const words of texts)
		for (let i = 0; i < 24; i++) {
			const asked = {
				words,
				hand: hands[i % 3]!,
				runs: runs[i % 2]!,
				from: pick(starts),
				wide: 0.25 + 3 * chance(),
				high: 0.2 + 1.4 * chance(),
				size: 0.02 + 0.7 * chance() ** 2,
				slant: 24 * chance() - 12,
				broad: 0.003 + 0.017 * chance(),
			};
			const own = made(asked, i);
			const [x, y] = endsOf(own);
			expect({ asked, x: x <= asked.wide / 2, y: y <= asked.high / 2 }).toEqual(
				{ asked, x: true, y: true },
			);
			expect(own.size).toBeLessThanOrEqual(asked.size);
			expect(own.missing).toEqual([]);
			if (i < 3)
				expect(
					faultsOfShape(own.shape!, true).filter(
						(it) => !it.startsWith("inside out"),
					),
				).toEqual([]);
		}
});

test("one asks for a size and has it if there is room", () => {
	expect(made({ size: 0.2 }).size).toBe(0.2);
	expect(made({ size: 0.5 }).size).toBeLessThan(0.5);
	const [narrow] = endsOf(made({ from: "middle", size: 0.05 }));
	const [wide] = endsOf(made({ from: "middle", size: 0.15 }));
	expect(wide / narrow).toBeWithin(2.6, 3.4);
});

test("the same seed writes the same, and another one a little otherwise", () => {
	for (const hand of hands) {
		expect(made({ hand }, 5)).toEqual(made({ hand }, 5));
		expect(made({ hand }, 5)).not.toEqual(made({ hand }, 6));
	}
});

test("a stroke is written after the one before it, and all of them are at the end", () => {
	const { data } = made().shape!.extra.on!;
	let before = 0;
	for (let i = 3; i < data.length; i += 4) {
		expect(data[i]!).toBeWithin(0, 1 + 1e-9);
		expect(data[i]!).toBeGreaterThan(before - 0.02);
		before = Math.max(before, data[i]!);
	}
	expect(data[3]).toBe(0);
	expect(before).toBeGreaterThan(0.98);
});

test("what is marked has the other colour, what is ruled a line under it, and signs of that are not written", () => {
	const marks = ({ shape }: ReturnType<typeof made>) =>
		new Set(shape!.extra.own!.data.filter((_, i) => i % 3 === 2));
	expect(marks(made({ words: "今日" }))).toEqual(new Set([0]));
	expect(marks(made({ words: "[[今日]]" }))).toEqual(new Set([1]));
	expect(marks(made({ words: "今[[日]]" }))).toEqual(new Set([0, 1]));
	const strokes = ({ shape }: ReturnType<typeof made>) =>
		new Set(shape!.extra.own!.data.filter((_, i) => i % 3 === 0)).size;
	expect(strokes(made({ words: "__今日__" }))).toBe(
		strokes(made({ words: "今日" })) + 1,
	);
	expect(made({ words: "[[__{{ }}__]]" }).shape).toBeUndefined();
	// (One alone is only a sign.)
	expect(strokes(made({ words: "[a]" }))).toBeGreaterThan(
		strokes(made({ words: "a" })),
	);
});

test("of what no hand can write it says so, and writes the rest", () => {
	const own = made({ words: "犬🐕と猫" });
	expect(own.missing).toEqual(["🐕"]);
	// (A sign of its own shows where it is.)
	const strokes = ({ shape }: ReturnType<typeof made>) =>
		shape!.position.length;
	expect(strokes(own)).toBe(strokes(made({ words: "犬〓と猫" })));
	// The same in another form is written as most have it.
	for (const [words, as] of [
		["ﾒﾆｭｰ", "メニュー"],
		["ﾊﾞﾅﾅ", "バナナ"],
		["がぎ".normalize("NFD"), "がぎ"],
	] as const) {
		const [one, other] = [made({ words }), made({ words: as })];
		expect(one.missing).toEqual([]);
		expect(one.shape!.position).toEqual(other.shape!.position);
		for (const sign of as) expect(signsIn(words)).toContain(sign);
	}
	expect(() => writing({ ...usual, hand: "robot" as never }, neat)).toThrow(
		"hand is one of",
	);
	expect(() => made({ size: 0 })).toThrow(RangeError);
});

test("a board says what is on it and where, on both its sides if that is asked for", () => {
	expect(board().faces).toHaveLength(1);
	expect(board().faces![0]!.text).toBeUndefined();
	const [front, back] = board({ words: "開店", behind: "copy" }).faces!;
	expect(back!.text).toBe(front!.text);
	expect(front!.out[2]).toBeCloseTo(1, 9);
	expect(back!.out).toEqual([0, 0, -1]);
	expect(
		board({ words: "開店", stands: "easel" }).faces![0]!.out[1],
	).toBeWithin(0.1, 0.25);
	expect(() => board({ words: "字".repeat(241) })).toThrow("no more than 240");
	const pens = board({ kind: "white", words: "a", ink: "red" }).faces![0]!;
	expect(pens).toMatchObject({ with: "pen", ink: "ink-red", mark: "ink-blue" });
});

test("a line is written smaller rather than broken, if it does not take much", () => {
	const row = (words: string, size: number) =>
		made({ words, size, wide: 0.5, high: 0.7, hand: "scrawl" });
	/** From the lowest to the highest that is written, in letters. */
	const deep = ({ shape, size }: ReturnType<typeof row>) => {
		const y = [...shape!.position].filter((_, i) => i % 3 === 1);
		return (Math.max(...y) - Math.min(...y)) / size;
	};
	const [little, much] = [row("残り２つ！", 0.12), row("残り２つ！", 0.24)];
	expect(little.size).toBeLessThan(0.12);
	expect(deep(little)).toBeLessThan(2);
	expect(deep(much)).toBeGreaterThan(2);
});
