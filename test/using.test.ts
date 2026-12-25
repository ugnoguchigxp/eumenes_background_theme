/** What is done with a thing that somebody has: in the work, on the clock, and in what is told of it. */
import { expect, test } from "bun:test";
import {
	check,
	LOWERS,
	sceneAt,
	timetables,
	type Judgement,
	type Registered,
} from "../src/play";
import { told, wrong as saidWrong, nameOf } from "../scripts/play/japanese";
import { bodies, houseWork, registered as house } from "./house.fixture";
import { beat, type Loose } from "./play.fixture";

const [she, he] = ["grandmother", "grandfather"];
const small = {
	version: 1,
	means: "Something small",
	can: ["pickUp", "putDown"] as const,
};
const registered: Registered = {
	...house,
	props: {
		...house.props,
		mug: { ...small, can: [...small.can], uses: ["drink"] },
		letter: { ...small, can: [...small.can], uses: ["show"] },
		knife: { ...small, can: [...small.can], uses: ["cut"] },
		hammer: { ...small, can: [...small.can], uses: ["swing"] },
		phone: { ...small, can: [...small.can], uses: ["call"] },
	},
};
/** She stands at the table with the peach on it, and has fetched something from the door. */
const work = (prop: string, ...beats: Loose[][]) => {
	const work = houseWork();
	work.props.push({ id: "tool", name: "道具", prop });
	const [scene] = work.scenes;
	Object.assign(scene!.begins, {
		at: {
			grandmother: "door",
			grandfather: "beside",
			peach: "table",
			baby: "peach",
			tool: "door",
		},
	});
	scene!.beats = [
		[{ id: "f1", do: "pickUp", who: she, what: "tool" }],
		[{ id: "f2", do: "walk", who: she, to: "table" }],
		...beats,
	].map((events, i) => beat(`c${i}`, ...events)) as never;
	return work;
};
const use = (how: string, more: Loose = {}) => ({
	id: "x1",
	do: "use",
	who: she,
	what: "tool",
	how,
	...more,
});
const faults = (raw: unknown) =>
	check(raw, registered).faults.map(({ step, kind }) => [step, kind]);
const table = (raw: unknown) => {
	const judged = check(raw, registered) as Judgement;
	expect(judged.faults).toEqual([]);
	return timetables(judged, registered, { bodies })[0]!;
};

test("each thing is there for what it can be used for, on what that is done to", () => {
	for (const [prop, how, more] of [
		["mug", "drink"],
		["phone", "call"],
		["letter", "show"],
		["letter", "show", { on: he }],
		["knife", "cut", { on: "peach" }],
		["hammer", "swing"],
		["hammer", "swing", { on: "peach" }],
	] as const)
		expect(faults(work(prop, [use(how, more)]))).toEqual([]);
	for (const [prop, how, more, step, kind] of [
		["mug", "cut", { on: "peach" }, 3, "cannot"],
		["knife", "cut", {}, 3, "onWhat"],
		["knife", "cut", { on: he }, 3, "onWhat"],
		["hammer", "swing", { on: he }, 3, "onWhat"],
		["mug", "drink", { on: he }, 3, "onWhat"],
		["letter", "show", { on: "peach" }, 3, "onWhat"],
		["letter", "show", { on: she }, 3, "oneself"],
		["knife", "cut", { on: "nothing" }, 2, "missing"],
		["knife", "cut", { on: "baby" }, 3, "shutIn"],
		["knife", "cut", { on: "tool" }, 3, "held"],
		["letter", "show", { who: he }, 3, "notHeld"],
	] as const)
		expect([how, more, ...faults(work(prop, [use(how, more)]))]).toEqual([
			how,
			more,
			[step, kind],
		]);
	// It has to be where they are, not on water and not open.
	const away = work("knife", [use("cut", { on: "peach" })]);
	away.scenes[0]!.beats.splice(1, 1);
	expect(faults(away)).toEqual([[4, "apart"]]);
	const open = { id: "x0", do: "comeOpen", what: "peach" };
	expect(faults(work("knife", [open], [use("cut", { on: "peach" })]))).toEqual([
		[3, "openAlready"],
	]);
	const both = [use("cut", { on: "peach" }), { ...open }];
	expect(faults(work("knife", both))).toEqual([[3, "busy"]]);
	const walks = { id: "x2", do: "walk", who: she, to: "door" };
	expect(faults(work("mug", [use("drink"), walks]))).toEqual([[3, "busy"]]);
});

