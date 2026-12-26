/** How a picture is taken that is none of the stage's own shots as it stands: it goes with whoever walks, looks over a shoulder, has a face alone, or comes nearer. */
import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { grounds } from "../scripts/judge/acting";
import { cameraOf, takenIn } from "../scripts/judge/camera";
import { hiddenIn } from "../scripts/judge/hidden";
import { nameOf, told } from "../scripts/play/japanese";
import { registered } from "../scripts/play/registered";
import {
	type CameraHow,
	check,
	type Event,
	hasRoom,
	headOf,
	sceneAt,
	seesPast,
	type Timetable,
	timetables,
} from "../src/play";
import type { Seen } from "../src/player/drawn";
import { inside, type P } from "../src/algorithms/rooms";
import { filmed } from "../src/player/camera";
import { createView } from "../src/player/view";
import { roomFor } from "../src/stages/rooms/plan";
import { beat, body, type Loose } from "./play.fixture";

const EYES = 1.5;
const [mum, son] = ["mum", "son"];
const cast = [mum, son].map((id) => ({ id, name: id, person: {} }));
const base = (stage: string, at: Loose, beats: Loose[], seen?: "by-rule") => ({
	format: 2,
	title: "撮り方",
	seed: 1,
	cast,
	props: [],
	scenes: [
		{
			id: "s",
			title: "場面",
			stage,
			time: "day",
			begins: { at },
			beats,
			...(seen && { seen }),
		},
	],
});
function played(raw: unknown): Timetable {
	const judged = check(raw, registered);
	if (judged.faults.length || !judged.work)
		throw new Error(judged.faults[0]?.why);
	const [table] = timetables(judged, registered, {
		bodies: { [mum]: body, [son]: body },
	});
	return table!;
}
const whyNot = (raw: unknown) =>
	check(raw, registered).faults.map((it) => it.why);
const planOf = (stage: string) => registered.stages[stage]!;
const groundOf = (stage: string) => {
	const at = grounds[stage as keyof typeof grounds];
	return (x: number, z: number) => at(x, z);
};
const seenAt = (table: Timetable, stage: string, t: number): Seen =>
	createView().seen(sceneAt(table, t), planOf(stage), {
		groundAt: groundOf(stage),
		eyes: () => EYES,
	});
/** Where something is in the picture: from -1 to 1 each way, if it is before the lens. */
function placed({ eye, to, fov }: Seen, at: Vector3) {
	const lens = new PerspectiveCamera(fov, 16 / 9, 0.05, 400);
	lens.position.set(...eye);
	lens.lookAt(...to);
	lens.updateMatrixWorld();
	return at.clone().project(lens);
}
const apart = (a: Seen, b: Seen) =>
	new Vector3(...a.eye).distanceTo(new Vector3(...b.eye));
const shot = (how: CameraHow, on?: string, name?: string): Loose => ({
	id: "c",
	do: "shot",
	how,
	...(on && { on }),
	...(name && { shot: name }),
});

/** On every stage, each way of it that is long enough and whose ends anybody can be at. */
const ways = Object.entries(registered.stages).flatMap(([stage, plan]) =>
	plan.ways.flatMap(({ between: [a, b] }) => {
		const [from, to] = [plan.marks[a]!, plan.marks[b]!];
		const long = Math.hypot(from.at[0] - to.at[0], from.at[1] - to.at[1]);
		return long < 2 ? [] : [[stage, a, b] as const, [stage, b, a] as const];
	}),
);
/** A walk with the picture going along with it, if somebody can go there at all. */
function walked(stage: string, from: string, to: string, seen?: "by-rule") {
	const raw = base(
		stage,
		{ [mum]: from },
		[
			beat("b1", { id: "w", do: "wait", long: "long" }),
			beat(
				"b2",
				{ id: "e", do: "walk", who: mum, to },
				...(seen ? [] : [shot("follow", mum)]),
			),
		],
		seen,
	);
	raw.cast = cast.slice(0, 1);
	return check(raw, registered).faults.length ? undefined : played(raw);
}

