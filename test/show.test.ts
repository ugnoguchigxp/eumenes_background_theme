import { expect, test } from "bun:test";
import { Vector3, type Object3D } from "three";
import {
	check,
	sceneAt,
	sceneFrom,
	timetables,
	type Judgement,
	type Timetable,
} from "../src/play";
import {
	createSubtitles,
	type Around,
	type ShowPreparation,
	type StageDrawn,
} from "../src/player";
import { createClock } from "../src/player/clock";
import { createView } from "../src/player/view";
import {
	beat,
	bodies,
	body,
	peachWork,
	registered,
	twoScenes,
} from "./play.fixture";
import { theatre } from "./show.fixture";

const bank = registered.stages["river-bank"]!;
const judged = (raw: unknown): Judgement => {
	const all = check(raw, registered);
	if (!all.work) throw new Error(all.faults[0]!.why);
	return all;
};
const tablesOf = (raw: unknown) =>
	timetables(judged(raw), registered, {
		bodies: { ...bodies, grandfather: body },
	});
const tables = tablesOf(peachWork());
const { to: end } = tables[0]!;
const whenIn = (tables: readonly Timetable[], id: string) =>
	tables.flatMap(({ events }) => events).find((event) => event.id === id)!;
const when = (id: string) => whenIn(tables, id);

test("the clock goes on, stops, and stays at the end", () => {
	const clock = createClock(tables);
	expect(clock.seconds()).toBe(end);
	expect([clock.at(100), clock.playing(100)]).toEqual([0, false]);
	const { from, to } = when("e4");
	clock.to(from, 100);
	expect(clock.at(150)).toBe(from);
	clock.play(200);
	// To be asked, or told to play again, changes nothing; nor does a time before it was set going.
	expect(clock.at(201)).toBe(from + 1);
	clock.play(201.5);
	expect(clock.at(202)).toBe(from + 2);
	expect(clock.at(199)).toBe(from);
	clock.stop(201);
	expect([clock.at(900), clock.playing(900)]).toEqual([from + 1, false]);
	// Nobody was speaking: on from the same place.
	clock.play(1000);
	expect(clock.at(1000)).toBe(from + 1);
	expect(from + 1).toBeLessThan(to);
	expect(clock.at(1e6)).toBe(end);
	expect(clock.playing(1e6)).toBe(false);
	clock.play(1e6);
	expect(clock.at(2e6)).toBe(end);
	clock.to(-3, 2e6);
	expect([clock.at(3e6), clock.playing(3e6)]).toEqual([0, false]);
	expect(() => clock.to(Number.NaN, 0)).toThrow(RangeError);
	expect(createClock([]).seconds()).toBe(0);
});

test("stopped in the middle of words, it resumes at the beginning of their beat", () => {
	const clock = createClock(tables);
	const { from, to } = when("e6");
	for (const [stopped, resumed] of [
		[from + 1, from],
		[to - 0.01, from],
		[from, from],
		// The words of the first beat are over, though the peach still drifts.
		[when("e1").to, when("e1").to],
		[1, 0],
	] as const) {
		clock.to(stopped, 10);
		clock.play(10);
		clock.stop(10);
		clock.play(20);
		expect(clock.at(20)).toBeCloseTo(resumed, 9);
		clock.stop(20);
	}
	expect(when("e7").from).toBe(from);
});

test("a second gone to while it plays is played on from; an event once more, from its beginning", () => {
	const clock = createClock(tables);
	clock.play(0);
	clock.to(1, 5);
	expect(clock.at(5.5)).toBe(1.5);
	clock.again("e5", 6);
	expect(clock.at(6)).toBe(when("e5").from);
	expect(clock.playing(6)).toBe(true);
	clock.stop(7);
	clock.again("e4", 8);
	expect([clock.at(9), clock.playing(9)]).toEqual([when("e4").from, false]);
	expect(() => clock.again("e99", 9)).toThrow("no such event: e99");
	// From the end it goes back, but stands there until it is set going.
	clock.play(9);
	clock.again("e1", 1e6);
	expect([clock.at(2e6), clock.playing(2e6)]).toEqual([0, false]);
});

