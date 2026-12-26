/** A scene that is told as a film is: whoever is in it has to do with the others and not with those who watch, and the lens is beside them. */
import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { grounds } from "../scripts/judge/acting";
import { registered } from "../scripts/play/registered";
import {
	check,
	hasRoom,
	headOf,
	type Scene,
	sceneAt,
	type Timetable,
	timetables,
} from "../src/play";
import { angles, heights, sizes } from "../src/play/script";
import type { Seen } from "../src/player/drawn";
import { createView } from "../src/player/view";
import { beat, body, type Loose } from "./play.fixture";

const EYES = 1.5;
const [ann, ben, cat] = ["ann", "ben", "cat"];
const film = (
	stage: string,
	begins: Loose,
	beats: Loose[],
	{ props = [], seen = "as-film" }: { props?: Loose[]; seen?: string } = {},
) => ({
	format: 2,
	title: "映画",
	seed: 1,
	cast: [ann, ben, cat].map((id) => ({ id, name: id, person: {} })),
	props,
	scenes: [{ id: "s", title: "場面", stage, time: "day", seen, begins, beats }],
});
const why = (raw: unknown) =>
	check(raw, registered).faults.map((it) => it.kind);
function played(raw: unknown): Timetable {
	const judged = check(raw, registered);
	expect(judged.faults.map((it) => it.why)).toEqual([]);
	if (!judged.work) throw new Error("that is no work");
	const bodies = { [ann]: body, [ben]: body, [cat]: body };
	return timetables(judged, registered, {
		bodies,
	})[0]!;
}
const eyes = () => EYES;
const groundOf = (stage: string) => {
	const at = grounds[stage as keyof typeof grounds] ?? (() => 0);
	return (x: number, z: number) => at(x, z);
};
/** The picture right after each cut, and what is there then. */
function cuts(raw: ReturnType<typeof film>) {
	const table = played(raw);
	const { stage } = raw.scenes[0]!;
	const at = (t: number): { scene: Scene; seen: Seen } => {
		const scene = sceneAt(table, t);
		const heights = { groundAt: groundOf(stage), eyes };
		const plan = registered.stages[stage]!;
		return { scene, seen: createView().seen(scene, plan, heights) };
	};
	return {
		table,
		at,
		all: table.shots.flatMap(({ from, camera }) =>
			camera ? [at(from + 0.01)] : [],
		),
	};
}
function placed({ eye, to, fov }: Seen, point: readonly number[]) {
	const lens = new PerspectiveCamera(fov, 16 / 9, 0.05, 400);
	lens.position.set(...eye);
	lens.lookAt(...to);
	lens.updateMatrixWorld();
	return new Vector3(...(point as [number, number, number])).project(lens);
}
const faceOf = (scene: Scene, who: string, stage: string) => {
	const { at } = headOf(scene.people.get(who)!, EYES);
	return [at[0], groundOf(stage)(...at) + EYES, at[1]] as const;
};
const shot = (id: string, on: string, more: Loose = {}) => ({
	id,
	do: "shot",
	on,
	...more,
});
const say = (id: string, who: string) => ({
	id,
	do: "say",
	who,
	text: "そうですか、それは知りませんでした。",
});
/** Radians between which way somebody is turned and where another is. */
function off(scene: Scene, who: string, to: readonly [number, number]) {
	const { at, yaw } = scene.people.get(who)!;
	const line = Math.atan2(to[0] - at[0], to[1] - at[1]);
	return Math.abs(Math.atan2(Math.sin(yaw - line), Math.cos(yaw - line)));
}
const two = { [ann]: "centre", [ben]: "right" };

test("they begin turned to who is nearest, or to whom they are said to be, and not to those who watch", () => {
	const beats = [beat("b", shot("e", ann), say("e2", ann))];
	const { scene } = cuts(film("log-yard", { at: two }, beats)).all[0]!;
	expect(off(scene, ann, scene.people.get(ben)!.at)).toBeLessThan(0.01);
	expect(off(scene, ben, scene.people.get(ann)!.at)).toBeLessThan(0.01);
	const at = { ...two, [cat]: "left" };
	const faces = { [ann]: cat, [ben]: "back" };
	const other = cuts(film("log-yard", { at, faces }, beats)).all[0]!.scene;
	expect(off(other, ann, other.people.get(cat)!.at)).toBeLessThan(0.01);
	const { back } = registered.stages["log-yard"]!.marks;
	expect(off(other, ben, back!.at)).toBeLessThan(0.1);
});

test("whoever is told to look at somebody turns to them with their feet", () => {
	const at = { [ann]: "centre", [ben]: "right", [cat]: "left" };
	const beats = [
		beat("b", shot("e", ann), say("e2", ann)),
		beat("b2", { id: "e3", do: "look", who: ann, at: cat }, say("e4", ann)),
	];
	const { table, at: when } = cuts(film("log-yard", { at }, beats));
	const { scene } = when(table.to - 0.05);
	expect(off(scene, ann, scene.people.get(cat)!.at)).toBeLessThan(0.05);
});

