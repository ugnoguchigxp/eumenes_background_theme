/** Which words are an order to the show, and which are for whoever writes. */
import { expect, test } from "bun:test";
import { orderForm } from "../src/play";
import { heard } from "../scripts/play/heard";

const orders: Record<string, string[]> = {
	stop: [
		"止めて",
		"ちょっと止めて",
		"ストップ",
		"待って",
		"一時停止して",
		"いったん止めてください",
		"とめて！",
	],
	go: [
		"続けて",
		"続きを見せて",
		"再生して",
		"再開",
		"はじめて",
		"つづけてください",
	],
	again: [
		"もう一度",
		"もう一回見せて",
		"今のところもう一度",
		"今のをもう一回見せて",
		"リプレイして",
	],
	begin: [
		"最初から",
		"最初からもう一度見せて",
		"初めに戻って",
		"もう一度最初から見せて",
	],
	"scene next": [
		"次の場面へ",
		"次の場面を見せて",
		"次へ",
		"この場面は飛ばして",
		"スキップ",
	],
	"scene before": ["前の場面に戻って", "さっきの場面を見せて"],
	view: [
		"別の角度で見せて",
		"違う角度から見たい",
		"アングルを変えて",
		"ほかの向きで",
	],
	"view above": ["上から見せて", "真上から", "上から見たいです"],
	"view medium": ["もっと近くで見せて", "寄って", "アップにして", "近づいて"],
	"view wide": ["全体を見せて", "引いて", "もっと離れて", "引きで見せて"],
	leave: ["元の角度に戻して", "カメラを元に戻して"],
	"speed slow": ["もっとゆっくり", "ゆっくり見せて", "スピードを落として"],
	"speed fast": ["もっと速く", "早送りして", "速さを上げて"],
	"speed usual": ["普通の速さで", "元の速さに戻して"],
};
const others = [
	"おばあさんを止めて",
	"桃を止めて",
	"おばあさんをもっとゆっくり歩かせて",
	"次におじいさんを出して",
	"もう一度桃を流して",
	"おばあさんを驚かせて",
	"これは何？",
	"さっき桃を拾った所をもう一度",
	"上から桃を落として",
	"近くにおじいさんを立たせて",
	"続きを書いて",
	"最初から書き直して",
	"おじいさんが続けて話すように",
	"前の場面で拾った桃を出して",
	"全体を夜にして",
	"もっと速く歩かせて",
	"待っていると言わせて",
	"止めてと言わせて",
	"別の人を出して",
	"寄っていく",
	"ふつうの桃にして",
	"次の場面を夜にして",
	"もっと驚かせて",
	"",
];

test("what is nothing else than an order is heard as that one", () => {
	const wrong: string[] = [];
	for (const [order, all] of Object.entries(orders))
		for (const words of all) {
			const found = heard(words);
			const told = found
				? Object.values(orderForm.parse(found)).join(" ")
				: "nothing";
			if (told !== order) wrong.push(`${words}: ${told}, not ${order}`);
		}
	expect(wrong).toEqual([]);
	expect(Object.values(orders).flat().length).toBeGreaterThan(40);
});

test("however long somebody goes on, it is heard at once", () => {
	const began = performance.now();
	for (const word of ["ほしいです", "お願いします", "です、", "あの、", "ね"])
		for (const words of [
			`止めて${word.repeat(180)}x`,
			`${word.repeat(180)}止めてx`,
		])
			expect(heard(words)).toBeUndefined();
	expect(performance.now() - began).toBeLessThan(500);
	expect(heard("止めてほしいです")).toEqual({ do: "stop" });
});

test("what asks for another work, or for an answer, is no order", () => {
	expect(others.filter(heard)).toEqual([]);
	expect(others.length).toBeGreaterThan(20);
});