test("the picture goes with whoever walks, on every way of every stage: smoothly, and with their head and their knees in it", () => {
	let gone = 0;
	for (const [stage, from, to] of ways) {
		const table = walked(stage, from, to);
		if (!table) continue;
		const cut = table.shots.at(-1)!;
		expect(cut.camera?.how).toBe("follow");
		const groundAt = groundOf(stage);
		let last: Seen | undefined;
		let far = 0;
		for (let t = cut.from + 1e-3; t < table.to; t += 1 / 12) {
			const now = seenAt(table, stage, t);
			const where = `${stage}: ${from} to ${to} at ${(t - cut.from).toFixed(2)}`;
			if (last) {
				far += apart(last, now);
				// (Nobody walks as fast; and it never jumps.)
				expect(apart(last, now), where).toBeLessThan(0.3);
			}
			last = now;
			const [x, z] = sceneAt(table, t).people.get(mum)!.at;
			const ground = groundAt(x, z);
			for (const high of [EYES + 0.15, EYES - 0.9]) {
				const it = placed(now, new Vector3(x, ground + high, z));
				expect(Math.abs(it.x), where).toBeLessThan(1);
				expect(Math.abs(it.y), where).toBeLessThan(1);
				expect(it.z, where).toBeLessThan(1);
			}
			const [ex, ey, ez] = now.eye;
			expect(ey, where).toBeGreaterThan(groundAt(ex, ez) + 0.3);
		}
		if (far > 1) gone++;
	}
	expect(gone).toBeGreaterThan(0.8 * ways.length);
}, 60_000);

test("whoever is come to is in the picture with their head, as somebody gets there, and so is who walks, not behind them: on every stage", () => {
	let found = 0;
	const [cut, headless, behind]: string[][] = [[], [], []];
	for (const [stage, from, to] of ways)
		for (const [a, b] of planOf(stage).reach ?? []) {
			const beside = a === to ? b : b === to ? a : undefined;
			if (!beside || beside === from) continue;
			const raw = base(stage, { [mum]: from, [son]: beside }, [
				beat("b1", { id: "e", do: "walk", who: mum, to }, shot("follow", mum)),
			]);
			if (check(raw, registered).faults.length) continue;
			const table = played(raw);
			const [x, z] = planOf(stage).marks[beside]!.at;
			const ground = groundOf(stage)(x, z);
			found++;
			let last: Seen | undefined;
			let hidden = 0;
			for (let t = Math.max(0.01, table.to - 5); t < table.to; t += 1 / 8) {
				const now = seenAt(table, stage, t);
				if (last && apart(last, now) > 0.45) cut!.push(`${stage}: ${to}`);
				last = now;
				const [neck, top] = [EYES - 0.2, EYES + 0.1].map((high) =>
					placed(now, new Vector3(x, ground + high, z)),
				);
				const inIt = Math.abs(neck!.x) < 0.9 && neck!.z < 1;
				if (inIt && Math.abs(neck!.y) < 1 && top!.y > 1)
					headless!.push(`${stage}: ${from} to ${to}, ${beside} at ${t}`);
				const [hx, hz] = sceneAt(table, t).people.get(mum)!.at;
				const own = groundOf(stage)(hx, hz) + EYES;
				for (const high of [0.15, -0.9]) {
					const it = placed(now, new Vector3(hx, own + high, hz));
					if (Math.max(Math.abs(it.x), Math.abs(it.y), it.z) > 1)
						headless!.push(`${stage}: ${from} to ${to}, who walks, at ${t}`);
				}
				if (!planOf(stage).around) continue;
				const both = [...sceneAt(table, t).people].map(([who, { at }]) => {
					const stands = { who, at, eyes: EYES, tall: EYES };
					return { ...stands, ground: groundOf(stage)(...at) };
				});
				if (hiddenIn(now, both).has(mum)) hidden += 1 / 8;
			}
			if (hidden > 1)
				behind!.push(
					`${stage}: ${from} to ${to}, ${beside}: ${hidden.toFixed(1)} s`,
				);
		}
	expect(found).toBeGreaterThan(20);
	expect(cut).toEqual([]);
	expect(headless).toEqual([]);
	expect(behind).toEqual([]);
});

