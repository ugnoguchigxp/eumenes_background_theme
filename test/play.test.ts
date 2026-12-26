import { expect, test } from "bun:test";
import {
	check,
	lulls,
	sceneAt,
	tableAt,
	timetables,
	type Fault,
	type Judgement,
	type Scene,
	type Timetable,
} from "../src/play";
import { stepAt, walked } from "../src/play/ways";
import momotaro from "../scripts/play/momotaro-river.json";
import { registered as everything } from "../scripts/play/registered";
import kept from "./play.kept.json";
import {
	beat,
	bodies,
	body,
	peachWork,
	registered,
	twoScenes,
	type LooseScene,
	type Raw,
} from "./play.fixture";

/** The work of the peach with something about its first scene changed. */
const changed = (change: (scene: LooseScene, work: Raw) => void) => {
	const work = peachWork();
	change(work.scenes[0]!, work);
	return work;
};
const judged = (raw: unknown, names = registered): Judgement => {
	const all = check(raw, names);
	if (!all.work) throw new Error(all.faults[0]!.why);
	return all;
};
const faultsOf = (raw: unknown, names = registered) => check(raw, names).faults;
const fine = (raw: unknown) => {
	const all = judged(raw);
	expect(all.faults).toEqual([]);
	return all;
};
const played = (raw: unknown = peachWork()) =>
	timetables(fine(raw), registered, { bodies });
/** The scene of a work's second, whichever of its tables that is in. */
const seen = (tables: readonly Timetable[], second: number) =>
	sceneAt(tableAt(tables, second)!, second);
const endOf = (tables: readonly Timetable[]) => tables.at(-1)!.to;
const eventsOf = (tables: readonly Timetable[]) =>
	Object.fromEntries(
		tables.flatMap(({ events }) => events).map((event) => [event.id, event]),
	);
/** Two scenes as text, to be the same or not. */
const told = ({ people, things, ...rest }: Scene) =>
	JSON.stringify([[...people], [...things], rest]);
const she = (scene: Scene) => scene.people.get("grandmother")!;
const gap = (a: readonly [number, number], b: readonly [number, number]) =>
	Math.hypot(a[0] - b[0], a[1] - b[1]);
/** What a fault is about and how it is told, without the names of its sentence. */
const short = ({ step, of, why, may }: Fault) => ({
	step,
	...(of && { of }),
	why,
	...(may && { may }),
});

const again = { id: "e8", do: "pickUp", who: "grandmother", what: "peach" };
const broken: Record<string, (scene: LooseScene, work: Raw) => void> = {
	"says not who": ({ beats }) => delete beats[1]!.events[0]!.who,
	"an act there is not": ({ beats }) => (beats[1]!.events[0]!.do = "fly"),
	"seconds of its own": ({ beats }) => (beats[1]!.events[0]!.seconds = 3),
	"a prop there is not": (_, { props }) => (props[0]!.prop = "plum"),
	"a mark there is not": ({ beats }) => (beats[1]!.events[0]!.to = "bridge"),
	"what every object has": (scene) =>
		(scene.begins = { at: { grandmother: "constructor", peach: "upstream" } }),
	"puts down what she has not": ({ beats }) =>
		(beats[2]!.events[0]!.do = "putDown"),
	"picks up with full hands": ({ beats }) => beats.push(beat("b5", again)),
	"two walks at once": ({ beats }) =>
		beats[1]!.events.push({ ...beats[1]!.events[0], id: "e9", to: "bank" }),
	"out of reach": ({ beats }) => beats.splice(1, 1),
	"no way there": ({ beats }) =>
		beats.splice(1, 9, beat("b2", { ...beats[1]!.events[0], to: "upstream" })),
	"drifts from elsewhere": (scene) =>
		(scene.begins = { at: { grandmother: "washing-place", peach: "bank" } }),
};
/** Where, of the parts that a work now has, a fault is that was once told without a place. */
const places: Record<string, string> = {
	"a prop there is not": "peach",
	"what every object has": "river",
};
type Old = { step: number; event?: string; why: string; may?: string[] };
test.each(Object.entries(broken))(
	"a work is stopped at the step and the place it always was: %s",
	(what, change) => {
		const [old] = (kept.faults as Record<string, Old[]>)[what]!;
		const faults = faultsOf(changed(change));
		expect(faults).toHaveLength(1);
		const [fault] = faults;
		expect(fault!.step).toBe(old!.step as 1);
		if (old!.step === 1) return;
		expect(short(fault!)).toEqual({
			step: old!.step as 1,
			of: old!.event ?? places[what]!,
			why: old!.why,
			...(old!.may && { may: old!.may }),
		});
	},
);