test("when the work changes, the clock stays with the event it was at", () => {
	const clock = createClock(tables);
	clock.to(when("e5").from + 0.5, 0);
	const longer = peachWork();
	longer.scenes[0]!.beats.unshift(
		beat("b0", { id: "e0", do: "wait", long: "long" }),
	);
	const later = tablesOf(longer);
	expect(whenIn(later, "e5").from).toBeCloseTo(when("e5").from + 2.5, 9);
	clock.change(later, 0);
	expect(clock.at(9)).toBeCloseTo(whenIn(later, "e5").from + 0.5, 9);
	expect(clock.playing(9)).toBe(false);
	// What is no longer there leaves it at the second it was at, or at the last there is.
	const shorter = peachWork();
	shorter.scenes[0]!.beats.splice(1);
	clock.change(tablesOf(shorter), 0);
	expect(clock.at(9)).toBe(tablesOf(shorter)[0]!.to);
	clock.change([], 0);
	expect(clock.at(9)).toBe(0);
});

test("of what began together, the clock is at what is still going on", () => {
	const clock = createClock(tables);
	clock.to(2, 0);
	// (The glance at the peach is over, and written after what is told.)
	expect(when("e3").to).toBeLessThan(2);
	expect(when("e1").to).toBeGreaterThan(2);
	clock.change(tables, 0);
	expect(clock.at(9)).toBe(2);
});

test("it goes slower or faster from where it is, whatever is done to it", () => {
	const clock = createClock(tables);
	expect(clock.speed()).toBe(1);
	clock.play(0);
	clock.hasten(2, 1);
	expect([clock.at(1), clock.at(2.5)]).toEqual([1, 4]);
	clock.hasten(0.5, 2.5);
	expect([clock.at(2.5), clock.at(3.5)]).toEqual([4, 4.5]);
	clock.to(1, 4);
	expect(clock.at(6)).toBe(2);
	clock.change(tables, 6);
	expect(clock.at(8)).toBeCloseTo(3, 9);
	// It does not set it going, and at the end it stays there.
	clock.stop(8);
	clock.hasten(2, 9);
	expect([clock.at(20), clock.playing(20)]).toEqual([clock.at(8), false]);
	clock.again("e4", 20);
	clock.play(20);
	expect(clock.at(21)).toBeCloseTo(when("e4").from + 2, 9);
	expect(clock.at(1e6)).toBe(end);
	for (const speed of [0, -1, Number.NaN, Infinity])
		expect(() => clock.hasten(speed, 0)).toThrow("no speed");
	expect(clock.speed()).toBe(2);
});

test("from any second one gets to the scene after it, and to its beginning or the scene before", () => {
	const scenes = [{ from: 0 }, { from: 10 }, { from: 20 }];
	const ways = (second: number) =>
		([-1, 1] as const).map((by) => sceneFrom(scenes, second, by));
	expect(ways(0)).toEqual([undefined, 10]);
	expect(ways(0.4)).toEqual([0, 10]);
	expect(ways(5)).toEqual([0, 10]);
	// (Whoever presses twice gets further back.)
	expect(ways(10)).toEqual([0, 20]);
	expect(ways(10.8)).toEqual([0, 20]);
	expect(ways(12)).toEqual([10, 20]);
	expect(ways(99)).toEqual([20, undefined]);
	expect(sceneFrom([], 0, 1) ?? sceneFrom([], 0, -1)).toBeUndefined();
});

test("the viewer's view goes before the work's until they give it back", () => {
	const view = createView();
	const { eye, to, fov } = bank.shots.medium;
	expect(view.shotOf({ shot: "wide" }, bank)).toBe("wide");
	view.choose("medium");
	for (const shot of ["wide", "medium", "wide"]) {
		expect(view.shotOf({ shot }, bank)).toBe("medium");
		expect(view.seen({ shot }, bank)).toEqual({ eye, to, fov });
	}
	view.giveBack();
	expect([view.chosen(), view.shotOf({ shot: "wide" }, bank)]).toEqual([
		undefined,
		"wide",
	]);
	// A stage without a shot of the name is seen as the work has it.
	view.choose("constructor");
	expect(view.shotOf({ shot: "wide" }, bank)).toBe("wide");
	expect(() => view.seen({ shot: "none" }, bank)).toThrow("no such shot");
});