test("of two who walk side by side both are seen, from where they set out to where they stand one behind the other: on every stage", () => {
	let found = 0;
	const [cut, hidden]: string[][] = [[], []];
	for (const [stage, from, to] of ways) {
		const plan = planOf(stage);
		const mates = (mark: string) =>
			(plan.reach ?? []).flatMap(([a, b]) =>
				a === mark ? [b] : b === mark ? [a] : [],
			);
		for (const a of mates(from))
			for (const b of mates(to)) {
				if (new Set([from, to, a, b]).size < 4) continue;
				const raw = base(
					stage,
					{ [mum]: from, [son]: a },
					[
						beat("b1", { id: "w", do: "wait", long: "long" }),
						beat(
							"b2",
							{ id: "e", do: "walk", who: mum, to },
							{ id: "f", do: "walk", who: son, to: b, beside: mum },
						),
					],
					"by-rule",
				);
				if (check(raw, registered).faults.length) continue;
				const table = played(raw);
				const i = table.shots.findIndex((it) => it.camera?.mates);
				if (i < 0) continue;
				found++;
				const where = `${stage}: ${from} to ${to}, with ${a} to ${b}`;
				const end = table.shots[i + 1]?.from ?? table.to;
				let last: Seen | undefined;
				let behind = 0;
				for (let t = table.shots[i]!.from + 0.01; t < end; t += 1 / 6) {
					const now = seenAt(table, stage, t);
					if (last && apart(last, now) > 0.5) cut!.push(where);
					last = now;
					const [one, other] = [mum, son].map((who) => {
						const [x, z] = sceneAt(table, t).people.get(who)!.at;
						return placed(now, new Vector3(x, groundOf(stage)(x, z) + EYES, z));
					});
					if (Math.abs(one!.x - other!.x) < 0.06) behind += 1 / 6;
				}
				// (Whoever was before the other and gets there behind them goes by them in the picture.)
				if (plan.around && behind > 1)
					hidden!.push(`${where}: ${behind.toFixed(1)} s`);
			}
	}
	expect(found).toBeGreaterThan(20);
	expect(cut).toEqual([]);
	expect(hidden).toEqual([]);
});

test("the same second is seen from the same place, whatever was drawn before", () => {
	const stage = "shopping-street";
	const table = walked(stage, ...longest(stage))!;
	const times = Array.from({ length: 40 }, (_, i) => (table.to * i) / 40);
	const forth = times.map((t) => seenAt(table, stage, t));
	const back = times.toReversed().map((t) => seenAt(table, stage, t));
	expect(back.toReversed()).toEqual(forth);
});

test("made up, the picture goes with whoever has far to walk, and stands still for a step or two", () => {
	const [far, step] = [
		walked("shopping-street", ...longest("shopping-street"), "by-rule")!,
		played(
			base(
				"river-bank",
				{ [mum]: "bank" },
				[
					beat("b1", { id: "w", do: "wait", long: "long" }),
					beat("b2", { id: "e", do: "walk", who: mum, to: "bank-beside" }),
				],
				"by-rule",
			),
		),
	];
	expect(far.shots.some(({ camera }) => camera?.how === "follow")).toBe(true);
	expect(step.shots.some(({ camera }) => camera)).toBe(false);
});
/** The two marks of a stage with the longest way between them. */
function longest(stage: string): [string, string] {
	const { ways, marks } = planOf(stage);
	const far = ([a, b]: readonly string[]) =>
		Math.hypot(...marks[a!]!.at.map((it, i) => it - marks[b!]!.at[i]!));
	const [first] = ways
		.map(({ between }) => between)
		.toSorted((a, b) => far(b) - far(a));
	return [first![0]!, first![1]!];
}