test("what happens is when and where it always was", () => {
	const tables = played();
	const { events, seconds, scenes } = kept;
	expect(endOf(tables)).toBeCloseTo(seconds, 5);
	for (const { id, from, to } of events) {
		const now = eventsOf(tables)[id]!;
		expect(now.from).toBeCloseTo(from, 5);
		expect(now.to).toBeCloseTo(to, 5);
	}
	const near = (value: unknown): unknown =>
		typeof value === "number"
			? expect.closeTo(value, 4)
			: Array.isArray(value)
				? value.map(near)
				: value && typeof value === "object"
					? Object.fromEntries(
							Object.entries(value).map(([key, it]) => [key, near(it)]),
						)
					: value;
	for (const { t, her, peach, shot } of scenes) {
		const now = seen(tables, t);
		expect(she(now)).toMatchObject(near(her) as object);
		expect(now.things.get("peach")).toEqual(near(peach) as never);
		expect(now.shot).toBe(shot);
	}
});

test("only a wrong prop needs the plans of alternatives", () => {
	let reads = 0;
	const names = {
		...registered,
		props: {
			...registered.props,
			get spare() {
				reads++;
				return registered.props.stone!;
			},
		},
	};
	expect(faultsOf(peachWork(), names)).toEqual([]);
	expect(reads).toBe(0);
	const missing = changed((_, { props }) => (props[0]!.prop = "plum"));
	expect(faultsOf(missing, names)[0]!.may).toContain("spare");
	expect(reads).toBe(1);
});

test("what is wrong with a name says which would do", () => {
	const faults = faultsOf(
		changed(({ beats }) => (beats[3]!.events[1]!.shot = "close")),
	);
	expect(faults).toEqual([
		{
			step: 2,
			of: "e7",
			kind: "missing",
			names: ["shot", "close"],
			why: "no such shot: close",
			may: ["wide", "medium", "above"],
		},
	]);
});

test("two parts of a work are never called the same, and none as a mark", () => {
	const twice = changed(({ beats }) => (beats[1]!.events[0]!.id = "peach"));
	expect(check(twice, registered)).toMatchObject({
		faults: [{ step: 1, why: "two are called peach" }],
	});
	const mark = JSON.parse(
		JSON.stringify(peachWork()).replaceAll('"peach"', '"bank"'),
	);
	expect(judged(mark)).toMatchObject({
		faults: [{ step: 2, of: "bank", kind: "likeAMark" }],
		scenes: [{ plays: 0 }],
	});
});

test("what is asked of a person is judged by whoever makes people", () => {
	const young = changed((_, { cast }) => (cast[0]!.person.age = 6));
	expect(faultsOf(young)).toEqual([]);
	expect(judged(young, everything)).toMatchObject({
		faults: [
			{
				step: 2,
				of: "grandmother",
				why: "the person of grandmother: cannot have age 6",
				may: ["18"],
			},
		],
		scenes: [{ plays: 0 }],
	});
	// What the acting could not keep to, and what nobody knows though there is nothing in it.
	const odd = changed((_, { cast }) =>
		Object.assign(cast[0]!.person, { pose: "pocket", dance: {} }),
	);
	expect(faultsOf(odd, everything).map(({ why }) => why)).toEqual([
		'the person of grandmother: cannot have pose "pocket"',
		"the person of grandmother: cannot have dance {}",
	]);
});