test("two who talk are seen over each other's shoulders, from one side of both, and look at each other from picture to picture", () => {
	for (const stage of ["log-yard", "room", "mountain-trail"]) {
		const marks = {
			"log-yard": ["centre", "right"],
			room: ["behind-table", "by-the-window"],
			"mountain-trail": ["trail-middle", "trail-middle-across"],
		}[stage]!;
		const at = { [ann]: marks[0], [ben]: marks[1] };
		const over = { how: "over-shoulder" };
		const beats = [
			beat("b1", shot("e1", ann, over), say("e2", ann)),
			beat("b2", shot("e3", ben, over), say("e4", ben)),
			beat("b3", shot("e5", ann), say("e6", ann)),
			beat("b4", shot("e7", ben, { size: "close" }), say("e8", ben)),
		];
		const { all } = cuts(film(stage, { at }, beats));
		expect(all).toHaveLength(4);
		const sides = all.map(({ scene, seen }) => {
			const [a, b] = [ann, ben].map((it) => scene.people.get(it)!.at);
			const [dx, dz] = [b![0] - a![0], b![1] - a![1]];
			return Math.sign(dx * (seen.eye[2] - a![1]) - dz * (seen.eye[0] - a![0]));
		});
		expect(new Set(sides).size, stage).toBe(1);
		for (const [i, who] of [ann, ben, ann, ben].entries()) {
			const { scene, seen } = all[i]!;
			const { x, y, z } = placed(seen, faceOf(scene, who!, stage));
			expect(z, `${stage} ${i}`).toBeLessThan(1);
			expect(Math.abs(x), `${stage} ${i}`).toBeLessThan(0.75);
			expect(Math.abs(y), `${stage} ${i}`).toBeLessThan(0.75);
		}
		// (The one who listens is on the other side of the picture than the one who speaks.)
		for (const [i, who, other] of [
			[0, ann, ben],
			[1, ben, ann],
		] as const) {
			const { scene, seen } = all[i]!;
			const [one, near] = [who!, other!].map(
				(it) => placed(seen, faceOf(scene, it, stage)).x,
			);
			expect(Math.abs(one! - near!), `${stage} ${i}`).toBeGreaterThan(0.3);
		}
	}
});

test("the lens is where there is room for it, under the beams and over the ground, however somebody is to be seen", () => {
	for (const [stage, marks] of [
		["log-yard", ["centre", "back", "left"]],
		["room", ["floor-middle", "inside-door", "by-the-window"]],
		["mountain-trail", ["trail-start", "trail-middle"]],
	] as const) {
		const { roam } = registered.stages[stage]!;
		expect(roam).toBeDefined();
		for (const mark of marks) {
			const asked = sizes.flatMap((size) =>
				angles.flatMap((from) =>
					heights.map((height) => ({ size, from, height })),
				),
			);
			const { all } = cuts(
				film(
					stage,
					{ at: { [ann]: mark } },
					asked.map((it, i) =>
						beat(`b${i}`, shot(`s${i}`, ann, it), {
							id: `w${i}`,
							do: "wait",
							long: "short",
						}),
					),
				),
			);
			expect(all).toHaveLength(asked.length);
			for (const [i, { scene, seen }] of all.entries()) {
				const told = `${stage} ${mark} ${Object.values(asked[i]!).join(" ")}`;
				const [x, y, z] = seen.eye;
				expect(hasRoom(roam!, [x, z]), told).toBe(true);
				expect(y, told).toBeLessThanOrEqual((roam!.high ?? 99) + 0.001);
				expect(y, told).toBeGreaterThan(groundOf(stage)(x, z) + 0.1);
				const face = placed(seen, faceOf(scene, ann!, stage));
				expect(face.z, told).toBeLessThan(1);
				expect(Math.abs(face.x), told).toBeLessThan(1);
				expect(Math.abs(face.y), told).toBeLessThan(1);
			}
		}
	}
});

test("it goes along with whoever walks, and stays if it is from afar", () => {
	const begins = { at: { [ann]: "trail-start" } };
	const walk = { id: "w", do: "walk", who: ann, to: "trail-further" };
	const drift = (more: Loose) => {
		const { table, at } = cuts(
			film("mountain-trail", begins, [beat("b", shot("e", ann, more), walk)]),
		);
		const places = [0.3, 0.5, 0.7].map((part) => {
			const { scene, seen } = at(table.to * part);
			const { x } = placed(seen, faceOf(scene, ann!, "mountain-trail"));
			expect(Math.abs(x)).toBeLessThan(1);
			return { x, eye: seen.eye };
		});
		return {
			face: Math.abs(places[0]!.x - places[2]!.x),
			lens: Math.hypot(
				places[2]!.eye[0] - places[0]!.eye[0],
				places[2]!.eye[2] - places[0]!.eye[2],
			),
		};
	};
	const along = drift({ size: "knees" });
	expect(along.face).toBeLessThan(0.1);
	expect(along.lens).toBeGreaterThan(3);
	const stays = drift({ size: "far", from: "side" });
	expect(stays.lens).toBeLessThan(0.01);
	expect(stays.face).toBeGreaterThan(0.2);
});