/** On every stage, two marks within a talk of each other. */
const talks = Object.entries(registered.stages).flatMap(([stage, plan]) =>
	(plan.reach ?? []).flatMap(([a, b]) => [
		[stage, a, b] as const,
		[stage, b, a] as const,
	]),
);
test("over a shoulder, the face is free, the shoulder is at the edge, and what is not built is not looked at: on every stage", () => {
	let found = 0;
	for (const [stage, his, hers] of talks) {
		const raw = base(stage, { [mum]: hers, [son]: his }, [
			beat(
				"b1",
				{ id: "e", do: "say", who: mum, text: "おかえり。" },
				shot("over-shoulder", mum),
			),
		]);
		if (check(raw, registered).faults.length) continue;
		const table = played(raw);
		const { shots, marks, opening, around, within } = planOf(stage);
		const scene = sceneAt(table, 0.5);
		expect(scene.camera?.past?.who).toBe(son);
		const seen = seenAt(table, stage, 0.5);
		const usual = createView().seen(
			{ shot: scene.shot, of: scene.of },
			planOf(stage),
			{ groundAt: groundOf(stage), eyes: () => EYES },
		);
		// (Where there is no place for it, it is seen as before.)
		if (apart(seen, usual) < 1e-9) continue;
		found++;
		const where = `${stage}: ${hers} past ${his}`;
		const head = (mark: string) => {
			const [x, z] = marks[mark]!.at;
			return new Vector3(x, groundOf(stage)(x, z) + EYES, z);
		};
		const [face, past] = [placed(seen, head(hers)), placed(seen, head(his))];
		expect(Math.abs(face.x), where).toBeLessThan(0.6);
		expect(Math.abs(face.y), where).toBeLessThan(0.9);
		expect(Math.abs(past.x), where).toBeGreaterThan(0.45);
		expect(Math.sign(past.x), where).toBe(-Math.sign(face.x));
		if (around) continue;
		if (within) {
			const [x, , z] = seen.eye;
			expect(hasRoom(within, [x, z]), where).toBe(true);
			expect(seesPast(within, [x, z], marks[hers]!.at), where).toBe(true);
			continue;
		}
		const turn = ({ eye, to }: Seen) =>
			Math.atan2(to[0] - eye[0], to[2] - eye[2]);
		const off = turn(seen) - turn(shots[opening]!);
		const wide = Math.atan((16 / 9) * Math.tan((seen.fov * Math.PI) / 360));
		expect(
			Math.cos(Math.abs(Math.asin(Math.sin(off))) + wide),
			where,
		).toBeGreaterThan(0);
		expect(Math.cos(off), where).toBeGreaterThan(0);
	}
	expect(found).toBeGreaterThan(0.25 * talks.length);
});

test("where a stage goes on all round, and in a room, both of two who talk are seen over the other's shoulder", () => {
	const round = talks.filter(
		([stage]) => planOf(stage).around || planOf(stage).within,
	);
	expect(round.length).toBeGreaterThan(0);
	expect(round.some(([stage]) => stage === "room")).toBe(true);
	for (const [stage, his, hers] of round) {
		const raw = base(stage, { [mum]: hers, [son]: his }, [
			beat(
				"b1",
				{ id: "e", do: "say", who: mum, text: "おかえり。" },
				shot("over-shoulder", mum),
			),
		]);
		const table = played(raw);
		const seen = seenAt(table, stage, 0.5);
		const { marks } = planOf(stage);
		const [a, b] = [marks[his]!.at, marks[hers]!.at];
		// It looks on past the one towards the other.
		const on =
			(seen.to[0] - seen.eye[0]) * (b[0] - a[0]) +
			(seen.to[2] - seen.eye[2]) * (b[1] - a[1]);
		expect(on, `${stage}: ${hers} past ${his}`).toBeGreaterThan(0);
	}
});