test("a scene is played up to the first beat that cannot be, and told of beyond it", () => {
	const work = twoScenes();
	const [river] = work.scenes;
	river!.beats.splice(1, 1);
	const all = judged(work);
	expect(all.faults.map(({ of }) => of)).toEqual(["e5"]);
	expect(all.scenes.map(({ plays }) => plays)).toEqual([1, 2]);
	const [first, second] = timetables(all, registered, { bodies });
	expect(first!.events.map(({ id }) => id)).toEqual(["e1", "e2", "e3"]);
	// The scene after it begins as this one would have ended.
	expect(second!.from).toBe(first!.to);
	expect(she(sceneAt(second!, second!.from)).holds).toBe("peach");
	// After a name that nobody has, nothing can be told: not even how the next scene begins.
	river!.beats[1]!.events[0]!.what = "plum";
	const lost = judged(work);
	expect(lost.faults.map(({ of, step }) => [of, step])).toEqual([["e5", 2]]);
	expect(lost.scenes.map(({ plays }) => plays)).toEqual([1, 0]);
	expect(lost.scenes[1]!.opening).toBeUndefined();
	expect(timetables(lost, registered, { bodies })).toHaveLength(1);
});

test("words that are not written yet are told of, and nothing else is wrong with them", () => {
	const all = judged(changed(({ beats }) => (beats[3]!.events[0]!.text = " ")));
	expect(all.faults.map(({ step, of, kind }) => [step, of, kind])).toEqual([
		[3, "e6", "unwritten"],
	]);
	expect(all.scenes[0]!.plays).toBe(3);
});

test("an empty work has no fault and no scene, and an empty scene is seen for a moment", () => {
	const work = { ...peachWork(), cast: [], props: [], scenes: [] };
	expect(played(work)).toEqual([]);
	const still = changed((scene) => (scene.beats = []));
	const [table] = played(still);
	expect(table!.to).toBeGreaterThan(0.5);
	expect(she(sceneAt(table!, 0)).at).toEqual([2, 1]);
});

test("whoever is to pick up what lies elsewhere may be sent there first", () => {
	const work = changed(({ beats }) => beats.splice(1, 1));
	expect(faultsOf(work)[0]!.fix).toEqual([
		{
			op: "addBeat",
			to: "river",
			beat: { events: [{ do: "walk", who: "grandmother", to: "shallows" }] },
			place: { after: "b1" },
		},
	]);
	// Not where somebody stands already, nor where no way leads.
	for (const at of ["shallows", "washing-place"]) {
		const two = changed((scene, { cast }) => {
			cast.push({ id: "grandfather", name: "", person: {} });
			scene.begins = {
				at: {
					grandmother: at === "shallows" ? "washing-place" : "shallows",
					grandfather: at,
					peach: at === "shallows" ? "upstream" : "bank",
				},
			};
			scene.beats =
				at === "shallows"
					? [scene.beats[0]!, scene.beats[2]!]
					: [scene.beats[2]!];
		});
		const fix = faultsOf(two).find(({ of }) => of === "e5")!.fix;
		expect(Boolean(fix)).toBe(at !== "shallows");
	}
});

test("what begins together is judged by how things stood before", () => {
	// The peach is still upstream when the beat begins, whatever comes of it by the end.
	const early = changed((scene) => {
		const [walk, drift] = [
			scene.beats[1]!.events[0]!,
			scene.beats[0]!.events[1]!,
		];
		scene.beats = [beat("b1", walk, drift, again)];
	});
	expect(faultsOf(early)[0]).toMatchObject({
		step: 3,
		of: "e8",
		why: "the body of grandmother is busy with e4 at once",
	});
	const both = changed((scene) => {
		scene.beats = [beat("b1", scene.beats[0]!.events[1]!, again)];
	});
	expect(faultsOf(both)[0]).toMatchObject({
		step: 3,
		of: "e8",
		why: "peach is busy with e2 at once",
	});
});