test("it stays as high beside whoever walks by the edge of a bridge, whatever is under that", () => {
	const walk = { id: "w", do: "walk", who: ann, to: "right-bank-beside" };
	const begins = { at: { [ann]: "mid-bridge" } };
	for (const size of ["chest", "knees", "whole"]) {
		const taken = shot("e", ann, { size, how: "follow" });
		const raw = film("stone-bridge", begins, [beat("b", taken, walk)]);
		const { table, at } = cuts(raw);
		for (let t = 0.1; t < table.to; t += 0.1) {
			const { scene, seen } = at(t);
			const { x, y } = placed(seen, faceOf(scene, ann!, "stone-bridge"));
			const told = `${size} ${t.toFixed(1)}`;
			expect(Math.abs(x), told).toBeLessThan(1);
			// (There is room over the eyes for the rest of the head.)
			expect(y, told).toBeLessThan(0.9);
		}
	}
});

test("a picture that shakes is still until the spell lands, trembles, and comes to rest", () => {
	const beats = [
		beat(
			"b",
			shot("e", ann, { shakes: true }),
			{ id: "c", do: "cast", how: "thunder", on: "back" },
			say("e2", ann),
		),
	];
	const { table, at } = cuts(film("log-yard", { at: two }, beats));
	const { lands } = table.casts[0]!;
	const far = (t: number) => {
		const [a, b] = [at(t).seen.to, at(t + 0.04).seen.to];
		return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
	};
	expect(far(lands! - 0.2)).toBe(0);
	expect(far(lands! + 0.05)).toBeGreaterThan(0.004);
	expect(far(lands! + 4.5)).toBeLessThan(0.001);
});

test("a thing is looked down on: all of it, if it is tall; and one that is held, from the side of that hand", () => {
	const props = [
		{
			id: "stand",
			name: "台",
			prop: "table",
			values: { wide: 0.7, high: 0.7 },
		},
		{ id: "hammer", name: "槌", prop: "hammer" },
	];
	const at = { [ann]: "centre", stand: "right", hammer: ann };
	const beats = ["stand", "hammer"].map((it, i) =>
		beat(`b${i}`, shot(`e${i}`, it, { size: "knees" }), say(`s${i}`, ann)),
	);
	const { all } = cuts(film("log-yard", { at }, beats, { props }));
	const [stand, hammer] = all as [(typeof all)[0], (typeof all)[0]];
	const { right } = registered.stages["log-yard"]!.marks;
	const top = [right!.at[0], 0.7, right!.at[1]];
	expect(stand.seen.eye[1]).toBeGreaterThan(1.2);
	expect(placed(stand.seen, top).length()).toBeLessThan(1.3);
	const { at: here, yaw } = hammer.scene.people.get(ann)!;
	const [x, , z] = hammer.seen.eye;
	const aside = (x - here[0]) * -Math.cos(yaw) + (z - here[1]) * Math.sin(yaw);
	expect(aside).toBeGreaterThan(0);
});

test("whoever falls is seen from where they stood to where they sit", () => {
	const beats = [
		beat(
			"b",
			shot("e", ann, { size: "whole" }),
			{ id: "f", do: "startle", who: ann, how: "down" },
			say("e2", ben),
		),
	];
	const { all } = cuts(film("log-yard", { at: two }, beats));
	const { seen, scene } = all[0]!;
	const { at, yaw } = scene.people.get(ann)!;
	const sat = [at[0] - 0.4 * Math.sin(yaw), 0.7, at[1] - 0.4 * Math.cos(yaw)];
	for (const it of [faceOf(scene, ann!, "log-yard"), sat]) {
		const { x, y } = placed(seen, it);
		expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(1);
	}
});

test("what only a film can have is told of in any other scene, and what is not there in a film", () => {
	const wrong = (begins: Loose, events: Loose[], seen?: string) =>
		why(film("log-yard", begins, [beat("b", ...events)], { seen }));
	const [at, it] = [{ at: two }, say("e2", ann)];
	expect(wrong(at, [shot("e", ann), it])).toEqual([]);
	for (const more of [
		{ how: "face", with: ben },
		{ how: "face", size: "close" },
		{ how: "face", from: "side" },
		{ how: "face", height: "low" },
		{ how: "face", shakes: true },
		{ how: "pull-out" },
	])
		expect(wrong(at, [shot("e", ann, more), it], "by-rule")).toEqual([
			"onlyInFilm",
		]);
	const faces = { [ann]: ben };
	expect(wrong({ ...at, faces }, [it], "by-rule")).toEqual(["onlyInFilm"]);
	expect(wrong({ ...at, faces: { [ann]: cat } }, [it])).toEqual(["away"]);
	expect(wrong({ ...at, faces: { [cat]: ann } }, [it])).toEqual(["away"]);
	expect(wrong(at, [shot("e", ann, { shot: "wide" }), it])).toEqual([
		"filmSays",
	]);
	expect(wrong(at, [{ id: "e", do: "shot" }, it])).toEqual(["filmSays"]);
	expect(wrong(at, [{ id: "e", do: "shot", shot: "wide" }, it])).toEqual([]);
});