test("in a room of any shape the lens is in it, and no wall is between it and the face", () => {
	const crosses = ([ax, az]: P, [bx, bz]: P, [cx, cz]: P, [dx, dz]: P) => {
		const side = (
			px: number,
			pz: number,
			qx: number,
			qz: number,
			x: number,
			z: number,
		) => Math.sign((qx - px) * (z - pz) - (qz - pz) * (x - px));
		return (
			side(ax, az, bx, bz, cx, cz) !== side(ax, az, bx, bz, dx, dz) &&
			side(cx, cz, dx, dz, ax, az) !== side(cx, cz, dx, dz, bx, bz)
		);
	};
	let found = 0;
	for (const shape of ["box", "L", "T", "bay", "hexagon", "octagon", "round"])
		for (const [wide, deep] of [
			[6, 5],
			[8, 6],
		]) {
			const { planned, stage } = roomFor({ shape, wide, deep });
			const names = Object.keys(stage.marks);
			for (const his of names)
				for (const hers of names) {
					const [a, b] = [stage.marks[his]!.at, stage.marks[hers]!.at];
					const long = Math.hypot(a[0] - b[0], a[1] - b[1]);
					if (long < 0.7 || long > 3.5) continue;
					const seen = filmed(
						{
							shot: "medium",
							of: { heads: [{ who: mum, at: b }], low: [] },
							camera: {
								how: "over-shoulder",
								past: { who: son, at: a },
								since: 0,
							},
						},
						stage,
						{ groundAt: () => 0, eyes: () => EYES },
					);
					if (!seen || seen.eye[1] < 0.5) continue;
					const eye: P = [seen.eye[0], seen.eye[2]];
					// (Where there is no place for it, it is seen as before.)
					if (!inside(planned.outline, eye)) continue;
					found++;
					planned.outline.forEach((p, i, all) => {
						const q = all[(i + 1) % all.length]!;
						expect(
							crosses(eye, [b[0], b[1]], p, q),
							`${shape} ${wide}: ${hers} past ${his}`,
						).toBe(false);
					});
				}
		}
	expect(found).toBeGreaterThan(100);
});

test("a face is all that is seen of whoever only feels something, and more of them as they do something", () => {
	const table = played(
		base(
			"river-bank",
			{ [mum]: "bank" },
			[
				beat("b1", { id: "w", do: "wait", long: "long" }),
				beat(
					"b2",
					{ id: "f", do: "feel", who: mum, mood: "sad" },
					{
						id: "n",
						do: "narrate",
						text: "おかあさんは、ひとりで泣きました。",
					},
				),
				beat(
					"b3",
					{ id: "g", do: "gesture", who: mum, how: "wave" },
					{ id: "t", do: "say", who: mum, text: "さようなら。" },
				),
			],
			"by-rule",
		),
	);
	const [face, more] = table.shots.slice(-2);
	expect(face!.camera).toEqual({ how: "face" });
	expect(more!.camera?.how).not.toBe("face");
	const high = ({ eye, to, fov }: Seen) =>
		2 *
		new Vector3(...eye).distanceTo(new Vector3(...to)) *
		Math.tan((fov * Math.PI) / 360);
	const [near, far] = [face!, more!].map(({ from }) =>
		high(seenAt(table, "river-bank", from + 0.01)),
	);
	expect(near!).toBeLessThan(0.9);
	expect(far!).toBeGreaterThan(1.2 * near!);
});

test("it comes slowly nearer: to somebody, or to all that a shot has in it", () => {
	for (const event of [
		shot("push-in", mum),
		shot("push-in", undefined, "wide"),
	]) {
		const table = played(
			base("river-bank", { [mum]: "bank" }, [
				beat("b1", { id: "w", do: "wait", long: "long" }, event),
				beat("b2", { id: "w2", do: "wait", long: "long" }),
				beat("b3", { id: "w3", do: "wait", long: "long" }),
			]),
		);
		const [first, second, last] = [0.01, 1.5, table.to].map((t) =>
			seenAt(table, "river-bank", t),
		);
		const far = ({ eye, to }: Seen) =>
			new Vector3(...eye).distanceTo(new Vector3(...to));
		expect(far(second!)).toBeLessThan(far(first!));
		expect(far(last!)).toBeLessThan(far(second!));
	}
});

test("a work without a word of it is seen as ever where nothing is made up, and a shot that is named stays as it is", () => {
	const table = played(
		base("river-bank", { [mum]: "bank", [son]: "bank-beside" }, [
			beat("b1", { id: "e1", do: "say", who: mum, text: "おかえり。" }),
			beat(
				"b2",
				{ id: "e2", do: "feel", who: son, mood: "sad" },
				{ id: "c", do: "shot", shot: "medium" },
			),
			beat("b3", { id: "e3", do: "say", who: son, text: "ただいま。" }),
		]),
	);
	const { from } = table.events.find(({ id }) => id === "c")!;
	expect(table.shots).toEqual([
		{ from: 0, shot: "wide" },
		{ from, shot: "medium" },
	]);
});