test("nobody walks through anybody", () => {
	const he = { id: "grandfather", name: "", person: {} };
	const two = (at: string, ...beats: object[][]) =>
		faultsOf(
			changed((scene, { cast }) => {
				cast.push(he);
				Object.assign((scene.begins as { at: object }).at, {
					grandfather: at,
				});
				let id = 0;
				scene.beats = beats.map((walks, i) =>
					beat(
						`b${i}`,
						...walks.map((walk) => ({ id: `w${id++}`, do: "walk", ...walk })),
					),
				);
			}),
		);
	// She stands at the washing place, by which the way from the bank goes down to the water.
	expect(
		two("bank", [{ who: "grandfather", to: "shallows" }]).map(short),
	).toEqual([
		{
			step: 4,
			of: "w0",
			why: "grandmother stands at washing-place, which grandfather has to walk past",
		},
	]);
	const down = { who: "grandmother", to: "shallows" };
	const up = { who: "grandmother", to: "bank" };
	const comes = { who: "grandfather", to: "washing-place" };
	// Towards each other, one after the other, and all the same way, they may.
	expect(two("bank", [comes, up])).toEqual([]);
	expect(two("bank", [comes, down])).toEqual([]);
	const wading = changed(
		(scene) =>
			(scene.begins = { at: { grandmother: "upstream", peach: "upstream" } }),
	);
	expect(faultsOf(wading).map(short)[0]).toEqual({
		step: 4,
		of: "river",
		why: "grandmother cannot be at upstream",
		may: ["bank", "washing-place", "shallows"],
	});
});

test("a mark has room for one person and one thing", () => {
	const two = changed((scene, { cast, props }) => {
		cast.push({ ...cast[0]!, id: "grandfather" });
		props.push({ id: "slab", name: "", prop: "stone" });
		Object.assign((scene.begins as { at: object }).at, {
			grandfather: "shallows",
			slab: "shallows",
		});
	});
	expect(faultsOf(two).map(({ step, of }) => [step, of])).toEqual([
		[4, "e2"],
		[4, "e4"],
	]);
	const gone = changed(({ beats }) =>
		beats.push(
			beat("b5", { id: "e8", do: "walk", who: "grandmother", to: "bank" }),
		),
	);
	expect(faultsOf(gone)).toEqual([]);
});

test("a prop is had to do only what it can", () => {
	const stone = changed((_, { props }) => (props[0]!.prop = "stone"));
	expect(faultsOf(stone)).toMatchObject([
		{ step: 3, of: "e2", may: [] },
		{ step: 3, of: "e5", may: [] },
	]);
});

test("beats follow one another, and what is in one begins together", () => {
	const tables = played();
	const at = eventsOf(tables);
	expect([at.e2!.from, at.e3!.from]).toEqual([0, 0]);
	expect(at.e4!.from).toBe(Math.max(at.e1!.to, at.e2!.to, at.e3!.to));
	expect(at.e5!.from).toBe(at.e4!.to);
	expect(at.e7!.from).toBe(at.e6!.from);
	expect(at.e7!.beat).toBe("b4");
	expect(endOf(tables)).toBe(at.e6!.to);
});

test("a scene goes on from the one before it: places, hands, eyes and seconds", () => {
	const tables = played(twoScenes());
	const [river, home] = tables;
	expect(home!.from).toBe(river!.to);
	const [end, start] = [
		sceneAt(river!, river!.to),
		sceneAt(home!, home!.from),
	].map((scene) => {
		const { at, yaw, holds, looks } = she(scene);
		const peach = scene.things.get("peach");
		return { at, yaw, holds, looks: looks!.at, how: looks!.how, peach };
	});
	expect(start).toEqual({ ...end!, yaw: expect.closeTo(end!.yaw, 9) });
	expect(start).toMatchObject({ holds: "peach", looks: "peach", how: 1 });
	expect(seen(tables, home!.from)).toEqual(sceneAt(home!, home!.from));
	const last = seen(tables, endOf(tables));
	expect(last.things.get("peach")).toMatchObject({ at: [8, 5] });
	// How it is seen begins anew with each scene.
	expect(sceneAt(river!, river!.to).shot).toBe("medium");
	expect(sceneAt(home!, home!.from).shot).toBe("wide");
});