test("the viewer's view is for the scene that they chose it in", () => {
	const view = createView();
	view.enter("river");
	view.choose("medium");
	view.enter("river");
	expect(view.chosen()).toBe("medium");
	view.enter("home");
	expect(view.chosen()).toBeUndefined();
	view.enter("river");
	expect(view.chosen()).toBeUndefined();
	view.choose("above");
	view.enter("home");
	view.enter("home");
	expect(view.chosen()).toBe("above");
});

test("subtitles show who says what, and nothing while nobody does", () => {
	const { element, show } = createSubtitles((who) => who.toUpperCase());
	const parts = () =>
		[...element.children].map((it) =>
			(it as HTMLElement).hidden ? null : it.textContent,
		);
	expect(element.hidden).toBe(true);
	show({ who: "ann", text: "<b>Look</b>" });
	expect([element.hidden, ...parts()]).toEqual([false, "ANN", "<b>Look</b>"]);
	show({ text: "Then" });
	expect(parts()).toEqual([null, "Then"]);
	show(undefined);
	expect(element.hidden).toBe(true);
});

async function playing(raw: unknown = peachWork()) {
	const all = theatre(registered);
	await all.show.put(judged(raw), 0);
	all.stood.length = 0;
	return all;
}
const names = (objects: readonly Object3D[]) => objects.map(({ name }) => name);
/** Where the middle of the peach is on the stage. */
const peachOn = (stage: StageDrawn) =>
	stage.actors.children.find(({ name }) => name === "peach")!.matrix;

test("a scene is handed to those who draw it, and the picture taken from the view", async () => {
	const { show, stood, drawn, on, log } = await playing();
	expect(log).toEqual(["stage 12", "person 72", "peach", "prepare 2"]);
	expect(show.tables()).toEqual(tables);
	const { scene, shot, table } = show.draw(3)!;
	expect(scene).toEqual(sceneAt(tables[0]!, 3));
	expect([shot, table.scene]).toEqual(["wide", "river"]);
	expect(stood[0]).toMatchObject({
		now: scene.people.get("grandmother")!,
		second: 3,
	});
	expect(names(on[0]!)).toEqual(["72", "peach"]);
	const { wide, medium } = bank.shots;
	expect(drawn[0]).toMatchObject({
		from: { eye: wide.eye },
		second: 3,
		hour: { time: "morning", weather: "clear" },
	});
	show.view.choose("medium");
	expect(show.draw(3)!.shot).toBe("medium");
	expect(drawn[1]).toMatchObject({ from: { eye: medium.eye }, second: 3 });
	expect(() => show.draw(Number.NaN)).toThrow(RangeError);
	show.dispose();
	expect(log.slice(4)).toEqual([
		"person 72 goes",
		"peach goes",
		"stage 12 goes",
	]);
});

test("a stage is got ready for each weather that it is ever seen in", async () => {
	const work = twoScenes();
	const [river, home] = work.scenes;
	home!.weather = "snow";
	const { show, log } = await playing(work);
	const ready = () => log.filter((it) => it.startsWith("prepare"));
	expect(ready()).toEqual(["prepare 2 snow"]);
	// And once more for one that comes to it, but not for one that it has had.
	river!.weather = "rain";
	await show.put(judged(work), 0);
	expect(ready()).toEqual(["prepare 2 snow", "prepare 2 snow rain"]);
	river!.weather = "snow";
	await show.put(judged(work), 0);
	expect(ready()).toHaveLength(2);
});

test("each scene has its own light and its own people on the one stage", async () => {
	const work = twoScenes();
	work.cast.push({
		id: "grandfather",
		name: "おじいさん",
		person: { age: 80 },
	});
	const [, home] = work.scenes;
	home!.time = "evening";
	home!.begins = { at: { grandfather: "bank" } };
	home!.beats = [
		beat("b5", {
			id: "e8",
			do: "walk",
			who: "grandfather",
			to: "washing-place",
		}),
	];
	const { show, drawn, on, log, stages } = await playing(work);
	expect(stages).toHaveLength(1);
	expect(log.filter((it) => it.startsWith("prepare"))).toEqual(["prepare 3"]);
	const [river, second] = show.tables();
	for (const t of [1, second!.from + 0.5, river!.to - 0.1, second!.to])
		show.draw(t);
	expect(on.map(names)).toEqual([
		["72", "peach"],
		["80"],
		["72", "peach"],
		["80"],
	]);
	expect(drawn.map(({ hour }) => hour.time)).toEqual([
		"morning",
		"evening",
		"morning",
		"evening",
	]);
});

