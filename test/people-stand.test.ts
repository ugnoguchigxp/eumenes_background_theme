import { expect, test } from "bun:test";
import { settled } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { blinking, motions } from "../scripts/people/motion";
import { clear, poses, stood } from "../scripts/people/pose";
import { bent, moved, type Stance } from "../scripts/people/rig";
import { reached } from "./people-cover.fixture";
import { model } from "./people.fixture";

const { rig, dress } = dresser(model);
const people = [
	{ seed: 1, age: 30 },
	{ seed: 2, age: 75 },
	{ seed: 3, age: 45, body: { weight: 3 } },
].map((asked) => dress(settled(asked)));
type One = (typeof people)[number];
const fitted = ({ made, pieces, person }: One, pose: string) =>
	clear(rig, made.joints, poses[pose]!.make(), [made, ...pieces], person);
/** The corners of a foot's sole, for how they move. */
const sole = ({ made }: One, side: "left" | "right") => {
	const feet = [`${side}_foot`, `${side}_toe_base`].map((name) =>
		rig.names.indexOf(name),
	);
	const picked: number[] = [];
	for (let v = model.head; v < model.corners; v++) {
		let held = 0;
		for (let k = 0; k < 4; k++)
			if (feet.includes(made.of[v * 4 + k]!)) held += made.hold[v * 4 + k]!;
		if (held > 250 && made.at[v * 3 + 1]! < 0.012) picked.push(v);
	}
	const at = Float32Array.from(
		picked.flatMap((v) => [...made.at.subarray(v * 3, v * 3 + 3)]),
	);
	const of = Uint8Array.from(
		picked.flatMap((v) => [...made.of.subarray(v * 4, v * 4 + 4)]),
	);
	const hold = Uint8Array.from(
		picked.flatMap((v) => [...made.hold.subarray(v * 4, v * 4 + 4)]),
	);
	return (stance: Stance) =>
		bent(at, { of, hold }, moved(rig, made.joints, stance));
};
const lowest = (at: Float32Array) => {
	let v = 0;
	for (let i = 0; i < at.length; i += 3) if (at[i + 1]! < at[v + 1]!) v = i;
	return v;
};

test("whatever the pose, both feet are on the floor", () => {
	for (const one of people)
		for (const pose of Object.keys(poses)) {
			const { made, person } = one;
			const stance = stood(rig, made.joints, fitted(one, pose), person.age);
			for (const side of ["left", "right"] as const) {
				const at = sole(one, side)(stance);
				expect(Math.abs(at[lowest(at) + 1]!) * 1000).toBeLessThan(4);
			}
		}
});

test("hands that hold each other before or behind the body are outside of it", () => {
	const hand = rig.names.indexOf("left_hand");
	const hips = rig.names.indexOf("hips");
	for (const one of people)
		for (const [pose, way] of [
			["front", 1],
			["behind", -1],
		] as const) {
			const { made, person } = one;
			const bones = moved(
				rig,
				made.joints,
				stood(rig, made.joints, fitted(one, pose), person.age),
			);
			const wrist = bent(
				made.joints.slice(hand * 3, hand * 3 + 3),
				{
					of: Uint8Array.of(hand, 0, 0, 0),
					hold: Uint8Array.of(255, 0, 0, 0),
				},
				bones,
			);
			let far = 0;
			for (const piece of [made, ...one.pieces]) {
				const at = bent(piece.at, piece, bones);
				for (let v = 0; v < at.length / 3; v++)
					if (
						piece.of[v * 4] === hips &&
						Math.abs(at[v * 3]!) < 0.06 &&
						Math.abs(at[v * 3 + 1]! - wrist[1]!) < 0.03
					)
						far = Math.max(far, at[v * 3 + 2]! * way);
			}
			expect(wrist[2]! * way).toBeGreaterThan(far);
		}
});

test("a walking stick stands on the floor its owner's shoes stand on", () => {
	for (const body of [{}, { height: 2 }, { height: -2.5, weight: 2 }]) {
		const one = dress(settled({ seed: 12, age: 78, pose: "cane", body }));
		const { made, person, fit, pieces } = one;
		const bones = moved(
			rig,
			made.joints,
			stood(rig, made.joints, fit, person.age),
		);
		const [stick, shoe] = ["cane", "shoes"].map((name) => {
			const piece = pieces.find((it) => it.name === name)!;
			const at = bent(piece.at, piece, bones);
			return at[lowest(at) + 1]!;
		}) as [number, number];
		expect(Math.abs(stick - shoe) * 1000).toBeLessThan(8);
	}
});