test("a scene may put all elsewhere, and leave some out", () => {
	const work = twoScenes();
	const [, home] = work.scenes;
	work.cast.push({ id: "grandfather", name: "", person: {} });
	// She comes with what she still held; he has not been there before.
	home!.begins = { at: { grandmother: "washing-place", grandfather: "bank" } };
	home!.beats = [
		beat("b5", { id: "e8", do: "putDown", who: "grandmother", what: "peach" }),
		beat("b6", { id: "e9", do: "look", who: "grandfather", at: "peach" }),
	];
	const all = { ...bodies, grandfather: body };
	const tables = timetables(fine(work), registered, { bodies: all });
	const [river, second] = tables;
	expect([...river!.people.keys()]).toEqual(["grandmother"]);
	const first = sceneAt(second!, second!.from);
	expect([...first.people.keys()]).toEqual(["grandmother", "grandfather"]);
	expect(she(first).holds).toBe("peach");
	// Laid somewhere by name, it is no longer in her hands.
	home!.begins.at.peach = "bank";
	expect(faultsOf(work)).toMatchObject([{ of: "e8", kind: "notHeld" }]);
	// And who is not in a scene can do nothing in it.
	home!.begins = { at: { grandmother: "bank" } };
	expect(faultsOf(work).map(({ of, kind }) => [of, kind])).toEqual([
		["e9", "away"],
	]);
	home!.begins = { at: { nobody: "bank", grandmother: "moon" } };
	expect(
		faultsOf(work)
			.filter(({ of }) => of === "home")
			.map(({ names }) => names),
	).toEqual([
		["person or thing", "nobody"],
		["mark", "moon"],
	]);
});

test("a scene goes on from another only if there is one on the same stage", () => {
	const first = changed((scene) => (scene.begins = "as-left"));
	expect(judged(first)).toMatchObject({
		faults: [{ step: 3, of: "river", kind: "nothingBefore" }],
		scenes: [{ plays: 0 }],
	});
	const work = twoScenes();
	work.scenes[1]!.stage = "other-bank";
	const { "river-bank": bank } = registered.stages;
	const names = {
		...registered,
		stages: { "river-bank": bank!, "other-bank": bank! },
	};
	expect(faultsOf(work, names)).toMatchObject([
		{ step: 3, of: "home", kind: "elsewhere" },
	]);
	work.scenes[1]!.stage = "moon";
	expect(faultsOf(work, names)).toMatchObject([
		{ step: 2, of: "home", why: "no such stage: moon" },
	]);
});

test("a scene is the same whatever was asked for before it", () => {
	const tables = played(twoScenes());
	const times = Array.from(
		{ length: Math.ceil(endOf(tables) * 10) + 1 },
		(_, i) => i / 10,
	);
	const inOrder = times.map((t) => told(seen(tables, t)));
	const mixed = times
		.map((_, i) => i)
		.toSorted((a, b) => ((a * 7919) % 1009) - ((b * 7919) % 1009));
	for (const i of mixed)
		expect(told(seen(tables, times[i]!))).toBe(inOrder[i]!);
	expect(new Set(inOrder).size).toBeGreaterThan(100);
	// And other timetables of the same work are the same.
	expect(told(seen(played(twoScenes()), 9.3))).toBe(told(seen(tables, 9.3)));
});

