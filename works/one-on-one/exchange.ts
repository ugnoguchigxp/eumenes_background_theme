/**
 * Who does what when: all in seconds of the fight, which the film goes through faster and slower (./main.ts). Ash stands
 * on the left, his left side ahead; Bo on the right with his right side ahead, so that both are open to whoever watches.
 */
import { Vector3 } from "three";
import type { Built } from "../../scripts/play/acting/built";
import {
	bodied,
	type Hand,
	type Moves,
	type Place,
	type V,
} from "../../film/fighting/body";
import { balanced, type Shift } from "../../film/fighting/balance";
import { writing } from "../../film/fighting/writing";
import { guard, lead, rear } from "./moves";

/** When each blow lands, or goes by. */
export const BLOWS = {
	jab: 1.06,
	straight: 1.56,
	counter: 2.3,
	belly: 2.68,
	hook: 3.14,
	swing: 5.52,
	kick: 6.27,
	floor: 6.98,
} as const;
export const LONG = 9;

/** From the skin that is hit back to the middle of the palm of a fist, in metres. */
const KNUCKLES = 0.05;

export function exchange(ashBuilt: Built, boBuilt: Built) {
	const [ash, bo] = [writing("left"), writing("right")];
	/** Where something of the other is at a second, and so far from there on the stage. */
	const on = (
		whose: () => { mark: ReturnType<typeof bodied>["mark"]; built: Built },
		other: () => ReturnType<typeof bodied>,
		second: number,
		place: "face" | "cheek" | "belly" | "arms",
		off: V = [0, 0, 0],
	): Place => {
		/** (It is the same all the while, as long as the other is not moved.) */
		let last: { one: unknown; at: Vector3 } | undefined;
		return () => {
			const one = whose() as ReturnType<typeof bodied>;
			if (last?.one === one) return last.at.clone();
			const [head, low, breast] = ["head", "spine_1", "spine_3"].map((it) =>
				one.rest(it),
			) as [Vector3, Vector3, Vector3];
			const { face } = one.built.stature;
			const [bone, at]: [string, V] =
				place === "face"
					? ["head", [0, head.y + 0.035, face - 0.03]]
					: place === "cheek"
						? ["head", [0, head.y + 0.05, face - 0.07]]
						: place === "belly"
							? ["spine_1", [0, low.y + 0.03, low.z + 0.14]]
							: ["spine_3", [0, breast.y + 0.36, breast.z + 0.33]];
			last = {
				one,
				at: one
					.mark(second, other().faceAt(second), bone, at)
					.add(new Vector3(...off)),
			};
			return last.at.clone();
		};
	};
	const onBo = (second: number, place: "face" | "cheek" | "belly", off: V) =>
		on(
			() => right,
			() => left,
			second,
			place,
			off,
		);
	const onAsh = (second: number, place: "face" | "arms", off: V) =>
		on(
			() => left,
			() => right,
			second,
			place,
			off,
		);
	/** A fist that goes straight there, its back up. */
	const fist = (at: V | Place, more: Partial<Hand> = {}): Hand => ({
		at,
		into: [-0.2, -1, 0],
		along: [-0.1, 0, 1],
		aside: 60,
		low: 0.7,
		curl: 3.4,
		push: 16,
		thrust: 1,
		...more,
	});

	// ---- They stand, and come nearer.
	ash.key(0, guard(-0.72), "stop");
	bo.key(0, guard(-0.74), "stop");
	ash.step("left", [0.3, 0.46], { ...guard(-0.66).left! }, 0.03);
	ash.step("right", [0.42, 0.58], { ...guard(-0.66).right! }, 0.03);
	ash.key(0.6, { hips: [-0.66, 0, 0.075] });

	// ---- Bo's jab: Ash's head is no longer there.
	const j = BLOWS.jab;
	bo.key(j - 0.34, {
		hips: [-0.74, 0, 0.09],
		turn: [-40, 5, 0],
		chest: [0, 12, 0],
	});
	bo.key(j - 0.2, { leftHand: { ...lead, at: [-0.26, 0.06, 0.6] } });
	bo.step("right", [j - 0.26, j - 0.02], { at: [-0.02, 0.06], yaw: 8 }, 0.05);
	bo.key(
		j,
		{ hips: [-0.34, 0, 0.13], turn: [-50, 8, 0], chest: [-16, 12, 0] },
		"flow",
		{ turn: -0.05, chest: -0.02 },
	);
	bo.key(
		j,
		{ leftHand: fist(onAsh(j - 0.3, "face", [0.02, -0.02, 0])) },
		"hit",
	);
	bo.step(
		"left",
		[j - 0.04, j + 0.14],
		{ at: [-0.62, -0.16], yaw: 48, heel: 26 },
		0.03,
	);
	bo.key(j + 0.26, { leftHand: { ...lead, at: [-0.2, 0, 0.62] } });

	ash.key(j - 0.2, {
		head: [0, 7, 0, 1],
		chest: [4, 11, 0],
		turn: [-36, 5, 0],
	});
	ash.key(j - 0.01, {
		hips: [-0.74, -0.05, 0.16],
		turn: [-52, 3, 6],
		chest: [-10, 6, 24],
		head: [0, 8, 8, 1],
		leftHand: { ...lead, at: [-0.34, 0.1, 0.6] },
	});
	ash.step(
		"right",
		[j + 0.02, j + 0.2],
		{ at: [-1.2, -0.16], yaw: -44, heel: 24 },
		0.05,
	);
	ash.step(
		"left",
		[j + 0.1, j + 0.28],
		{ at: [-0.74, 0.1], yaw: -12, heel: 4 },
		0.05,
	);

	// ---- His straight from behind: on both arms, and it moves Ash back.
	const s = BLOWS.straight;
	bo.key(s - 0.2, {
		hips: [-0.48, 0, 0.12],
		turn: [-62, 6, 0],
		chest: [-14, 12, 0],
		rightHand: { ...rear, at: [-0.05, 0.02, 0.22], aside: 40, low: 1 },
	});
	bo.key(
		s,
		{
			hips: [-0.41, 0, 0.16],
			turn: [-2, 11, 0],
			chest: [8, 10, 0],
			leftHand: { ...lead, at: [-0.3, 0.1, 0.48] },
		},
		"flow",
		{ hips: -0.03 },
	);
	bo.key(s + 0.07, {
		hips: [-0.36, 0, 0.17],
		turn: [18, 12, 0],
		chest: [24, 11, 0],
	});
	bo.key(
		s,
		{ rightHand: fist(onAsh(s, "arms", [0.02, 0, 0]), { push: 20 }) },
		"hit",
	);
	bo.key(s + 0.05, {
		rightHand: fist(onAsh(s, "arms", [-0.07, 0, 0]), { push: 20 }),
	});
	bo.step(
		"left",
		[s - 0.16, s + 0.06],
		{ at: [-0.5, -0.16], yaw: 16, heel: 48 },
		0,
	);
	bo.key(s + 0.34, { rightHand: rear, leftHand: lead });

	const cover = (near: number): Hand => ({
		at: [-0.36, 0.4, near],
		into: [-0.35, 0, -1],
		along: [-0.12, 1, 0.1],
		aside: 8,
		low: 1.7,
		curl: 3.4,
	});
	const covered: Moves = {
		leftHand: cover(0.62),
		rightHand: cover(0.62),
		head: [0, 22, 0, 0.75],
		chest: [4, 20, 0],
		hips: [-0.96, 0, 0.17],
		turn: [-14, 6, 0],
	};
	ash.key(s - 0.16, {
		hips: [-0.98, 0, 0.12],
		turn: [-30, 5, 0],
		chest: [4, 12, 0],
		head: [0, 10, 0, 1],
	});
	ash.key(s - 0.03, { ...covered, face: { angry: 1, shut: 0.35 } });
	ash.key(s, covered, "hit");
	// (His arms give way as far as the fist goes on, and no faster: the rest of him takes it up after them.)
	ash.key(s + 0.06, { leftHand: cover(0.52), rightHand: cover(0.52) });
	ash.key(s + 0.12, {
		leftHand: cover(0.44),
		rightHand: cover(0.4),
		head: [0, 8, 0, 0.75],
		chest: [4, 4, 0],
	});
	ash.key(s + 0.14, { turn: [-20, -3, 0] });
	ash.key(s + 0.3, {
		hips: [-1.28, 0, 0.18],
		chest: [4, 14, 0],
		face: { angry: 1 },
	});
	// (His soles slide.)
	ash.step("left", [s, s + 0.3], { at: [-1, 0.12], yaw: -10 }, 0);
	ash.step(
		"right",
		[s, s + 0.26],
		{ at: [-1.52, -0.17], yaw: -40, heel: 30 },
		0,
	);

	// ---- Ash comes back at him: one in the face.
	const c = BLOWS.counter;
	bo.step(
		"right",
		[s + 0.3, s + 0.48],
		{ at: [-0.14, 0.08], yaw: 14, heel: 4 },
		0.04,
	);
	bo.step(
		"left",
		[s + 0.36, s + 0.56],
		{ at: [-0.6, -0.15], yaw: 44, heel: 20 },
		0.04,
	);
	bo.key(c - 0.18, { ...body(guard(-0.4)) });
	ash.key(c - 0.32, {
		leftHand: lead,
		rightHand: rear,
		hips: [-1.22, 0, 0.18],
		turn: [-34, 8, 0],
		chest: [6, 14, 0],
		head: [0, 8, 0, 1],
	});
	ash.step("left", [c - 0.34, c - 0.04], { at: [-0.3, 0.08], yaw: -6 }, 0.07);
	ash.key(
		c,
		{ hips: [-0.7, 0, 0.14], turn: [-52, 9, 0], chest: [-18, 10, 0] },
		"flow",
		{ turn: -0.05, chest: -0.02 },
	);
	ash.key(c, { leftHand: fist(onBo(c, "face", [-KNUCKLES, 0, 0])) }, "hit");
	ash.key(c + 0.05, {
		leftHand: fist(onBo(c, "face", [0.07 - KNUCKLES, 0.02, 0])),
	});
	ash.step(
		"right",
		[c - 0.08, c + 0.14],
		{ at: [-0.86, -0.16], yaw: -44, heel: 34 },
		0.04,
	);
	ash.key(c + 0.3, { leftHand: { ...lead, at: [-0.24, 0.05, 0.6] } });

	bo.key(c, { ...body(guard(-0.4)) }, "burst", {
		chest: 0.02,
		turn: 0.03,
		hips: 0.03,
		leftHand: 0.03,
		rightHand: 0.03,
	});
	bo.key(c + 0.02, { face: { hurt: 1, shut: 1, gasps: 0.6 } });
	bo.key(c + 0.09, { head: [-8, -34, 6, 0] });
	bo.key(c + 0.15, {
		hips: [-0.48, 0, 0.07],
		turn: [-34, -6, 0],
		chest: [6, -9, 0],
		leftHand: { ...lead, at: [0.02, -0.12, 0.72], curl: 1.8 },
		rightHand: { ...rear, at: [-0.05, -0.1, 0.55], curl: 1.8 },
	});

	// ---- And one in the belly, that folds him up. Ash's head goes past his on the far side.
	const b = BLOWS.belly;
	ash.key(b - 0.17, {
		hips: [-0.66, 0.06, 0.26],
		turn: [-60, 14, -4],
		chest: [-10, 16, -8],
		rightHand: {
			...rear,
			at: [0.12, -0.42, 0.12],
			into: [-0.8, 0.4, 0],
			along: [0, -0.1, 1],
			aside: 20,
			low: 0.6,
		},
	});
	ash.key(
		b,
		{ hips: [-0.49, 0.1, 0.29], turn: [16, 14, -8], chest: [16, 10, -12] },
		"flow",
		{ hips: -0.03 },
	);
	ash.key(b + 0.07, { turn: [34, 14, -8], chest: [28, 10, -12] });
	const low = { into: [-0.6, -0.8, 0], aside: 30, low: 0.8 } as const;
	ash.key(
		b,
		{ rightHand: fist(onBo(b, "belly", [-KNUCKLES, 0, 0]), low) },
		"hit",
	);
	ash.key(b + 0.07, {
		rightHand: fist(onBo(b, "belly", [0.1 - KNUCKLES, 0.05, 0]), low),
	});
	// (The left foot goes on, and out to that side, under all that leans there.)
	ash.step(
		"left",
		[b - 0.24, b - 0.06],
		{ at: [-0.2, 0.22], yaw: -12, heel: 6 },
		0.03,
	);
	ash.step(
		"right",
		[b - 0.14, b + 0.06],
		{ at: [-0.8, -0.16], yaw: -8, heel: 52 },
		0,
	);
	bo.key(
		b,
		{
			hips: [-0.47, 0, 0.09],
			turn: [-34, 0, 0],
			chest: [6, 2, 0],
			head: [-4, -12, 2, 0.4],
			leftHand: { ...lead, at: [0.22, 0.14, 0.56], curl: 2.4 },
			rightHand: { ...rear, at: [-0.15, 0, 0.5], curl: 2.4 },
			face: { hurt: 0.8, shut: 0.3 },
		},
		"burst",
		{ head: 0.02, leftHand: 0.03, rightHand: 0.03 },
	);
	const holds = (at: V): Hand => ({
		at,
		into: [-0.2, 0.2, -1],
		along: [-1, -0.1, 0.1],
		aside: 50,
		low: 1,
		curl: 1.2,
	});
	const folded: Moves = {
		leftHand: holds([-0.35, -0.5, 0.45]),
		rightHand: holds([-0.42, -0.62, 0.36]),
	};
	bo.key(b + 0.02, { face: { hurt: 1, gasps: 1, shut: 0.45 } });
	bo.key(b + 0.13, {
		hips: [-0.72, 0, 0.05],
		turn: [-26, 24, 0],
		chest: [4, 38, -6],
	});
	bo.key(b + 0.2, { head: [0, -18, 0, 0], ...folded });
	bo.step(
		"right",
		[b + 0.02, b + 0.2],
		{ at: [-0.46, 0.1], yaw: 18, heel: 20 },
		0.03,
	);
	bo.step(
		"left",
		[b + 0.04, b + 0.24],
		{ at: [-0.92, -0.14], yaw: 40, heel: 30 },
		0.03,
	);

	// ---- The hook, round into the side of his face.
	const h = BLOWS.hook;
	ash.key(b + 0.24, { rightHand: rear });
	ash.key(h - 0.18, {
		hips: [-0.5, 0.08, 0.22],
		turn: [30, 8, -4],
		chest: [22, 12, -8],
		leftHand: {
			at: [0.34, -0.12, 0.42],
			into: [-0.3, -1, 0],
			along: [-0.1, 0, 1],
			aside: 80,
			low: 0.3,
			curl: 3.4,
		},
	});
	ash.step(
		"left",
		[h - 0.26, h - 0.1],
		{ at: [-0.14, 0.18], yaw: -20, heel: 18 },
		0.04,
	);
	ash.key(
		h,
		{ hips: [-0.41, 0.04, 0.17], turn: [-28, 6, 0], chest: [-18, 10, 0] },
		"flow",
	);
	ash.key(h + 0.06, { turn: [-50, 6, 1], chest: [-28, 10, 1] });
	ash.key(h, { leftHand: hooked(onBo(h, "cheek", [-0.02, 0, -0.1])) }, "hit");
	ash.key(h + 0.06, { leftHand: hooked(onBo(h, "cheek", [0.02, 0.01, 0.03])) });
	ash.key(h + 0.2, {
		hips: [-0.4, 0.02, 0.16],
		turn: [-68, 6, 2],
		chest: [-26, 10, 2],
		leftHand: {
			at: [-0.62, -0.02, 0.72],
			into: [-0.1, -0.5, -1],
			along: [-1, 0.2, 0],
			aside: 70,
			low: 0.5,
			curl: 3.4,
		},
	});

	// (From here on Bo's left is his left: the one towards us.)
	bo.key(
		h,
		{
			hips: [-0.76, 0, 0.09],
			turn: [-24, 20, 0],
			chest: [4, 36, 0],
			head: [0, -14, 0, 0.3],
			face: { hurt: 1, gasps: 0.6, shut: 0.2 },
			...folded,
		},
		"burst",
		{ chest: 0.03, turn: 0.05, hips: 0.05, leftHand: 0.06, rightHand: 0.06 },
	);
	bo.plain(h + 0.02, { face: { hurt: 1, gasps: 0.8, shut: 1 } });
	bo.plain(h + 0.09, { head: [62, 4, -26, 0] });
	bo.plain(h + 0.2, { chest: [34, 22, -12], turn: [62, 14, -10] }, "flow", {
		turn: 0.05,
	});
	bo.plain(h + 0.3, {
		rightHand: {
			at: [0.1, 0.05, 0.75],
			into: [0, -1, 0],
			along: [-0.4, -0.1, 1],
			aside: 60,
			low: 0.6,
			curl: 0.7,
			limp: 1,
		},
		leftHand: {
			at: [0.75, -0.1, 0.1],
			into: [0, -1, 0],
			along: [1, -0.2, 0],
			aside: 60,
			low: 0.6,
			curl: 0.7,
			limp: 1,
		},
		hips: [-0.94, 0.14, 0.14],
	});
	bo.step("left", [h + 0.08, h + 0.34], { at: [-1.12, 0.28], yaw: 70 }, 0.08);
	bo.step(
		"right",
		[h + 0.32, h + 0.58],
		{ at: [-0.98, -0.1], yaw: 30, heel: 10 },
		0.08,
	);
	bo.plain(h + 0.58, {
		hips: [-1.24, 0.12, 0.2],
		turn: [44, 28, -8],
		chest: [14, 32, -6],
		head: [20, 10, -8, 0],
		face: { hurt: 1, gasps: 0.6, shut: 0.7 },
		rightHand: {
			at: [0.1, -0.7, 0.5],
			into: [0, -1, 0],
			along: [0, -0.6, 1],
			aside: 50,
			low: 0.6,
			curl: 1,
			limp: 1,
		},
		leftHand: {
			at: [0.4, -0.7, 0.2],
			into: [0, -1, 0],
			along: [0.4, -0.8, 0.6],
			aside: 50,
			low: 0.6,
			curl: 1,
			limp: 1,
		},
	});
	bo.step(
		"left",
		[h + 0.6, h + 0.84],
		{ at: [-1.4, 0.26], yaw: 50, heel: 24 },
		0.06,
	);
	bo.step(
		"right",
		[h + 0.86, h + 1.08],
		{ at: [-0.92, -0.02], yaw: 34, heel: 6 },
		0.06,
	);
	// He stays bent, a hand on his knee; the back of the other goes over his mouth.
	bo.plain(h + 0.96, {
		hips: [-1.32, 0.02, 0.23],
		turn: [30, 32, 0],
		chest: [6, 26, 0],
		head: [0, 14, 0, 0.2],
		face: { hurt: 0.8, gasps: 0.5, shut: 0.2 },
		rightHand: {
			at: [-0.1, -0.86, 0.42],
			into: [-0.2, -1, -0.2],
			along: [-0.2, -0.5, 1],
			aside: 60,
			low: 0.4,
			curl: 0.8,
		},
		leftHand: {
			at: [-0.5, 0.1, 0.5],
			into: [0.3, -0.3, 1],
			along: [-1, 0.2, 0],
			aside: 70,
			low: 0.8,
			curl: 2.4,
		},
		bobs: 0,
	});
	bo.plain(h + 1.22, {
		hips: [-1.28, 0.04, 0.21],
		leftHand: {
			at: [-0.2, -0.05, 0.62],
			into: [0.3, -0.3, 1],
			along: [-1, 0.3, 0.2],
			aside: 70,
			low: 0.8,
			curl: 2.8,
		},
		head: [-6, 0, 4, 0.85],
		face: { angry: 1, hurt: 0.2 },
	});

	ash.key(h + 0.5, { ...body(guard(-0.52)) });
	ash.step(
		"right",
		[h + 0.3, h + 0.48],
		{ at: [-0.74, -0.15], yaw: -46, heel: 22 },
		0.05,
	);
	ash.step(
		"left",
		[h + 0.36, h + 0.54],
		{ at: [-0.28, 0.1], yaw: -14, heel: 6 },
		0.04,
	);
	// (He comes after him, a feint ahead of it; and back again, as he sees him gather himself.)
	ash.step(
		"left",
		[h + 0.66, h + 0.8],
		{ at: [-0.02, 0.1], yaw: -14, heel: 6 },
		0.04,
	);
	ash.step(
		"right",
		[h + 0.74, h + 0.9],
		{ at: [-0.5, -0.15], yaw: -46, heel: 24 },
		0.04,
	);
	ash.key(h + 0.86, {
		...body(guard(-0.3)),
		hips: [-0.28, 0, 0.13],
		turn: [-26, 7, 0],
		chest: [10, 14, 0],
		rightHand: { ...rear, at: [-0.3, 0.08, 0.6] },
	});
	ash.key(h + 1.04, { ...body(guard(-0.32)), turn: [-42, 5, 0] });
	ash.step(
		"right",
		[h + 1.2, h + 1.36],
		{ at: [-0.86, -0.15], yaw: -46, heel: 22 },
		0.04,
	);
	ash.step(
		"left",
		[h + 1.28, h + 1.46],
		{ at: [-0.38, 0.1], yaw: -14, heel: 6 },
		0.04,
	);
	ash.key(h + 1.46, { ...body(guard(-0.6)) });

	// ---- He comes running with all he has; Ash goes under it, and out on our side.
	const w = BLOWS.swing;
	const ready = (at: V): Hand => ({
		at,
		into: [-0.9, 0, -0.4],
		along: [-0.2, 0.5, 0.8],
		aside: 30,
		low: 1,
		curl: 3.4,
	});
	bo.plain(w - 0.86, {
		hips: [-1.2, 0.1, 0.16],
		turn: [30, 16, 0],
		chest: [8, 16, 0],
		head: [0, 0, 0, 1],
		face: { angry: 1, gasps: 0.3 },
		rightHand: ready([-0.2, 0, 0.6]),
		leftHand: ready([0.1, -0.2, 0.4]),
	});
	bo.step("left", [w - 0.78, w - 0.48], { at: [-0.78, 0.16], yaw: 14 }, 0.12);
	bo.step("right", [w - 0.44, w - 0.12], { at: [-0.1, -0.1], yaw: 10 }, 0.12);
	bo.plain(w - 0.46, {
		hips: [-0.94, 0.06, 0.12],
		turn: [40, 18, 0],
		chest: [22, 6, 0],
	});
	bo.plain(w - 0.24, {
		hips: [-0.7, 0.02, 0.12],
		turn: [54, 10, -4],
		chest: [34, 0, -4],
		leftHand: {
			at: [0.72, 0.16, -0.28],
			into: [0, -0.5, 1],
			along: [1, 0.3, 0.2],
			aside: 90,
			low: 0.2,
			curl: 3.4,
		},
		rightHand: {
			at: [0, 0.1, 0.72],
			into: [-0.6, -0.6, 0],
			along: [-0.2, 0.3, 1],
			aside: 50,
			low: 0.8,
			curl: 3.4,
		},
		face: { angry: 1, gasps: 1 },
	});
	bo.plain(
		w,
		{ hips: [-0.42, -0.02, 0.16], turn: [-14, 14, 4], chest: [-30, 10, 6] },
		"flow",
		{ turn: -0.03 },
	);
	bo.plain(w, {
		leftHand: {
			at: [-0.1, 0.38, 0.94],
			into: [-0.2, -1, 0],
			along: [-0.6, 0, 0.9],
			aside: 86,
			low: 0.1,
			curl: 3.4,
			push: 18,
		},
	});
	bo.plain(w + 0.16, {
		hips: [-0.34, -0.06, 0.2],
		turn: [-58, 18, 8],
		chest: [-34, 16, 8],
		head: [-12, 8, 0, 0.1],
		leftHand: {
			at: [-0.86, -0.1, 0.42],
			into: [0, -1, -0.3],
			along: [-1, -0.1, 0.1],
			aside: 86,
			low: 0.2,
			curl: 3,
		},
		rightHand: {
			at: [0.2, -0.3, 0.2],
			into: [-0.8, 0, -0.4],
			along: [0, 0, 1],
			aside: 30,
			low: 0.8,
			curl: 2.6,
		},
	});
	bo.step(
		"left",
		[w - 0.06, w + 0.2],
		{ at: [-0.52, 0.14], yaw: -30, heel: 40 },
		0.03,
	);

	ash.key(w - 0.44, { ...body(guard(-0.62)) });
	ash.step(
		"right",
		[w - 0.3, w - 0.08],
		{ at: [-0.88, -0.46], yaw: -40, heel: 30 },
		0.04,
	);
	ash.key(w - 0.03, {
		hips: [-0.7, -0.26, 0.42],
		turn: [-30, 34, 8],
		chest: [0, 32, 6],
		head: [0, 4, 0, 0.35],
		leftHand: { ...lead, at: [-0.3, 0.16, 0.56] },
		rightHand: { ...rear, at: [-0.4, 0.18, 0.46] },
	});
	ash.key(w + 0.14, {
		hips: [-0.7, -0.32, 0.34],
		turn: [-16, 20, 0],
		chest: [4, 20, -6],
		head: [0, -8, 0, 1],
	});
	ash.step(
		"left",
		[w + 0.02, w + 0.2],
		{ at: [-0.62, -0.18], yaw: 10, heel: 12 },
		0.04,
	);

	// ---- Up from there, round on the left foot, and the right one goes to his head.
	const k = BLOWS.kick;
	ash.plain(k - 0.36, {
		hips: [-0.7, -0.28, 0.12],
		turn: [-30, 6, 0],
		chest: [-8, 10, 0],
		head: [0, 4, 0, 1],
		leftHand: lead,
		rightHand: rear,
		bobs: 0,
	});
	ash.plain(
		k - 0.34,
		{
			right: { at: [-0.88, -0.46], yaw: -30, heel: 46 },
			left: { at: [-0.62, -0.18], yaw: 10, heel: 12 },
		},
		"stop",
	);
	ash.plain(k - 0.13, {
		hips: [-0.66, -0.24, 0.03],
		turn: [30, -4, -20],
		chest: [-24, 8, 8],
		left: { at: [-0.62, -0.18], yaw: 60, heel: 20 },
		right: {
			at: [-0.62, -0.78],
			up: 0.78,
			yaw: 20,
			heel: 50,
			roll: -50,
			loose: 0.8,
			knee: [0.7, 0.2, 1],
		},
	});
	ash.plain(
		k,
		{
			hips: [-0.63, -0.2, 0.01],
			turn: [76, -8, -42],
			chest: [-34, 10, 12],
			left: { at: [-0.62, -0.18], yaw: 108, heel: 24 },
			leftHand: { ...lead, at: [-0.2, 0, 0.5] },
			rightHand: {
				at: [0.55, -0.45, -0.1],
				into: [-0.5, 0, 0.4],
				along: [0.3, -0.8, 0.2],
				aside: 40,
				low: 0.4,
				curl: 3,
			},
		},
		"flow",
		{ turn: -0.02, hips: -0.03 },
	);
	ash.plain(
		k,
		{
			right: {
				at: [0.18, -0.12],
				up: 1.46,
				loose: 1,
				knee: [0.1, 0.2, 1],
			},
		},
		"hit",
	);
	ash.plain(k + 0.08, {
		right: {
			at: [0.1, 0.34],
			up: 1.32,
			loose: 1,
			knee: [0.1, 0.2, 1],
		},
		turn: [98, -6, -34],
	});
	// (And back behind him, the way that it came.)
	ash.plain(k + 0.32, {
		hips: [-0.66, -0.12, 0.05],
		turn: [44, 2, -14],
		chest: [-10, 10, 4],
		left: { at: [-0.62, -0.18], yaw: 60, heel: 10 },
		right: {
			at: [-0.5, -0.06],
			up: 0.56,
			yaw: 40,
			heel: 50,
			loose: 0.8,
			knee: [0.2, 1, 0.5],
		},
	});
	const over = guard(-0.86);
	ash.plain(
		k + 0.64,
		{
			...body(over),
			head: [0, 10, 0, 1],
			right: { at: [-1.1, -0.2], yaw: -40, heel: 24 },
			left: { at: [-0.62, -0.18], yaw: 14, heel: 10 },
			face: { angry: 0.9 },
			bobs: 0,
		},
		"stop",
	);
	ash.step(
		"left",
		[k + 0.7, k + 0.92],
		{ at: [-0.62, 0.06], yaw: -10, heel: 4 },
		0.05,
	);
	// He sees that it is over: the fists come down with his breath.
	ash.plain(k + 1.5, {
		hips: [-0.86, 0, 0.08],
		turn: [-34, 5, 0],
		chest: [4, 10, 0],
		head: [0, 8, 0, 1],
		leftHand: { ...lead, at: [-0.26, 0.04, 0.7] },
		rightHand: { ...rear, at: [-0.4, 0.04, 0.5] },
		face: { angry: 0.7 },
	});
	const hangs: Hand = {
		at: [0.2, -0.88, 0.24],
		into: [-1, 0, 0],
		along: [0, -1, 0.2],
		aside: 30,
		low: 0.4,
		curl: 2.4,
	};
	ash.plain(k + 2.3, {
		hips: [-0.86, 0, 0.03],
		turn: [-26, 2, 0],
		chest: [4, 5, 0],
		head: [0, 6, 0, 1],
		leftHand: hangs,
		rightHand: hangs,
		face: { angry: 0.3 },
	});

	bo.plain(k - 0.3, {
		hips: [-0.33, -0.03, 0.17],
		turn: [-44, 16, 4],
		chest: [-18, 14, 4],
		head: [10, 6, 0, 0.3],
		face: { angry: 0.8, gasps: 0.4 },
	});
	bo.plain(
		k,
		{
			hips: [-0.36, 0, 0.2],
			turn: [-14, 12, 0],
			chest: [4, 12, 0],
			head: [10, 4, 0, 0.8],
			leftHand: {
				at: [0.1, -0.5, 0.5],
				into: [-0.8, 0, -0.4],
				along: [0, 0.1, 1],
				aside: 30,
				low: 1,
				curl: 2.6,
			},
			rightHand: {
				at: [0.2, -0.5, 0.45],
				into: [-0.8, 0, -0.4],
				along: [0, 0, 1],
				aside: 30,
				low: 1,
				curl: 2.4,
			},
			face: { angry: 0.2, gasps: 0.8 },
		},
		"burst",
		{ chest: 0.02, turn: 0.05, hips: 0.07, leftHand: 0.05, rightHand: 0.05 },
	);
	// ---- All strength is gone from him: the head goes first, and the rest hangs from it.
	bo.plain(k + 0.02, { face: { shut: 0.9, gasps: 0.7, hurt: 0.6 } });
	bo.plain(k + 0.08, { head: [-60, 4, 34, 0] });
	bo.plain(k + 0.2, { chest: [-22, -4, 26], turn: [-26, 4, 14] });
	bo.plain(k + 0.26, {
		hips: [-0.46, -0.1, 0.2],
		leftHand: {
			at: [0.4, -0.3, 0.7],
			into: [0, -1, 0],
			along: [0.2, -0.4, 1],
			aside: 60,
			low: 0.4,
			curl: 0.8,
			limp: 1,
		},
		rightHand: {
			at: [0.6, -0.6, 0.2],
			into: [0, -1, 0],
			along: [0.6, -0.8, 0.2],
			aside: 60,
			low: 0.4,
			curl: 0.8,
			limp: 1,
		},
	});
	bo.plain(k + 0.44, {
		hips: [-0.6, -0.24, 0.42],
		turn: [-36, 0, 38],
		chest: [-14, -2, 24],
		head: [-34, -8, 30, 0],
		face: { shut: 1, gasps: 0.6 },
	});
	const f = BLOWS.floor;
	bo.plain(
		k + 0.5,
		{
			left: { at: [-0.52, 0.14], yaw: -20, heel: 52 },
			right: { at: [-0.1, -0.1], heel: 30 },
			lies: 0,
		},
		"stop",
	);
	bo.plain(
		f,
		{
			hips: [-0.78, -0.44, 0.78],
			turn: [-46, -8, 96],
			chest: [-8, 0, 2],
			head: [-10, -6, 24, 0],
			lies: 1,
			leftHand: {
				at: [-0.1, -0.1, 0.75],
				into: [0, -1, 0.3],
				along: [-0.3, 0, 1],
				aside: 60,
				low: 0.4,
				curl: 0.8,
				limp: 1,
			},
			rightHand: {
				at: [-0.2, 0.6, 0.6],
				into: [0.2, 0, -1],
				along: [0, 1, 0.5],
				aside: 0,
				low: 1.8,
				curl: 0.8,
				limp: 1,
			},
		},
		"hit",
		{ head: 0.05, leftHand: 0.09, rightHand: -0.02 },
	);
	bo.plain(f + 0.06, {
		left: {
			at: [-0.36, 0.04],
			yaw: -60,
			up: 0.14,
			heel: 20,
			loose: 1,
			knee: [0.7, 0.3, 1],
		},
		right: {
			at: [-0.14, -0.24],
			up: 0.02,
			yaw: -50,
			heel: 10,
			loose: 1,
			knee: [0.2, 0.2, 1],
		},
	});
	bo.plain(f + 0.1, { hips: [-0.8, -0.46, 0.76], head: [-10, -14, 6, 0] });
	bo.plain(f + 0.26, {
		leftHand: {
			at: [0.72, 0.16, 0.4],
			into: [0, 0, 1],
			along: [1, 0.2, 0],
			aside: 60,
			low: 0.35,
			curl: 0.8,
			limp: 1,
		},
		rightHand: {
			at: [-0.02, 0.7, 0.42],
			into: [0.2, 0, 0.2],
			along: [0.2, 1, 0.3],
			aside: 40,
			low: 3,
			curl: 0.8,
			limp: 1,
		},
	});
	// On to his back: one leg falls out, the other lies as it fell.
	bo.plain(
		f + 0.46,
		{
			hips: [-0.82, -0.44, 0.8],
			turn: [-50, -78, 86],
			chest: [4, 4, 0],
			head: [26, -30, 10, 0],
			face: { shut: 1, gasps: 0.45 },
			leftHand: {
				at: [0.66, 0.12, -0.6],
				into: [0, 0, 1],
				along: [1, 0.2, 0],
				aside: 60,
				low: 0.3,
				curl: 0.9,
				limp: 1,
			},
			rightHand: {
				at: [0.45, 0.72, -0.2],
				into: [0, 0, 1],
				along: [0.5, 1, 0.1],
				aside: 95,
				low: 1.6,
				curl: 0.8,
				limp: 1,
			},
		},
		"stop",
		{ leftHand: 0.06, head: 0.06 },
	);
	bo.plain(
		f + 0.5,
		{
			left: {
				at: [-0.24, 0.1],
				up: 0.035,
				yaw: -20,
				heel: -30,
				loose: 1,
				knee: [1, 0, 0.3],
			},
			right: {
				at: [0.02, -0.3],
				up: 0.08,
				yaw: -20,
				heel: -55,
				loose: 1,
				knee: [0.4, 0, 1],
			},
		},
		"stop",
	);

	const tracks = { ash: ash.tracks(), bo: bo.tracks() };
	let left = bodied(ashBuilt, tracks.ash, 1);
	let right = bodied(boBuilt, tracks.bo, -1);
	function at(second: number) {
		const [a, b] = [left.faceAt(second), right.faceAt(second)];
		const ash = left.begun(second, b);
		const bo = right.begun(second, a);
		for (const side of ["left", "right"] as const) {
			ash.arm(side, bo);
			bo.arm(side, ash);
		}
		return { ash, bo };
	}
	/** (What one of them aims at goes by where the other has been moved to.) */
	function put([ashShift, boShift]: readonly [Shift, Shift]) {
		left = bodied(ashBuilt, tracks.ash, 1, { shift: ashShift });
		right = bodied(boBuilt, tracks.bo, -1, { shift: boShift });
		return (second: number) => {
			const { ash, bo } = at(second);
			return [ash, bo];
		};
	}
	const shifts = balanced(put, {
		long: LONG,
		lost: [BLOWS.kick + 0.02, LONG],
		hits: [s, c, b, h, k],
	});
	put(shifts);
	return { tracks, shifts, left, right, at };
}

/** Of a stance, all but the feet: these go by steps of their own. */
const body = ({
	left: _left,
	right: _right,
	...rest
}: ReturnType<typeof guard>) => rest;
/** A fist at the end of a bent arm that comes round from the side. */
const hooked = (at: Place): Hand => ({
	at,
	into: [-0.1, -1, 0.1],
	along: [-0.95, 0, 0.35],
	aside: 88,
	low: 0,
	curl: 3.4,
	push: 12,
});