test("where nothing is made up, a picture that is asked for lasts until the next, and goes along as they set out", () => {
	const [from, to] = longest("shopping-street");
	const table = played(
		base("shopping-street", { [mum]: from }, [
			beat("b1", { id: "w", do: "wait", long: "usual" }, shot("follow", mum)),
			beat("b2", { id: "e", do: "walk", who: mum, to }),
			beat("b3", { id: "w2", do: "wait", long: "usual" }),
		]),
	);
	const cuts = table.shots.filter(({ camera }) => camera);
	expect(cuts.map(({ camera }) => !!camera!.way)).toEqual([false, true]);
	const [set] = [table.events.find(({ id }) => id === "e")!];
	expect(cuts[1]!.from).toBe(set.from);
});

test("what cannot be taken so is said, and what can is told", () => {
	const faulty = (event: Loose, at: Loose = { [mum]: "bank" }) =>
		whyNot(
			base("river-bank", at, [
				beat(
					"b1",
					{ id: "w", do: "wait", long: "usual" },
					{ id: "c", do: "shot", ...event },
				),
			]),
		);
	expect(faulty({})).toHaveLength(1);
	expect(faulty({ on: mum })).toHaveLength(1);
	expect(faulty({ shot: "wide", on: mum })).toHaveLength(1);
	expect(faulty({ how: "follow" })[0]).toContain('"on"');
	expect(faulty({ how: "push-in" })[0]).toContain('"on"');
	expect(faulty({ how: "face", on: son })).toHaveLength(1);
	expect(faulty({ how: "face", on: mum, shot: "nowhere" })).toHaveLength(1);
	for (const good of [
		{ shot: "wide" },
		{ how: "push-in", shot: "wide" },
		{ how: "follow", on: mum },
		{ how: "face", on: mum, shot: "wide" },
	])
		expect(faulty(good)).toEqual([]);
	const tell = (event: Loose) =>
		told({ id: "c", do: "shot", ...event } as Event, nameOf);
	expect(tell({ shot: "wide" })).toContain("見る場所を");
	expect(tell({ how: "follow", on: mum })).toBe("mumが歩くのに付いていく");
	expect(tell({ how: "push-in", shot: "wide" })).toContain(
		"の側から、ゆっくり寄っていく",
	);
});

/** Whether somebody's face, so high above the ground, is in the picture at a moment. */
function faced(
	table: Timetable,
	t: number,
	spot: readonly number[],
	high: number,
) {
	const [x, z] = [spot[0]!, spot[1]!];
	const ground = groundOf(table.stage)(x, z);
	const { x: across, y: up } = placed(
		seenAt(table, table.stage, t),
		new Vector3(x, ground + high, z),
	);
	return Math.abs(across) < 1 && Math.abs(up) < 1;
}
const say = (id: string, who: string, text = "そうですね。"): Loose => ({
	id,
	do: "say",
	who,
	text,
});

test("whoever lies there or falls is not looked for where they stood", () => {
	for (const how of ["face", "push-in", "over-shoulder"] as const) {
		const table = played(
			base("river-bank", { [mum]: "bank", [son]: "bank-beside" }, [
				beat(
					"b1",
					{ id: "e1", do: "startle", who: mum, how: "flat" },
					{ ...shot(how, mum), id: "c1" },
				),
				beat(
					"b2",
					{ id: "e2", do: "wait", long: "long" },
					{ ...shot(how, mum), id: "c2" },
				),
			]),
		);
		const [falls, lies] = table.shots.slice(-2);
		for (const it of [falls!, lies!]) {
			expect(it.camera, how).toBeUndefined();
			for (const { at } of it.of!.low)
				expect(faced(table, it.from + 0.01, at, 0.1), how).toBe(true);
		}
	}
});