test("snow is told of the steps that have come down by then, whatever was drawn before", async () => {
	const work = twoScenes();
	const [river] = work.scenes;
	const asked: string[] = [];
	const { show, prints } = theatre(
		registered,
		undefined,
		undefined,
		(_, who, way) => {
			asked.push(who);
			// (Where they stood before, each step, and one of them in water.)
			return [0, 0.4, 0.8, 1.2].map((after, i) => ({
				second: way[0]!.when + after,
				at: [i, 0] as const,
				turn: 0,
				left: i % 2 === 0,
				wet: i === 3,
				...(!i && { stood: true as const }),
			}));
		},
	);
	for (const scene of work.scenes) scene.weather = "snow";
	await show.put(judged(work), 0);
	const told = asked.length;
	expect(told).toBeGreaterThan(0);
	const table = show.tables().find(({ scene }) => scene === river!.id)!;
	const walks = [...table.people.values()].flatMap(({ moves }) =>
		moves.flatMap((it) => (it.act === "walk" ? it.steps[0]!.when : [])),
	);
	const end = table.to - 0.1;
	for (const t of [end, table.from, walks[0]! + 0.5, end]) {
		show.draw(t);
		const { all, landed } = prints.at(-1)!;
		expect(all).toHaveLength(3 * walks.length);
		expect(landed).toBe(
			walks.flatMap((from) => [0, 0.4, 0.8].filter((it) => from + it <= t))
				.length,
		);
	}
	// (Worked out once.)
	expect(asked).toHaveLength(told);
	for (const scene of work.scenes) scene.weather = "clear";
	await show.put(judged(work), 0);
	show.draw(end);
	expect(prints.at(-1)).toEqual({ all: [], landed: 0 });
});

test("what the viewer chose stays while the work is changed, and goes with the scene", async () => {
	const { show } = await playing(twoScenes());
	const home = show.tables()[1]!.from;
	show.draw(1);
	show.view.choose("above");
	expect(show.draw(1)!.shot).toBe("above");
	const work = twoScenes();
	work.title = "another";
	await show.put(judged(work), 0);
	expect(show.draw(2)!.shot).toBe("above");
	expect(show.draw(home)!.shot).toBe(show.draw(home)!.scene.shot);
	expect(show.view.chosen()).toBeUndefined();
	expect(show.draw(1)!.shot).toBe("wide");
});

test("when the work changes, only what is new is made and only what is gone goes", async () => {
	const { show, log } = await playing(twoScenes());
	log.length = 0;
	const put = async (change: (work: ReturnType<typeof twoScenes>) => void) => {
		const work = twoScenes();
		change(work);
		await show.put(judged(work), 0);
		return log.splice(0);
	};
	expect(
		await put(({ scenes }) => (scenes[0]!.beats[3]!.events[0]!.text = "おや")),
	).toEqual([]);
	expect(await put(({ scenes }) => (scenes[1]!.time = "night"))).toEqual([]);
	expect(await put(({ cast }) => (cast[0]!.person.age = 50))).toEqual([
		"person 72 goes",
		"person 50",
		"prepare 2",
	]);
	expect(await put((work) => (work.seed = 3))).toEqual([
		"person 50 goes",
		"peach goes",
		"stage 12 goes",
		"stage 3",
		"person 72",
		"peach",
		"prepare 2",
	]);
	expect(await put((work) => (work.scenes = []))).toEqual([
		"person 72 goes",
		"peach goes",
		"stage 3 goes",
	]);
	expect(show.draw(0)).toBeUndefined();
	expect(show.marks()).toEqual([]);
});