test("a hand in a pocket is behind the cloth", () => {
	for (const seed of [1, 7, 21]) {
		const { made, person, fit, pieces } = dress(
			settled({
				seed,
				age: 30,
				pose: "pockets",
				wear: { top: "tee", over: "none", bottom: "chinos" },
			}),
		);
		const bones = moved(
			rig,
			made.joints,
			stood(rig, made.joints, fit, person.age),
		);
		const cloth = pieces.find((it) => it.name === "chinos")!;
		const at = bent(cloth.at, cloth, bones);
		for (const side of ["left", "right"]) {
			const j = rig.names.indexOf(`${side}_hand_middle_2`);
			const [x, y, z] = bent(
				made.joints.slice(j * 3, j * 3 + 3),
				{ of: Uint8Array.of(j, 0, 0, 0), hold: Uint8Array.of(255, 0, 0, 0) },
				bones,
			);
			const from = [x!, y!, z!] as [number, number, number];
			expect(reached(at, cloth.index, from, [0, 0, 1])).toBeGreaterThan(0);
		}
	}
});

/** What somebody does, by name, from standing in `pose`. */
const doing = (one: One, pose: string) => {
	const { made, person } = one;
	const who = { rig, joints: made.joints, sight: made.sight, age: person.age };
	return Object.fromEntries(
		motions(who, fitted(one, pose)).map((it) => [it.name, it]),
	);
};

test("a foot that stands does not slide by more than two millimetres while the ground goes by, or three in a run", () => {
	const steps = 48;
	for (const one of people)
		for (const [name, stands, most] of [
			["walk", 0.62, 2],
			["run", 0.36, 3],
		] as const) {
			const { at, seconds, speed } = doing(one, "plain")[name]!;
			const foot = sole(one, "left");
			let last = foot(at(0));
			for (let i = 1; i / steps < stands; i++) {
				const now = foot(at((i / steps) * seconds));
				const v = lowest(now);
				const along = now[v + 2]! - last[v + 2]! + (speed * seconds) / steps;
				const across = now[v]! - last[v]!;
				expect(Math.hypot(along, across) * 1000).toBeLessThan(most);
				last = now;
			}
		}
});

test("whoever runs leaves the ground, and whoever walks does not", () => {
	const one = people[0]!;
	const { run, walk } = doing(one, "plain");
	const least = ({ at, seconds }: NonNullable<typeof run>) =>
		Array.from({ length: 24 }, (_, i) => {
			const now = at((i / 24) * seconds);
			return Math.min(
				...(["left", "right"] as const).map((side) => {
					const foot = sole(one, side)(now);
					return foot[lowest(foot) + 1]!;
				}),
			);
		});
	expect(Math.max(...least(run!))).toBeGreaterThan(0.02);
	expect(Math.max(...least(walk!))).toBeLessThan(0.01);
});

test("one hand waves beside the head: a free one, or one that comes out of its pocket for it", () => {
	const one = people[0]!;
	const { joints } = one.made;
	const at = (name: string, stance: Stance) => {
		const j = rig.names.indexOf(name);
		return bent(
			joints.slice(j * 3, j * 3 + 3),
			{ of: Uint8Array.of(j, 0, 0, 0), hold: Uint8Array.of(255, 0, 0, 0) },
			moved(rig, joints, stance),
		)[1]!;
	};
	for (const pose of ["plain", "pocket", "pockets"] as const) {
		const wave = doing(one, pose).wave!;
		const raised = (second: number) =>
			["left", "right"].filter(
				(side) =>
					at(`${side}_hand`, wave.at(second)) >
					at(`${side}_arm`, wave.at(second)),
			).length;
		expect([pose, raised(0), raised(1.8)]).toEqual([pose, 0, 1]);
	}
});

test("a motion ends where it began, with the eyes open", () => {
	for (const { at, seconds } of Object.values(doing(people[0]!, "plain"))) {
		const [from, to] = [at(0), at(seconds)];
		expect(from.hips.distanceTo(to.hips)).toBeLessThan(1e-6);
		for (const [name, turn] of from.turns)
			expect(turn.angleTo(to.turns.get(name)!)).toBeLessThan(1e-5);
		const shut = blinking(seconds);
		expect([shut(0), shut(seconds)]).toEqual([0, 0]);
		expect(shut(1.3)).toBe(seconds > 2 ? 1 : 0);
	}
});