test("the picture that went with somebody is cut from as they fall, and goes down with them as they sit", () => {
	const [from, to] = longest("river-bank");
	const falls = played(
		base("river-bank", { [mum]: from }, [
			beat("b1", { id: "e1", do: "walk", who: mum, to }, shot("follow", mum)),
			beat("b2", { id: "e2", do: "startle", who: mum, how: "flat" }),
		]),
	);
	const { from: hit } = falls.events.find(({ id }) => id === "e2")!;
	expect(falls.shots.at(-1)).toMatchObject({
		from: hit,
		of: { low: [{}, {}] },
	});

	for (const how of ["face", "follow"] as const) {
		const table = played(
			base("old-house", { [mum]: "step" }, [
				beat(
					"b1",
					{ id: "e1", do: "sit", who: mum, on: "step-edge" },
					shot(how, mum),
				),
				beat("b2", { id: "w", do: "wait", long: "long" }),
			]),
		);
		for (let t = 0.01; t < table.to; t += 0.1) {
			const { eyes, at } = headOf(sceneAt(table, t).people.get(mum)!, EYES);
			expect(faced(table, t, at, eyes), `${how} at ${t}`).toBe(true);
		}
		expect(table.shots.at(-1)!.of!.heads).toHaveLength(1);
	}
});

test("over the shoulder of whoever has gone elsewhere since, nothing is seen", () => {
	const table = played(
		base(
			"river-bank",
			{ [mum]: "bank-beside", [son]: "bank" },
			[
				beat(
					"b1",
					{
						id: "n",
						do: "narrate",
						text: "むすこは、洗い場へ下りていきました。".repeat(4),
					},
					{ id: "e", do: "walk", who: son, to: "washing-place" },
					say("t", mum, "気をつけてね。".repeat(6)),
				),
			],
			"by-rule",
		),
	);
	const { to } = table.events.find(({ id }) => id === "e")!;
	const later = table.shots.filter(({ from }) => from > to);
	expect(later.length).toBeGreaterThan(0);
	for (const { camera, from } of later) {
		const [x, z] = sceneAt(table, from).people.get(son)!.at;
		const [px, pz] = camera?.past?.at ?? [x, z];
		expect(Math.hypot(px - x, pz - z)).toBeLessThan(0.01);
	}
});

test("a face goes on being seen while they do nothing else", () => {
	const text = "おかあさんは、だまって川を見ていました。";
	const table = played(
		base(
			"river-bank",
			{ [mum]: "bank" },
			[
				beat("b1", { id: "w", do: "wait", long: "long" }),
				beat(
					"b2",
					{ id: "f", do: "feel", who: mum, mood: "sad" },
					{ id: "n", do: "narrate", text },
				),
				beat(
					"b3",
					{ id: "l", do: "look", who: mum, at: "shallows" },
					{ id: "m", do: "narrate", text },
				),
			],
			"by-rule",
		),
	);
	const { from } = table.events.find(({ id }) => id === "l")!;
	expect(sceneAt(table, from - 0.1).camera?.how).toBe("face");
	expect(sceneAt(table, from + 3).camera?.how).toBe("face");
});

test("whatever is put down as they talk, the picture over a shoulder stays where it is", () => {
	const scene = {
		shot: "medium",
		of: {
			heads: [{ who: mum, at: planOf("room").marks["behind-table"]!.at }],
			low: [],
		},
		camera: {
			how: "over-shoulder" as const,
			since: 0,
			past: { who: son, at: planOf("room").marks["behind-table-beside"]!.at },
		},
	};
	const heights = { groundAt: groundOf("room"), eyes: () => EYES };
	const see = (it: object) =>
		createView().seen({ ...scene, ...it }, planOf("room"), heights);
	const free = see({});
	const [x, , z] = free.eye;
	// (What lay there as it was cut to is stepped round; what comes there later is not asked for.)
	expect(see({ camera: { ...scene.camera, lying: [[x, z]] } }).eye).not.toEqual(
		free.eye,
	);
	expect(see({ things: new Map([["cup", { at: [x, z] }]]) })).toEqual(free);
});

test("what comes nearer goes along with whoever walks, and comes nearer once they stand", () => {
	const [from, to] = longest("shopping-street");
	const table = played(
		base("shopping-street", { [mum]: from }, [
			beat("b1", { id: "e", do: "walk", who: mum, to }, shot("push-in", mum)),
			beat("b2", { id: "w", do: "wait", long: "long" }),
		]),
	);
	expect(table.shots.flatMap(({ camera }) => camera?.how ?? [])).toEqual([
		"follow",
		"push-in",
	]);
});

