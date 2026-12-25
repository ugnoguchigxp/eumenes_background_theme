/** What people do of themselves where a scene leaves it to be made up: how they stand, and what they tell with words. */
import { expect, test } from "bun:test";
import {
	check,
	timetables,
	type Judgement,
	type Registered,
	type Timetable,
} from "../src/play";
import {
	mannersAt,
	sentences,
	type Telling,
	wordsFit,
} from "../src/play/manners";
import { bodies, houseWork, registered } from "./house.fixture";
import { beat, body, peachWork, type Loose } from "./play.fixture";

const played = (raw: unknown, seed = 1, names: Registered = registered) => {
	const work = structuredClone(raw) as Loose & { scenes: Loose[] };
	const made = (seen?: "by-rule") => ({
		...work,
		seed,
		scenes: work.scenes.map((it) => ({ ...it, ...(seen && { seen }) })),
	});
	const [plain, ruled] = [made(), made("by-rule")].map((it) => {
		const judged = check(it, names) as Judgement;
		if (judged.faults.length) throw new Error(judged.faults[0]!.why);
		const cast = judged.work.cast.map(({ id }) => [id, body]);
		return timetables(judged, names, {
			bodies: { ...bodies, ...Object.fromEntries(cast) },
		});
	}) as [Timetable[], Timetable[]];
	return { plain, ruled };
};
const she = "grandmother";
const he = "grandfather";
/** Two who talk, now and then with nothing said for a while. */
const talk = () => {
	const work = houseWork();
	work.scenes[0]!.beats = Array.from({ length: 12 }, (_, i) =>
		beat(
			`b${i}`,
			{ id: `e${i}`, do: "say", who: i % 2 ? he : she, text: said[i % 5]! },
			{ id: `w${i}`, do: "wait", long: "long" },
		),
	);
	return work;
};
const said = [
	"おじいさん、今日はいい天気ですね。川へ洗濯に行ってきます。",
	"そうだな、気をつけてな。わしは山へ芝刈りに行ってこよう。",
	"ありがとうございます。",
	"川は深くないか？",
	"いいえ、大丈夫ですよ。",
];
const works = () => [peachWork(), houseWork(), talk()];

test("nothing waits for it: all else is when and where it is without it", () => {
	for (const work of works()) {
		const { plain, ruled } = played(work);
		const bare = (tables: Timetable[]) =>
			tables.map(({ from, to, events, words, opens, turns }) => ({
				from,
				to,
				events,
				words,
				opens: [...opens],
				turns: [...turns],
			}));
		expect(bare(ruled)).toEqual(bare(plain));
		const moves = (tables: Timetable[]) =>
			tables.map(({ people }) => [...people.values()].map((it) => it.moves));
		expect(moves(ruled)).toEqual(moves(plain));
		for (const { people } of plain)
			for (const { manners } of people.values())
				expect(manners).toBeUndefined();
	}
});

test("nobody stands otherwise while they do something, nor right after somebody else has; and it comes to an end whatever the seed", () => {
	let stood = 0;
	for (const work of works())
		for (let seed = 1; seed <= 25; seed++)
			for (const { people } of played(work, seed).ruled) {
				const begins: number[] = [];
				for (const { manners, moves } of people.values()) {
					const { bears } = manners!;
					for (const [i, it] of bears.entries()) {
						// (What is let go of is so at once, whenever that is.)
						if (it.arms === "hanging" && !it.weight && it.to - it.from < 1)
							continue;
						stood++;
						begins.push(it.from);
						if (i) expect(it.from).toBeGreaterThanOrEqual(bears[i - 1]!.from);
						for (const move of moves)
							expect(it.from >= move.to || it.from <= move.from).toBe(true);
						if (bears[i - 1]?.arms === "behind")
							expect(["hanging", "behind"]).toContain(it.arms);
					}
					for (const move of moves) {
						// They have let go of how they stood by the time that their hands get anywhere.
						if (move.to < move.from + 0.75) continue;
						const now = mannersAt(manners!, move.from + 0.75);
						expect(now.arms).toEqual([]);
						expect(Math.abs(now.weight)).toBeLessThan(1e-9);
					}
				}
				begins.sort((a, b) => a - b);
				for (const [i, from] of begins.entries())
					if (i) expect(from - begins[i - 1]!).toBeGreaterThan(0.79);
			}
	expect(stood).toBeGreaterThan(200);
});

test("they tell something with a sentence, as its words are, and not the same twice", () => {
	const told = played(talk()).ruled.flatMap(({ people }) =>
		[...people.values()].map(({ manners }) => manners!.tells),
	);
	for (const tells of told) {
		expect(tells.length).toBeGreaterThan(5);
		for (const [i, it] of tells.entries()) {
			expect(it.to - it.from).toBeGreaterThan(0.5);
			if (!i) continue;
			expect(it.how).not.toBe(tells[i - 1]!.how);
			expect(it.from).toBeGreaterThan(tells[i - 1]!.from);
		}
	}
	const all = new Set(told.flat().map(({ how }) => how));
	for (const how of ["thank", "ask", "deny"] as const)
		expect(all).toContain(how);
});

test.each<[string, Telling | undefined]>([
	["ありがとうございます。", "thank"],
	["いいえ、違います。", "deny"],
	["川は深くないか？", "ask"],
	["ほら、桃が流れてくるよ。", "offer"],
	["うーん、困ったな。", "think"],
	["桃だ！", "strong"],
	["今日はいい天気です。", undefined],
])("%s", (text, how) => {
	expect(wordsFit(text)).toBe(how);
});

test("what is said is taken apart where it is, and nothing of it is lost", () => {
	const text =
		"まあ、大きな桃！これは、重くて、重くて、とても運べません。どうしましょう……";
	const parts = sentences(text, 12);
	expect(parts.map((it) => it.text).join("")).toBe(text);
	expect(parts[0]!.text).toBe("まあ、大きな桃！");
	for (const [i, { from, to }] of parts.entries()) {
		expect(to).toBeGreaterThan(from);
		if (i) expect(from).toBeCloseTo(parts[i - 1]!.to);
	}
	expect(sentences("……", 1)).toEqual([]);
});