test("the peach floats down, is picked up once, and stays with her as she goes", () => {
	const tables = played(twoScenes());
	const at = eventsOf(tables);
	const peach = (t: number) => seen(tables, t).things.get("peach")!;
	const marks = registered.stages["river-bank"]!.marks;
	expect(peach(0)).toMatchObject({ at: marks.upstream!.spot, afloat: true });
	const [lift, down] = [at.e5!, at.e9!];
	const has = lift.from + body.lifting * body.grasp;
	// (It has turned to her on its way, and comes to rest without a jerk.)
	const { yaw } = she(seen(tables, lift.from));
	const lies = { at: marks.shallows!.spot, yaw, afloat: true };
	expect(peach(at.e2!.to - 1e-6)).toMatchObject({
		yaw: expect.closeTo(yaw, 5),
	});
	expect(peach(has - 0.01)).toEqual(lies);
	expect(she(seen(tables, has)).lift).toMatchObject({
		what: "peach",
		how: expect.closeTo(body.grasp, 6),
		grasp: expect.closeTo(body.grasp, 6),
		lies,
	});
	expect(peach(has + 0.01)).toEqual({ by: "grandmother" });
	expect(she(seen(tables, down.from)).holds).toBe("peach");
	const last = seen(tables, endOf(tables));
	expect(last.things.get("peach")).toEqual({
		at: marks.bank!.spot,
		yaw: expect.closeTo(she(last).yaw, 6),
		afloat: false,
	});
	expect(she(last).holds).toBeUndefined();
	// It changes hands twice, however finely one looks.
	let changes = 0;
	for (let t = 0; t < endOf(tables); t += 1 / 60)
		if ("by" in peach(t) !== "by" in peach(t + 1 / 60)) changes++;
	expect(changes).toBe(2);
});

test("nobody jumps, or turns or goes faster than they can", () => {
	const tables = played(twoScenes());
	const each = 1 / 60;
	for (let t = 0; t < endOf(tables); t += each) {
		const [a, b] = [she(seen(tables, t)), she(seen(tables, t + each))];
		expect(gap(a.at, b.at)).toBeLessThan(body.speed * each + 1e-6);
		expect(Math.abs(a.yaw - b.yaw)).toBeLessThan(body.turning * each + 1e-6);
		expect(Math.abs((a.walk?.pace ?? 0) - (b.walk?.pace ?? 0))).toBeLessThan(
			body.quickening * each + 1e-6,
		);
	}
});

test("a walk and a stream may be slower or faster than usual", () => {
	const long = (pace?: string) => {
		const { e2, e4 } = eventsOf(
			played(
				changed(({ beats }) => {
					if (!pace) return;
					beats[0]!.events[1]!.pace = pace;
					beats[1]!.events[0]!.pace = pace;
				}),
			),
		);
		return [e2!.to - e2!.from, e4!.to - e4!.from] as const;
	};
	const [slow, usual, fast] = ["slow", "usual", "fast"].map(long);
	expect(usual).toEqual(long());
	for (const i of [0, 1] as const) {
		expect(slow![i]).toBeGreaterThan(usual![i] * 1.1);
		expect(fast![i]).toBeLessThan(usual![i] * 0.95);
	}
});

test("a way with sharp corners is walked without a jump, and to its end", () => {
	const line = [
		[0, 0],
		[4, 0],
		[4, 0.3],
		[0, 0.3],
		[0, 5],
	] as const;
	const steps = walked(line, 2, 0, Math.PI, body);
	const end = steps.at(-1)!;
	expect(end.at).toEqual([0, 5]);
	expect(Math.cos(end.yaw)).toBeCloseTo(-1);
	for (let t = 2; t < end.when; t += 0.01) {
		const [a, b] = [stepAt(steps, t), stepAt(steps, t + 0.01)];
		expect(gap(a.at, b.at)).toBeLessThan(0.0096);
		expect(Math.abs(a.yaw - b.yaw)).toBeLessThan(0.0251);
	}
	expect(steps.every(({ when }) => Number.isFinite(when))).toBe(true);
	// However short the way is, it is gone in a time.
	const short = walked(
		[
			[0, 0],
			[0, 0.02],
		],
		0,
		0,
		0,
		body,
	);
	expect(short.at(-1)).toMatchObject({ at: [0, 0.02], pace: 0 });
	expect(short.at(-1)!.when).toBeLessThan(1);
	// Who is there already only turns.
	expect(walked([[1, 1]], 0, 0, 1, body)).toMatchObject([
		{ when: 0, yaw: 0 },
		{ when: 1 / body.turning, at: [1, 1], yaw: 1, gone: 0 },
	]);
});