const line = "この道は、ずっと昔に、おじいさんが切り開いた道なんだそうだ。";
test("whoever walks for long is gone along with, seen from afar for a moment, and gone along with again", () => {
	const table = played(
		base(
			"bamboo-path",
			{ [mum]: "grove-start" },
			[
				beat("b1", { id: "s1", do: "say", who: mum, text: line }),
				beat("b2", { id: "w", do: "walk", who: mum, to: "grove-end" }),
			],
			"by-rule",
		),
	);
	const { from, to } = table.events.find(({ id }) => id === "w")!;
	const cuts = table.shots.filter((it) => it.from >= from - 0.01);
	expect(cuts.map((it) => it.camera?.how ?? it.shot).slice(0, 3)).toEqual([
		"follow",
		"wide",
		"follow",
	]);
	const [first, afar, again] = cuts;
	expect(afar!.from - first!.from).toBeLessThan(13);
	expect(again!.from - afar!.from).toBeLessThan(5.5);
	expect(again!.from).toBeLessThan(to);
});

const together = (...more: Loose[]) =>
	base(
		"bamboo-path",
		{ [mum]: "grove-middle", [son]: "grove-middle-beside" },
		[
			beat("b1", {
				id: "s1",
				do: "say",
				who: mum,
				text: "ちょっと、聞いてほしいことがあるの。",
			}),
			beat("b2", { id: "s2", do: "say", who: son, text: "なあに、急に。" }),
			beat("b3", {
				id: "s3",
				do: "say",
				who: mum,
				text: "この店をね、来月で閉めることにしたの。",
			}),
			...more,
		],
		"by-rule",
	);
test("whoever is struck by what was said is seen by themselves, though they are in the picture of both", () => {
	const table = played(
		together(
			beat("b4", { id: "f", do: "feel", who: son, mood: "surprised" }),
			beat("b5", { id: "s5", do: "say", who: son, text: "そんな。いつ。" }),
		),
	);
	const { from, to } = table.events.find(({ id }) => id === "f")!;
	const face = table.shots.find((it) => it.camera?.how === "face");
	expect(face?.of?.heads.map(({ who }) => who)).toEqual([son]);
	expect(face!.from).toBeGreaterThanOrEqual(from - 0.01);
	expect(face!.from).toBeLessThan(to);
});

test("a face is not seen for a moment alone as a scene ends, but over what follows", () => {
	const feel = beat("b4", { id: "f", do: "feel", who: son, mood: "surprised" });
	const long = "店を閉めたら、どこか静かな所で暮らそうと思うの。";
	const more = beat("b5", { id: "s5", do: "say", who: mum, text: long });
	const faces = (...beats: Loose[]) => {
		const { shots, to } = played(together(...beats));
		return shots.flatMap(({ from, camera }, i) =>
			camera?.how === "face" ? [(shots[i + 1]?.from ?? to) - from] : [],
		);
	};
	expect(faces(feel)).toEqual([]);
	const [seen, ...others] = faces(feel, more);
	expect(seen).toBeGreaterThanOrEqual(1.5);
	expect(others).toEqual([]);
});

test("it is told how a work is taken, and why somebody is not gone along with", () => {
	const told = (raw: unknown) => {
		const judged = check(raw, registered);
		if (!judged.work) throw new Error(judged.faults[0]?.why);
		const acting = {
			bodies: { [mum]: body, [son]: body },
			eyes: { [mum]: EYES, [son]: EYES },
			groundAt: () => 0,
		};
		return cameraOf(judged, takenIn(judged, registered, acting));
	};
	const walk = { id: "w", do: "walk", who: mum, to: "grove-end" };
	const talk = { id: "s4", do: "say", who: son, text: "待って。" };
	const alone = told(together(beat("b4", walk)));
	expect(alone).toContain("付いていく");
	expect(alone).not.toContain("付いていかない");
	expect(told(together(beat("b4", walk, talk)))).toContain(
		"付いていかない：同じ組で、ほかの人も話すか動く",
	);
});