test("it is held up for as long as somebody speaks, and shown to whom they turn to", () => {
	const text =
		"これは、ずっと前に、遠くへ行ったあの子が、わたしにくれた手紙なんだよ。";
	const says = { id: "x3", do: "say", who: she, text };
	const now = (more: Loose, how: string, prop: string) => {
		const all = table(work(prop, [use(how, more), says]));
		const at = (id: string) => all.events.find((it) => it.id === id)!;
		return { all, used: at("x1"), said: at("x3") };
	};
	for (const [how, prop] of [
		["call", "phone"],
		["show", "letter"],
	] as const) {
		const { all, used, said } = now({}, how, prop);
		const held = sceneAt(all, said.to - 0.01).people.get(she!)!.use!;
		expect(held).toMatchObject({ how, what: "tool" });
		expect(held.since).toBeLessThanOrEqual(held.long - LOWERS + 0.011);
		expect(used.to).toBeGreaterThan(said.to);
	}
	// He is on her left, and those who watch are behind her: she turns to them, and back again.
	const yaws = (more: Loose) => {
		const { all, used } = now(more, "show", "letter");
		return [used.from, (used.from + used.to) / 2, used.to].map(
			(second) => sceneAt(all, second).people.get(she!)!.yaw,
		);
	};
	const turned = (a: number, b: number) =>
		Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
	const [from, to, after] = yaws({ on: he }) as [number, number, number];
	expect(turned(to, -Math.PI / 2)).toBeCloseTo(0, 5);
	expect(turned(after, from)).toBeCloseTo(0, 5);
	const [, watched] = yaws({}) as [number, number, number];
	expect(turned(watched, 0)).toBeLessThan(0.05);
});

test("what is cut or struck lies as it lay, and nothing that is used is another afterwards", () => {
	const all = table(
		work(
			"knife",
			[use("cut", { on: "peach" })],
			[{ id: "x4", do: "comeOpen", what: "peach" }],
		),
	);
	const { from, to } = all.events.find(({ id }) => id === "x1")!;
	const now = sceneAt(all, (from + to) / 2);
	expect(now.people.get(she!)).toMatchObject({
		holds: "tool",
		use: { on: "peach", lies: { at: [0, -0.6], high: 0.7 } },
	});
	const [before, after] = [from, to].map((t) =>
		sceneAt(all, t).things.get("peach"),
	);
	expect(after).toEqual(before!);
	expect(sceneAt(all, to + 0.7).things.get("peach")!.open).toBeGreaterThan(0);
});

test("the lid of what is to be seen into goes over flat where it would stand before those who watch", () => {
	const { house: room } = house.stages;
	const peach = house.props["giant-peach"]!;
	const facing = (z: number) => {
		const table = { ...room!.marks.table!, spot: [0, z] as const };
		const own: Registered = {
			...house,
			stages: { house: { ...room!, marks: { ...room!.marks, table } } },
			props: {
				...house.props,
				"giant-peach": { ...peach, alike: true, seenInto: true },
			},
		};
		const judged = check(houseWork(), own) as Judgement;
		expect(judged.faults).toEqual([]);
		const [all] = timetables(judged, own, { bodies });
		return sceneAt(all!, 0.1).things.get("peach");
	};
	expect(facing(0.6)).toHaveProperty("flat", true);
	expect(facing(-0.6)).not.toHaveProperty("flat");
	for (const z of [0.6, -0.6]) expect(facing(z)).not.toHaveProperty("turned");
});

test("cards and faults tell of it in words", () => {
	const names = (id: string) =>
		({ [she!]: "おばあさん", [he!]: "おじいさん", tool: "道具", peach: "桃" })[
			id
		] ?? nameOf(id);
	const says = (how: string, more: Loose = {}) =>
		told(use(how, more) as never, names);
	expect(says("drink")).toBe("おばあさんが道具から飲む");
	expect(says("call")).toBe("おばあさんが道具で話す");
	expect(says("show")).toBe("おばあさんが道具を客席に見せる");
	expect(says("show", { on: he })).toBe("おばあさんが道具をおじいさんに見せる");
	expect(says("cut", { on: "peach" })).toBe("おばあさんが道具で桃を切る");
	expect(says("swing")).toBe("おばあさんが道具を振る");
	expect(says("swing", { on: "peach" })).toBe("おばあさんが道具で桃を打つ");
	const fault = (prop: string, how: string, more: Loose) =>
		saidWrong(
			check(work(prop, [use(how, more)]), registered).faults[0]!,
			names,
		);
	expect(fault("mug", "cut", { on: "peach" })).toBe(
		"道具は「切る」のには使えません。",
	);
	expect(fault("knife", "cut", { on: he })).toContain("相手は、物に");
	expect(fault("mug", "drink", { on: he })).toContain("相手は書きません");
});