test("a time before the beginning, after the end, or none", () => {
	const tables = played();
	const [table] = tables;
	expect(told(seen(tables, -5))).toBe(told(sceneAt(table!, 0)));
	expect(told(seen(tables, 1e9))).toBe(told(sceneAt(table!, table!.to)));
	expect(() => sceneAt(table!, Number.NaN)).toThrow(RangeError);
	expect(tableAt([], 3)).toBeUndefined();
});

test("words take as long as a voice says they do, and a lull is told of", () => {
	const work = fine(peachWork());
	const saying = () => 1;
	const tables = timetables(work, registered, { bodies, saying });
	expect(tables[0]!.words.map(({ from, to }) => to - from)).toEqual([1, 1]);
	const { from, to } = eventsOf(tables).e2!;
	expect(lulls(tables, 4)).toEqual([{ from: from + 1, to }]);
	expect(lulls(tables)).toEqual([]);
	expect(() =>
		timetables(work, registered, { bodies, saying: () => Number.NaN }),
	).toThrow(RangeError);
	expect(() => timetables(work, registered, { bodies: {} })).toThrow(
		"no such body: grandmother",
	);
});

test("the peach's work can be played with what is registered, and is short", () => {
	const all = judged(momotaro, everything);
	expect(all.faults).toEqual([]);
	expect(JSON.stringify(momotaro).length).toBeLessThan(4096);
	const tables = timetables(all, everything, { bodies });
	expect(tables).toHaveLength(2);
	expect(lulls(tables)).toEqual([]);
	// The river takes about as long as it is told of.
	const { from, to } = eventsOf(tables).e2!;
	expect(to - from).toBeWithin(5, 8);
});

test("a name of the wrong kind is no such thing, and one of the right kind that is elsewhere is not in this scene", () => {
	const work = peachWork();
	work.cast.push({ id: "grandfather", name: "", person: {} });
	const [river] = work.scenes;
	river!.beats = [
		beat("b1", { id: "e1", do: "say", who: "peach", text: "桃。" }),
		beat("b2", {
			id: "e2",
			do: "pickUp",
			who: "grandmother",
			what: "grandmother",
		}),
		beat("b3", { id: "e3", do: "walk", who: "grandmother", to: "grandmother" }),
		beat("b4", { id: "e4", do: "say", who: "grandfather", text: "やあ。" }),
		beat("b5", { id: "e5", do: "look", who: "grandmother", at: "grandfather" }),
	];
	const why = new Map(
		check(work, registered).faults.map(({ of, why }) => [of, why]),
	);
	expect(["e1", "e2", "e3", "e4", "e5"].map((id) => why.get(id))).toEqual([
		"no such person: peach",
		"no such thing: grandmother",
		"no such mark or thing: grandmother",
		"grandfather is not in this scene",
		"grandfather is not in this scene",
	]);
});

test("no more is asked of one person than anybody could mean", () => {
	const asking = (person: unknown) => {
		const work = peachWork();
		work.cast[0]!.person = person as never;
		return check(work, registered).faults.filter(({ step }) => step === 1);
	};
	expect(asking({ hair: { kind: "bun" }, mood: { joy: 1 } })).toEqual([]);
	let deep: unknown = 1;
	for (let i = 0; i < 100_000; i++) deep = { a: deep };
	for (const much of [deep, { note: "あ".repeat(4000) }])
		expect(asking(much)).toEqual([
			expect.objectContaining({
				why: expect.stringContaining("too much is asked of one person"),
			}),
		]);
});
