/** What whoever watches says, and how a show waits while its work is being written on. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { check, orderForm, timetables, type Judgement } from "../src/play";
import { createClock } from "../src/player/clock";
import { bodies, houseWork, registered } from "./house.fixture";
import { beat } from "./play.fixture";
import { theatre } from "./show.fixture";

const judged = (raw: unknown): Judgement => {
	const all = check(raw, registered);
	if (!all.work) throw new Error(all.faults[0]!.why);
	return all;
};
const tablesOf = (raw: unknown) =>
	timetables(judged(raw), registered, { bodies });
const tables = tablesOf(houseWork());
const [table] = tables;
const when = (id: string) => table!.events.find((event) => event.id === id)!;
const endOf = (beat: string) =>
	Math.max(...table!.events.flatMap((it) => (it.beat === beat ? [it.to] : [])));
/** What takes no time, as the last beat of a work often does. */
const glance = { do: "shot", shot: "wide" } as const;
/** Two scenes: the second at the river. */
const both = () => {
	const work = houseWork();
	work.scenes.push({
		id: "river",
		title: "川",
		stage: "river-bank",
		time: "night",
		begins: { at: { grandmother: "bank" } },
		beats: [
			beat("b7", { id: "e9", do: "say", who: "grandmother", text: "おや。" }),
		],
	});
	return work;
};

test("it waits a moment before the end of the beat, and goes on with whatever comes after it by then", () => {
	const clock = createClock(tables);
	clock.play(0);
	const t = when("e5").from + 0.5;
	clock.hold(t);
	const end = endOf("b3");
	expect([clock.at(t), clock.playing(t)]).toEqual([t, true]);
	expect([clock.at(end + 9), clock.playing(end + 9)]).toEqual([
		end - 0.001,
		false,
	]);
	// (Nothing of the next is to be seen, though it begins right then.)
	expect(when("e6").from).toBe(end);
	const work = houseWork();
	work.scenes[0]!.beats.splice(
		3,
		0,
		beat("b9", { id: "e20", do: "wait", long: "long" }),
	);
	const next = tablesOf(work);
	clock.change(next, 100);
	expect([clock.at(120), clock.playing(120)]).toEqual([
		expect.closeTo(end - 0.001, 9),
		false,
	]);
	clock.release(120);
	expect([clock.at(120), clock.playing(120)]).toEqual([
		expect.closeTo(end, 9),
		true,
	]);
	expect(clock.at(121)).toBeCloseTo(end + 1, 9);
	// Told again, or when it does not wait, nothing happens.
	clock.release(121);
	expect(clock.at(122)).toBeCloseTo(end + 2, 9);
});

test("the beat it waits after may get longer, or go; before the end is reached it does not wait at all", () => {
	const at = when("e5").from + 0.5;
	const longer = houseWork();
	longer.scenes[0]!.beats[2]!.events.push({
		id: "e20",
		do: "wait",
		long: "long",
	});
	const clock = createClock(tables);
	clock.play(0);
	clock.hold(at);
	clock.change(tablesOf(longer), at + 100);
	const [now] = tablesOf(longer);
	const end = Math.max(
		...now!.events.flatMap((it) => (it.beat === "b3" ? [it.to] : [])),
	);
	// (What was added to it is played too.)
	expect(clock.at(at + 100)).toBeCloseTo(endOf("b3"), 2);
	expect(clock.at(at + 200)).toBeCloseTo(end - 0.001, 9);
	clock.release(at + 200);
	expect(clock.at(at + 200)).toBeCloseTo(end, 9);

	const quick = createClock(tables);
	quick.play(0);
	quick.hold(at);
	quick.release(at + 0.2);
	expect(quick.at(at + 0.2)).toBeCloseTo(at + 0.2, 9);
	expect(quick.at(at + 60)).toBe(table!.to);

	const gone = createClock(tables);
	gone.play(0);
	gone.hold(at);
	const short = houseWork();
	short.scenes[0]!.beats.splice(1);
	gone.change(tablesOf(short), at + 100);
	gone.release(at + 100);
	expect(gone.at(at + 200)).toBe(tablesOf(short)[0]!.to);
});

test("it waits after the last beat too, and goes on with what is added", () => {
	const clock = createClock(tables);
	clock.play(0);
	clock.hold(when("e8").from + 0.1);
	expect(clock.at(1e3)).toBeCloseTo(table!.to, 2);
	const work = houseWork();
	work.scenes[0]!.beats.push(
		beat("b7", { id: "e9", do: "say", who: "grandmother", text: "ええ。" }),
	);
	const next = tablesOf(work);
	clock.change(next, 1e3);
	clock.release(1e3);
	expect(clock.at(1e3)).toBeCloseTo(endOf("b6"), 9);
	expect(clock.playing(1e3)).toBe(true);
	const { from, to } = next[0]!.events.at(-1)!;
	expect([from, clock.at(1e3 + 0.5) < to]).toEqual([endOf("b6"), true]);
	expect(clock.at(2e3)).toBe(next[0]!.to);
	// With nothing added it is over.
	const over = createClock(tables);
	over.play(0);
	over.hold(when("e8").from + 0.1);
	over.release(1e3);
	expect([over.at(1e4), over.playing(1e4)]).toEqual([table!.to, false]);
});

