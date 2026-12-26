/** Pictures of a film of those who do not stay as they were as it was cut to them: they are in it all the while. */
import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { grounds } from "../scripts/judge/acting";
import { registered } from "../scripts/play/registered";
import { check, headOf, sceneAt, timetables } from "../src/play";
import { headDown } from "../src/player/fallen";
import { createView } from "../src/player/view";
import { beat, body, type Loose } from "./play.fixture";

const EYES = 1.5;
const [ann, ben] = ["ann", "ben"] as const;
const shot = (more: Loose = {}) => ({ id: "e", do: "shot", on: ann, ...more });
const say = (id: string, who: string) => ({
	id,
	do: "say",
	who,
	text: "そうですか、それは知りませんでした。",
});
const goes = (id: string, who: string, to: string) => ({
	id,
	do: "walk",
	who,
	to,
});
function filmed(
	at: Loose,
	beats: Loose[],
	{ stage = "log-yard", props = [] }: { stage?: string; props?: Loose[] } = {},
) {
	const judged = check(
		{
			format: 2,
			title: "映画",
			seed: 1,
			cast: [ann, ben].map((id) => ({ id, name: id, person: {} })),
			props,
			scenes: [
				{
					id: "s",
					title: "場面",
					stage,
					time: "day",
					seen: "as-film",
					begins: { at },
					beats,
				},
			],
		},
		registered,
	);
	expect(judged.faults.map((it) => it.why)).toEqual([]);
	if (!judged.work) throw new Error("that is no work");
	const bodies = { [ann]: body, [ben]: body };
	const table = timetables(judged, registered, { bodies })[0]!;
	const ground = grounds[stage as keyof typeof grounds] ?? (() => 0);
	const groundAt = (x: number, z: number) => ground(x, z);
	const seenAt = (t: number) => {
		const scene = sceneAt(table, t);
		const heights = { groundAt, eyes: () => EYES };
		const { eye, to, fov } = createView().seen(
			scene,
			registered.stages[stage]!,
			heights,
		);
		const lens = new PerspectiveCamera(fov, 16 / 9, 0.05, 400);
		lens.position.set(...eye);
		lens.lookAt(...to);
		lens.updateMatrixWorld();
		/** How far somebody's eyes are from the middle of the picture: at 1 they are at its edge. */
		return (who: string) => {
			const now = scene.people.get(who)!;
			const { at, eyes } = headDown(now, EYES) ?? headOf(now, EYES);
			const point = new Vector3(at[0], groundAt(...at) + eyes, at[1]);
			const { x, y, z } = point.project(lens);
			return z < 1 ? Math.max(Math.abs(x), Math.abs(y)) : Infinity;
		};
	};
	const cut = table.shots.at(-1)!.from;
	const parts = [0.01, 0.25, 0.5, 0.75, 0.99];
	return {
		table,
		/** The same of those who are named, from the last cut to the end. */
		most: (...who: string[]) =>
			Math.max(
				...parts.flatMap((part) => {
					const far = seenAt(cut + (table.to - cut) * part);
					return who.map(far);
				}),
			),
	};
}

test("whoever walks is in the picture, over whose shoulder ever it was to be, and so are two who meet", () => {
	const on = { stage: "mountain-trail" };
	const at = { [ann]: "trail-start", [ben]: "trail-further" };
	const alone = goes("w", ann, "trail-middle");
	for (const how of [undefined, "over-shoulder"]) {
		const { most } = filmed(at, [beat("b", shot({ how }), alone)], on);
		expect(most(ann), how).toBeLessThan(1);
	}
	const other = goes("w2", ben, "trail-middle-across");
	const two = shot({ with: ben });
	expect(
		filmed(at, [beat("b", two, alone, other)], on).most(ann, ben),
	).toBeLessThan(1);
});

test("whoever sleeps, gets up, sits down or gets up from a seat is in the picture all the while", () => {
	const at = { [ann]: "centre", [ben]: "right" };
	const sleeps = { id: "f", do: "startle", who: ann, how: "asleep" };
	const falls = { ...sleeps, how: "flat" };
	const up = { id: "u", do: "stand", who: ann };
	const sit = { id: "x", do: "sit", who: ann, on: "stool" };
	const props = [{ id: "stool", name: "椅子", prop: "stool" }];
	for (const size of ["close", "chest", "whole"]) {
		const it = shot({ size });
		const asleep = beat("b1", sleeps, say("s1", ben));
		for (const beats of [
			[asleep, beat("b2", it, say("s2", ben))],
			[beat("b1", it, sleeps, say("s1", ben))],
			[asleep, beat("b2", it, up, say("s2", ben))],
			[beat("b1", falls, say("s1", ben)), beat("b2", it, up, say("s2", ben))],
		])
			expect(filmed(at, beats).most(ann), size).toBeLessThan(1);
		const seat = { [ann]: "centre", stool: "centre" };
		for (const beats of [
			[beat("b1", it, sit)],
			[beat("b1", sit), beat("b2", it, up)],
		])
			expect(filmed(seat, beats, { props }).most(ann), size).toBeLessThan(1);
	}
});

test("a thing and a place are seen over no shoulder, but they are seen", () => {
	const at = { [ann]: "centre", [ben]: "right", hammer: "left" };
	const props = [{ id: "hammer", name: "槌", prop: "hammer" }];
	for (const on of ["hammer", "back"]) {
		const over = shot({ on, how: "over-shoulder" });
		const beats = [beat("b", over, say("s1", ann))];
		const last = filmed(at, beats, { props }).table.shots.at(-1);
		expect(last?.camera?.frame?.of.map((it) => it?.id)).toEqual([on]);
	}
});

test("whom somebody embraces is not turned to what they look at in the same moment", () => {
	const beats = [
		beat("b1", { id: "w", do: "wait", long: "usual" }),
		beat(
			"b2",
			{ id: "l", do: "look", who: ben, at: "back" },
			{ id: "t", do: "together", who: ann, with: ben, how: "hug" },
		),
	];
	const { table } = filmed({ [ann]: "centre", [ben]: "centre-beside" }, beats);
	const yawAt = (t: number) => sceneAt(table, t).people.get(ben)!.yaw;
	for (let t = 1 / 24; t < table.to; t += 1 / 24) {
		const by = yawAt(t) - yawAt(t - 1 / 24);
		expect(Math.abs(Math.atan2(Math.sin(by), Math.cos(by)))).toBeLessThan(0.35);
	}
});
