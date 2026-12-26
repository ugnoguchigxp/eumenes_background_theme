/** 巴投げ返し: sent over the other's head just the same, he goes all the way round in the air and comes down on his feet. */
import type { Hand } from "../../film/fighting/body";
import { hung, type Throw } from "./pair";
import { ready } from "./stance";
import { DOWN, LATER, SENDS, yields } from "./tomoe";

const LANDS = 1.82;
/** Where the feet come down; and which way he stands when he has turned round to the other. */
const FEET = { right: [2.44, -0.17], left: [2.39, 0.17] } as const;
/** Drawn in while he turns over, out to the sides as he comes down, and open before him against the next grip. */
const tucked: Hand = { ...ready, at: [0.16, -0.5, 0.5] };
const poised: Hand = { ...ready, at: [0.72, -0.1, 0.4] };
const guards: Hand = {
	...ready,
	at: [0.06, -0.12, 0.66],
	into: [-0.3, -0.3, 1],
	along: [-0.1, 1, 0.3],
	aside: 60,
	low: 1,
	curl: 0.8,
};

export const kaeshi: Throw = {
	name: "巴投げ返し",
	breaks: "崩し　押し返した力で、巴投げに引き込まれる",
	says: "巴投げ返し　投げられた勢いで宙を回り、足から着地する",
	sets: LATER + DOWN,
	steps: [0.34, 0.42, 0.54, 0.6, LATER + 0.36, LATER + LANDS + 0.58],
	long: 4.5,
	enters: 0.1,
	lifts: LATER + SENDS - 0.2,
	sits: LATER + DOWN,
	lands: LATER + LANDS,
	lost: [LATER + 0.3, LATER + SENDS],
	flies: [LATER + SENDS, LATER + LANDS],
	blueLeads: true,
	onFeet: true,
	write(...two) {
		const [white, blue] = yields(...two);
		// (He looks for him over his own head, and cannot believe it.)
		white.plain(LANDS + 0.1, { head: [0, -14, 0, 0] });
		white.plain(
			LANDS + 0.55,
			{ head: [24, -32, 0, 0], face: { gasps: 0.9 } },
			"stop",
		);

		// ---- Blue draws himself together, so that he goes round faster, and opens out for the mat.
		blue.plain(SENDS + 0.2, {
			right: {
				at: hung("right", [0.12, -0.52, 0.42]),
				loose: 0.9,
				knee: [0.3, 0.2, 1],
			},
			left: {
				at: hung("left", [0.12, -0.5, 0.44]),
				loose: 0.9,
				knee: [0.3, 0.2, 1],
			},
		});
		blue.plain(SENDS + 0.13, { turn: [0, 162, 0] });
		// (That sleeve he lets go of last.)
		blue.plain(SENDS + 0.2, { leftHand: { ...ready, limp: 0.8 } });
		blue.plain(SENDS + 0.36, { leftHand: tucked });
		blue.plain(SENDS + 0.28, {
			rightHand: tucked,
			turn: [0, 252, 0],
			chest: [0, 34, 0],
			head: [0, 34, 0, 0],
			face: { angry: 0.7 },
		});
		blue.plain(LANDS - 0.12, {
			right: { at: hung("right", [0.12, -0.74, 0.3]), loose: 0.5 },
			left: { at: hung("left", [0.12, -0.72, 0.3]), loose: 0.5 },
		});
		blue.plain(
			LANDS,
			{
				right: { at: FEET.right, yaw: -12, heel: 12 },
				left: { at: FEET.left, yaw: 12, heel: 12 },
			},
			"stop",
		);
		blue.plain(LANDS, {
			hips: [2.28, 0, 0.4],
			turn: [0, 352, 0],
			chest: [0, 30, 0],
			head: [0, 6, 0, 0],
			leftHand: poised,
			rightHand: poised,
		});
		// ---- The knees take it.
		blue.plain(LANDS + 0.13, {
			hips: [2.36, 0, 0.52],
			turn: [0, 392, 0],
			chest: [0, 30, 0],
			head: [0, -8, 0, 0],
		});
		blue.plain(LANDS + 0.3, {
			hips: [2.38, 0.01, 0.42],
			turn: [6, 386, 0],
			chest: [10, 24, 0],
			head: [30, -10, 0, 0],
		});
		// ---- And round on the left foot, to whoever lies there.
		const pivots = { at: FEET.left, heel: 16 } as const;
		blue.plain(LANDS + 0.28, { left: { at: FEET.left, yaw: 12 } }, "stop");
		blue.plain(LANDS + 0.52, { left: { ...pivots, yaw: 160 } });
		blue.plain(LANDS + 0.6, { left: { at: FEET.left, yaw: 176 } }, "stop");
		blue.plain(LANDS + 0.28, { right: { at: FEET.right, yaw: -12 } }, "stop");
		blue.plain(LANDS + 0.42, {
			right: { at: [2.62, 0.2], up: 0.07, yaw: 80, heel: 16 },
		});
		blue.plain(LANDS + 0.58, { right: { at: [2.16, 0.45], yaw: 170 } }, "stop");
		blue.plain(LANDS + 0.44, {
			hips: [2.39, 0.16, 0.24],
			turn: [96, 370, 0],
			chest: [16, 14, 0],
			head: [30, 0, 0, 0],
		});
		blue.plain(LANDS + 0.62, {
			hips: [2.28, 0.31, 0.16],
			turn: [178, 370, 0],
			chest: [4, 14, 0],
			head: [0, 6, 0, 0.8],
			leftHand: guards,
			rightHand: guards,
			face: { angry: 0.6 },
		});
		blue.plain(
			LANDS + 0.95,
			{ hips: [2.26, 0.31, 0.12], turn: [180, 368, 0] },
			"stop",
		);
	},
};