test("a work that has come to its end goes on with what is written there then, unless it was stopped", () => {
	const longer = both();
	longer.scenes[1]!.beats.push(beat("b8", { ...glance, id: "e10" }));
	const ending = tablesOf(longer);
	const end = ending.at(-1)!.to;
	longer.scenes[1]!.beats.push(
		beat("b9", { id: "e11", do: "say", who: "grandmother", text: "ええ。" }),
	);
	const next = tablesOf(longer);
	for (const [stopped, faster] of [
		[false, false],
		[false, true],
		[true, false],
	]) {
		const clock = createClock(ending);
		clock.play(0);
		expect([clock.at(1e3), clock.playing(1e3)]).toEqual([end, false]);
		if (stopped) clock.stop(1e3);
		if (faster) clock.hasten(2, 1e3);
		clock.hold(1e3);
		// (What has been added is not to be seen before it is told to go on.)
		clock.change(next, 1010);
		expect(clock.at(1020)).toBeWithin(end - 0.0011, end + 1e-9);
		clock.release(1020);
		expect(clock.at(1020)).toBeCloseTo(end, 9);
		expect(clock.playing(1020)).toBe(!stopped);
		expect(clock.at(1e4)).toBeCloseTo(stopped ? end : next.at(-1)!.to, 9);
	}
	// With nothing added it is over.
	const clock = createClock(ending);
	clock.play(0);
	clock.hold(1e3);
	clock.release(1e3);
	expect([clock.at(1e4), clock.playing(1e4)]).toEqual([end, false]);
});

test("a scene of which nothing has begun goes on from its beginning, with whatever begins there by then", () => {
	const empty = both();
	const { beats } = empty.scenes[1]!;
	empty.scenes[1]!.beats = [];
	const still = tablesOf(empty);
	const { from, to } = still[1]!;
	empty.scenes[1]!.beats = beats;
	const next = tablesOf(empty);
	for (const stopped of [false, true]) {
		const clock = createClock(still);
		clock.to(from + 0.4, 0);
		if (!stopped) clock.play(0);
		clock.hold(0.2);
		const seen = clock.at(0.2);
		expect(seen).toBeCloseTo(from + (stopped ? 0.4 : 0.6), 9);
		expect(clock.at(9)).toBe(seen);
		clock.change(next, 9);
		expect(clock.at(10)).toBeLessThanOrEqual(seen);
		clock.release(10);
		expect([clock.at(10), clock.playing(10)]).toEqual([from, !stopped]);
		expect(clock.at(1e3)).toBe(stopped ? from : next[1]!.to);
	}
	// Given up, it goes on to the end of what there is.
	const clock = createClock(still);
	clock.to(from + 0.4, 0);
	clock.play(0);
	clock.hold(0.2);
	clock.release(0.3);
	expect(clock.at(1e3)).toBe(to);
});

test("whoever goes elsewhere or stops it while it waits has their way", () => {
	const t = when("e5").from + 0.5;
	const waits = () => {
		const clock = createClock(tables);
		clock.play(0);
		clock.hold(t);
		return clock;
	};
	const elsewhere = waits();
	elsewhere.to(1, 500);
	expect(elsewhere.at(510)).toBe(11);
	const again = waits();
	again.again("e1", 500);
	expect(again.at(501)).toBe(1);
	const on = waits();
	on.play(500);
	expect(on.at(500)).toBeCloseTo(endOf("b3"), 9);
	expect(on.playing(501)).toBe(true);
	const stopped = waits();
	stopped.stop(500);
	stopped.release(501);
	expect([stopped.at(600), stopped.playing(600)]).toEqual([
		expect.closeTo(endOf("b3"), 2),
		false,
	]);
	const faster = waits();
	faster.hasten(2, t);
	expect(faster.at(t + 0.1)).toBeCloseTo(t + 0.2, 9);
	expect(faster.at(500)).toBeCloseTo(endOf("b3"), 2);
	// Where nothing has been played yet it stands, and begins with what is there by then.
	const first = createClock(tables);
	first.play(0);
	first.hold(0);
	expect([first.at(50), first.playing(50)]).toEqual([0, false]);
	first.release(50);
	expect(first.at(51)).toBe(1);
	// Standing, it stays so.
	const still = createClock(tables);
	still.to(t, 0);
	still.hold(0);
	still.release(9);
	expect([still.at(20), still.playing(20)]).toEqual([t, false]);
});

