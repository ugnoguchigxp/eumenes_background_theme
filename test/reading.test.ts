/** What a voice reads out of what is written: the screen goes on showing what is written. */
import { expect, test } from "bun:test";
import tale from "../scripts/play/momotaro.json" with { type: "json" };
import { saidIn } from "../scripts/sound/score";
import { writtenIn } from "../scripts/sound/written";
import { form } from "../src/play";
import { readOut } from "../src/player/reading";
import { linesOf } from "../src/player/track";

test("a number that is written sign by sign is read as one number", () => {
	for (const [text, read] of [
		["一八八二年。", "1882年。"],
		["十五年後の、二〇二一年六月。", "十五年後の、2021年六月。"],
		["あと三〇分。", "あと30分。"],
	] as const)
		expect(readOut(text)).toBe(read);
});

test("what may be no such number is read as it is written", () => {
	for (const text of [
		"七十年です。",
		"千八百八十二年。",
		"二三人、来た。",
		"一、二、三。",
		"〇〇さん。",
		"1882年。",
	])
		expect(readOut(text)).toBe(text);
});

test("a line is shown as it is written and said as it is read, whichever way it is asked for", () => {
	const work = form.parse(tale);
	const [first, second] = work.scenes
		.flatMap(({ beats }) => beats.flatMap(({ events }) => events))
		.filter((it) => it.do === "say");
	first!.text = "一八八二年の桃。";
	first!.voice = undefined;
	second!.text = "金の桃。";
	second!.voice = { read: "一九五〇年の、きんの桃。" };
	const lines = linesOf(work);
	const said = saidIn(work, writtenIn(work, { steps: {}, wet: [] }));
	for (const [text, read] of [
		["一八八二年の桃。", "1882年の桃。"],
		["金の桃。", "1950年の、きんの桃。"],
	] as const) {
		expect(lines.find((it) => it.text === text)?.asked.read).toBe(read);
		expect(said.find((it) => it.text === text)?.read).toBe(read);
	}
});