test("nothing is drawn before it is ready, and a work that has been replaced is not finished", async () => {
	const { show, log, wait, drawn } = theatre(registered);
	let open = () => {};
	wait.until = new Promise((then) => (open = then));
	const before: ShowPreparation[] = [];
	const after: ShowPreparation[] = [];
	const first = show.put(judged(peachWork()), 0, (ready) => before.push(ready));
	expect(show.draw(0)).toBeUndefined();
	const two = twoScenes();
	two.cast[0]!.person.age = 50;
	const second = show.put(judged(two), 0, (ready) => after.push(ready));
	expect(show.draw(0)).toBeUndefined();
	open();
	await Promise.all([first, second]);
	// One stage, never got ready twice at once: once more for whoever came meanwhile.
	expect(log).toEqual([
		"stage 12",
		"person 72",
		"peach",
		"prepare 2",
		"person 72 goes",
		"person 50",
		"prepare 2",
	]);
	expect(show.draw(0)!.table.scene).toBe("river");
	expect(drawn).toHaveLength(1);
	expect(show.tables()).toHaveLength(2);
	const shots = Object.keys(bank.shots).length;
	const started = {
		phase: "stage" as const,
		stage: "river-bank",
		done: 0,
		total: 1 + shots,
	};
	expect(before).toEqual([started]);
	// Both scenes use the same stage, and only the current work finishes it.
	expect(after.filter(({ phase }) => phase === "stage")).toEqual([
		started,
		{ ...started, done: 1 + shots, shots: { done: shots, total: shots } },
	]);
});

test("a stage is got ready once what lies there has been fetched", async () => {
	const { show, log, wait } = theatre(registered);
	let fetched = () => {};
	wait.fetched = new Promise((then) => (fetched = then));
	const first = show.put(judged(peachWork()), 0);
	await Bun.sleep(1);
	const two = twoScenes();
	two.cast[0]!.person.age = 50;
	const second = show.put(judged(two), 0);
	await Bun.sleep(1);
	expect(log.some((it) => it.startsWith("prepare"))).toBe(false);
	expect(show.draw(0)).toBeUndefined();
	fetched();
	await Promise.all([first, second]);
	// (Once, for the work that is there now.)
	expect(log.filter((it) => it.startsWith("prepare"))).toEqual(["prepare 2"]);
	expect(show.draw(0)).toBeDefined();
});

test("what could not be fetched is made anew for whoever asks next", async () => {
	const { show, log, wait } = theatre(registered);
	const lost = Promise.reject(new Error("404"));
	lost.catch(() => {});
	wait.fetched = lost;
	await expect(show.put(judged(peachWork()), 0)).rejects.toThrow("404");
	expect(show.draw(0)).toBeUndefined();
	delete wait.fetched;
	await show.put(judged(peachWork()), 0);
	expect(log.filter((it) => it.startsWith("peach"))).toEqual([
		"peach",
		"peach goes",
		"peach",
	]);
	expect(show.draw(0)).toBeDefined();
});

test("a stage that goes while something is fetched is not got ready", async () => {
	const { show, log, wait } = theatre(registered);
	let fetched = () => {};
	wait.fetched = new Promise((then) => (fetched = then));
	const put = show.put(judged(peachWork()), 0);
	await Bun.sleep(1);
	show.dispose();
	fetched();
	await put;
	expect(log.some((it) => it.startsWith("prepare"))).toBe(false);
});

test("the marks are told of where they are on the picture", async () => {
	const { show, log } = await playing();
	show.resize(1600, 900, 1);
	expect(log.at(-1)).toBe("size 1600,900,1");
	expect(show.marks()).toEqual([]);
	show.draw(0);
	const marks = new Map(show.marks().map(({ mark, x, y }) => [mark, { x, y }]));
	for (const { x, y } of marks.values()) {
		expect(x).toBeWithin(0, 1);
		expect(y).toBeWithin(0, 1);
	}
	// What lies on the side of +x is on the right, seen from +z.
	expect(marks.get("washing-place")!.x).toBeGreaterThan(
		marks.get("shallows")!.x,
	);
	show.view.choose("above");
	show.draw(0);
	expect(show.marks().map(({ mark }) => mark)).toContain("upstream");
});