test("a show does what it is told, or says that it cannot and stays as it was", async () => {
	const { show } = theatre(registered);
	await show.put(judged(both()), 0);
	const { clock } = show;
	const [home, river] = show.tables();
	const when = (id: string) => home!.events.find((it) => it.id === id)!;
	const at = (second: number) => {
		clock.stop(0);
		clock.to(second, 0);
		show.draw(second);
	};
	const told = (order: unknown) => {
		const done = show.obey(orderForm.parse(order), 0);
		return [done, clock.at(0), clock.playing(0)];
	};
	const t = when("e8").from + 0.5;
	at(t);
	expect(told({ do: "go" })).toEqual([true, when("e8").from, true]);
	expect(told({ do: "stop" })).toEqual([true, when("e8").from, false]);
	at(t);
	// Once more: the beat that is going on, one that is named, a scene, an event.
	expect(told({ do: "again" })).toEqual([true, when("e8").from, true]);
	at(when("e8").from);
	expect(told({ do: "again" })).toEqual([true, when("e7").from, true]);
	expect(told({ do: "again", of: "b2" })).toEqual([
		true,
		when("e2").from,
		true,
	]);
	expect(told({ do: "again", of: "river" })).toEqual([true, river!.from, true]);
	expect(told({ do: "again", of: "e5" })).toEqual([
		true,
		when("e5").from,
		true,
	]);
	at(t);
	expect(told({ do: "again", of: "b99" })).toEqual([false, t, false]);
	expect(told({ do: "scene", to: "before" })).toEqual([false, t, false]);
	expect(told({ do: "scene", to: "next" })).toEqual([true, river!.from, true]);
	expect(told({ do: "scene", to: "next" })).toEqual([false, river!.from, true]);
	expect(told({ do: "scene", to: "before" })).toEqual([true, home!.from, true]);
	expect(told({ do: "begin" })).toEqual([true, 0, true]);
	at(clock.seconds());
	expect(told({ do: "go" })).toEqual([false, clock.seconds(), false]);
	expect(told({ do: "speed", pace: "slow" })[0]).toBe(true);
	expect(clock.speed()).toBe(0.5);
	expect(told({ do: "speed", pace: "usual" })[0]).toBe(true);

	at(t);
	const shot = () => show.draw(t)!.shot;
	const own = shot();
	const seen = new Set([own]);
	const shots = Object.keys(registered.stages.house!.shots);
	for (let i = 1; i < shots.length; i++) {
		expect(told({ do: "view" })[0]).toBe(true);
		seen.add(shot());
	}
	expect(seen.size).toBe(shots.length);
	expect(told({ do: "view", shot: "medium" })[0]).toBe(true);
	expect(shot()).toBe("medium");
	expect(told({ do: "view", shot: "moon" })[0]).toBe(false);
	expect(shot()).toBe("medium");
	expect(told({ do: "leave" })[0]).toBe(true);
	expect(shot()).toBe(own);
	show.dispose();

	const empty = theatre(registered).show;
	for (const order of [
		{ do: "begin" },
		{ do: "again" },
		{ do: "scene", to: "next" },
		{ do: "view" },
	])
		expect(empty.obey(orderForm.parse(order), 0)).toBe(false);
	for (const order of [{ do: "sing" }, { do: "scene" }, { do: "stop", at: 3 }])
		expect(orderForm.safeParse(order).success).toBe(false);
});

test("what is in a thing is drawn once that opens, up on the table where it lies", async () => {
	const { show, stages, log } = theatre(registered);
	await show.put(judged(houseWork()), 0);
	// (All of it was got ready.)
	expect(log).toContain("prepare 4");
	const on = (name: string) =>
		stages[0]!.actors.children.find((it) => it.name === name)!;
	const place = (name: string) =>
		new Vector3().setFromMatrixPosition(on(name).matrix).toArray();
	show.draw(1);
	expect([on("baby").visible, on("peach").userData.open]).toEqual([false, 0]);
	const [x, z] = registered.stages.house!.marks.table!.spot;
	const ground = x / 10 + z;
	expect(place("peach")).toEqual([x, expect.closeTo(ground + 0.9, 9), z]);
	const { to } = when("e2");
	show.draw(to);
	expect([on("baby").visible, on("peach").userData.open]).toEqual([true, 1]);
	expect(place("baby")).toEqual([x, expect.closeTo(ground + 0.95, 9), z]);
	show.draw(1);
	expect([on("baby").visible, on("peach").userData.open]).toEqual([false, 0]);
});