test("once the graphics card is lost it tells of it, and draws no more", async () => {
	const { show, log, renderer } = await playing();
	renderer.domElement.dispatchEvent(new Event("webglcontextlost"));
	expect(log.at(-1)).toBe("lost");
	expect(show.draw(1)).toBeUndefined();
});

test("a thing lies on the ground or in the water, and those who are to pick it up are told the same place", async () => {
	const { show, stood, stages } = await playing();
	const [stage] = stages;
	const { at, from } = { at: bank.marks.shallows!.spot, from: when("e5").from };
	const heights = new Set<number>();
	for (let t = from; t < from + body.lifting * body.grasp; t += 0.1) {
		stood.length = 0;
		show.draw(t);
		const { now, around } = stood.at(-1)!;
		expect(around.lying("peach", now.lift!.lies)).toEqual(peachOn(stage!));
		const place = new Vector3().setFromMatrixPosition(peachOn(stage!));
		expect([place.x, place.z]).toEqual([...at]);
		expect(place.y).toBeCloseTo(2.1, 1);
		heights.add(place.y);
	}
	// It bobs, but by the second alone.
	expect(heights.size).toBeGreaterThan(5);
	const { around } = stood[0]!;
	const y = (lies: Parameters<Around["lying"]>[1]) =>
		new Vector3().setFromMatrixPosition(around.lying("peach", lies)).y;
	expect(y({ at: [1, 3], yaw: 0, afloat: false })).toBeCloseTo(3.3, 9);
	// Where the water is not deep enough it lies on the bottom.
	expect(y({ at: [1, 3], yaw: 0, afloat: true })).toBeCloseTo(3.3, 9);
	expect(() =>
		around.lying("plum", { at: [0, 0], yaw: 0, afloat: false }),
	).toThrow("no such thing: plum");
});

test("a thing that is held is where the hands are, and whoever looks at it looks there", async () => {
	const { show, seen, stages } = await playing();
	const { people } = show.draw(end)!.scene;
	const [x, z] = people.get("grandmother")!.at;
	expect(new Vector3().setFromMatrixPosition(peachOn(stages[0]!))).toEqual(
		new Vector3(x, 1, z),
	);
	expect(seen.at(-1)).toEqual(new Vector3(x, 1, z));
});

test("people are looked at in the eyes, and marks where things lie", async () => {
	const { show, stood } = await playing();
	show.draw(0);
	const { now, around } = stood[0]!;
	const [x, z] = now.at;
	expect(around.seen("grandmother").y).toBeCloseTo(x / 10 + z + 1.4, 9);
	expect(around.seen("bank").toArray()).toEqual([8, 5.8, 5]);
	expect(around.seen("shallows").toArray()).toEqual([-2, 2, 0.4]);
	expect(() => around.seen("moon")).toThrow("no such mark: moon");
});

test("playing goes on when the work gets shorter, and what has not begun begins with what is new", () => {
	const later = peachWork();
	later.scenes[0]!.beats.push(
		beat("b8", { id: "e8", do: "wait", long: "long" }),
	);
	const long = createClock(tablesOf(later));
	long.to(whenIn(tablesOf(later), "e8").from + 0.5, 0);
	long.play(0);
	const quick = peachWork();
	quick.scenes[0]!.beats = [beat("b8", { id: "e8", do: "wait", long: "long" })];
	long.change(tablesOf(quick), 0);
	expect([long.at(0), long.playing(0)]).toEqual([expect.closeTo(0.5, 9), true]);

	const waiting = createClock(tables);
	const told = peachWork();
	told.scenes[0]!.beats.unshift(
		beat("b0", { id: "e0", do: "wait", long: "long" }),
	);
	waiting.change(tablesOf(told), 0);
	expect([waiting.at(9), waiting.playing(9)]).toEqual([0, false]);
});

test("a work whose words cannot be timed leaves the one before as it was", async () => {
	let long = 2;
	const { show } = theatre(registered, () => long);
	await show.put(judged(peachWork()), 0);
	const [before, seen] = [show.tables(), show.draw(1)!];
	long = Number.NaN;
	const other = peachWork();
	other.seed = 13;
	expect(show.put(judged(other), 0)).rejects.toThrow();
	expect(show.tables()).toBe(before);
	expect(show.draw(1)).toEqual(seen);
	show.dispose();
});
