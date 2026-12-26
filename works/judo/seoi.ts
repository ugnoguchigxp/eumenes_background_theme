/** 背負投: he feigns at a heel; the other takes that foot back and comes on, and is drawn on to his toes. He turns in under him, takes him on his back, and brings him down over his right shoulder. */
import type { Foot, Hand, Moves, V } from "../../film/fighting/body";
import {
	borneBy,
	drawnUp,
	hung,
	onOther,
	sleeve,
	type Throw,
	type Writer,
} from "./pair";
import {
	at,
	beats,
	free,
	gripped,
	held,
	JERKED,
	later,
	leaves,
	lies,
	ready,
} from "./stance";

/**
 * So much later than it says the throw begins. In it: his back is against the other's breast; the other's feet leave the
 * mat; and nothing bears him any more.
 */
const LATER = 0.9;
const TURNED = 0.78;
const LIFTS = 1.04;
const OVER = 1.3;
const LANDS = 1.72;
/** The hand at the lapel is before his own shoulder by then, and the elbow under the other's arm. */
const under: Hand = {
	at: [-0.04, 0.12, 0.42],
	into: [-0.3, 0.1, -1],
	along: [-0.2, 1, 0.1],
	aside: 40,
	low: 4,
	curl: 2.9,
};
/** And that arm lies over his shoulder, down before his breast. */
const over = ([x, y, z]: readonly [number, number, number]): Hand => ({
	...ready,
	at: onOther("spine_3", [x, y, z]),
	into: [-0.4, 0, -1],
	along: [-0.3, -0.6, 0.8],
	aside: 40,
	low: -0.4,
	curl: 1,
});

/** He draws that sleeve down across himself, the hand before it and above. */
const pulls = (down: number): Hand => ({
	...sleeve("right", down, [0.1, 0.3, 1]),
	aside: 100,
	low: 0.8,
});
/** Held up before him by that sleeve; and the free one, that is to beat the mat. */
const across: Hand = { ...held, at: drawnUp(0.35), low: 0.5 };
const spread = (at: V, aside: number, low: number): Hand => ({
	...ready,
	at,
	aside,
	low,
});

export const seoi: Throw = {
	name: "背負投",
	breaks: "崩し　小内刈と見せ、前へ出てきた相手をつま先まで引き出す",
	says: "背負投　懐に回り込み、背中に乗せて投げる",
	sets: LATER + 0.28,
	steps: [0.36, 0.68, 0.92, LATER + 0.48, LATER + TURNED - 0.02],
	long: 4.4,
	enters: 0.1,
	lifts: LATER + LIFTS,
	lands: LATER + LANDS,
	lost: [LATER + 0.3, LATER + OVER],
	flies: [LATER + OVER, LATER + LANDS],
	write(white, blue) {
		gripped(white, blue);
		// ---- He goes for the right heel from the inside, and pushes: the other has to take that foot back.
		white.plain(0.08, { right: at.right!, hips: at.hips! }, "stop");
		white.plain(0.38, {
			right: { at: [0.2, 0.04], up: 0.03, yaw: 44, roll: 24, heel: 6 },
			hips: [-0.24, 0.02, 0.1],
			turn: [16, 9, -2],
			chest: [4, 10, -2],
			face: { angry: 0.7 },
		});
		const foot = (it: Foot, heel: number): Foot => ({ ...it, heel });
		const backs: Foot = { at: [-0.5, -0.17], yaw: -14 };
		const stays: Foot = { at: [-0.4, 0.15], yaw: 24 };
		blue.plain(0.12, { hips: at.hips!, turn: at.turn!, chest: at.chest! });
		blue.plain(
			0.42,
			{
				hips: [-0.46, 0.03, 0.06],
				turn: [10, -5, -3],
				chest: [0, 2, 0],
				head: [0, 14, 0, 0.6],
				face: { gasps: 0.4 },
			},
			"flow",
			JERKED,
		);
		blue.step("right", [0.24, 0.58], backs, 0.06);
		// ---- He comes on again with all his weight; and that is what is drawn on, up and forwards.
		white.step("right", [0.42, 0.68], { at: [-0.2, -0.12], yaw: 4 }, 0.04);
		white.step("left", [0.64, 0.92], { at: [-0.54, 0.17], yaw: 30 }, 0.04);
		white.plain(0.68, { hips: [-0.38, 0, 0.07], turn: [9, 3, 0] });
		white.plain(1, {
			hips: [-0.5, 0, 0.1],
			turn: [8, -5, 0],
			chest: [2, 2, 0],
			head: [0, 4, 0, 0.8],
		});
		blue.plain(0.78, {
			hips: [-0.36, 0, 0.05],
			turn: [6, 15, 0],
			chest: [0, 8, 0],
			head: [0, 0, 0, 0.8],
			face: { angry: 0.7 },
		});
		const comes: Foot = { at: [-0.16, -0.14], yaw: -8 };
		blue.step("right", [0.76, 1.04], comes, 0.05);
		blue.plain(1.2, {
			hips: [-0.13, 0, -0.02],
			turn: [6, 17, 0],
			chest: [0, 2, 0],
			face: { gasps: 0.6, angry: 0.1 },
		});
		blue.plain(1.16, { right: foot(comes, 16) });
		blue.plain(1.2, { head: [0, -4, 0, 0.6] }, "flow", JERKED);
		blue.plain(1, { left: foot(stays, 26) });
		blue.plain(1.24, {
			left: { at: [-0.3, 0.16], up: 0.04, yaw: 14, heel: 34 },
		});
		throws(later(white, LATER), later(blue, LATER), comes);
	},
};
/** The throw itself, as if it began by itself. `comes`: where his right foot has come down. */
function throws(white: Writer, blue: Writer, comes: Foot) {
	// ---- White turns in on the ball of the right foot.
	white.plain(0.3, {
		hips: [-0.44, 0, 0.08],
		turn: [9, -2, 0],
		chest: [0, 4, 0],
		rightHand: at.rightHand!,
	});
	// (The hand leaves the lapel before he turns, and is before his own breast while he does.)
	white.plain(0.5, {
		rightHand: { ...under, at: [-0.12, -0.02, 0.44] },
		leftHand: pulls(0.16),
	});
	const steps = { at: [-0.04, 0.06], yaw: 74, heel: 10 } as const;
	white.step("right", [0.28, 0.48], steps, 0.05);
	white.plain(0.5, {
		hips: [-0.37, 0.02, 0.14],
		turn: [64, 6, 0],
		chest: [10, 8, 0],
		head: [30, 8, 0, 0],
		right: steps,
	});
	white.step(
		"left",
		[0.46, TURNED - 0.02],
		{ at: [-0.08, -0.17], yaw: 178, heel: 6 },
		0.05,
	);
	white.plain(TURNED, {
		right: { at: [-0.07, 0.13], yaw: 178, heel: 6 },
		hips: [-0.02, 0, 0.3],
		turn: [178, 12, 0],
		chest: [0, 12, 0],
		head: [0, 10, 0, 0],
		rightHand: under,
		leftHand: pulls(0.2),
		face: { angry: 0.8 },
	});
	// ---- The knees push up, the back goes down.
	white.plain(LIFTS, {
		hips: [0.02, 0, 0.12],
		turn: [180, 34, 0],
		chest: [2, 20, 0],
	});
	white.plain(OVER, {
		hips: [0.07, 0, 0.03],
		turn: [184, 66, 0],
		chest: [8, 34, 0],
		head: [24, 16, 0, 0],
		rightHand: under,
	});
	white.plain(LANDS - 0.08, {
		hips: [0.08, 0, 0.12],
		turn: [188, 62, 0],
		chest: [-8, 34, 0],
		head: [10, -4, 0, 0],
	});
	white.plain(LANDS, { leftHand: pulls(0.2), rightHand: free });
	const stoops: Moves = {
		hips: [0, 0, 0.28],
		turn: [184, 52, 0],
		chest: [-14, 32, 0],
		head: [0, 10, 0, 0.8],
		leftHand: pulls(0.2),
	};
	leaves(white, LANDS + 0.6, stoops, [0.03, 0, 0.05], 180);

	// ---- Blue: on his toes, borne on that back, and round over the shoulder.
	const toes = (heel: number): Moves => ({
		right: { ...comes, heel },
		left: { at: [-0.24, 0.16], yaw: 6, heel },
	});
	blue.plain(0.5, {
		...toes(34),
		hips: [-0.17, 0, -0.02],
		turn: [6, 17, 0],
		chest: [0, 2, 0],
		head: [0, 0, 0, 0.6],
		face: { gasps: 0.5, angry: 0.1 },
		rightHand: at.rightHand!,
	});
	blue.plain(0.34, { leftHand: at.leftHand! });
	// (With the free one he would hold him off by the shoulder.)
	blue.plain(0.5, { leftHand: { ...ready, at: [0.3, -0.2, 0.5] } });
	blue.plain(0.7, {
		leftHand: {
			...ready,
			at: onOther("left_arm", [0.03, 0.07, -0.05]),
			low: 0.9,
		},
	});
	const back = onOther("spine_3", [-0.03, 0.02, -0.15]);
	const shoulder = onOther("right_arm", [0.05, 0.05, -0.08]);
	blue.plain(TURNED, {
		...toes(50),
		hips: borneBy(back, "spine_3", [0, 0.02, 0.16]),
		turn: [2, 18, 0],
		chest: [0, 8, 0],
		head: [0, 10, 0, 0],
		rightHand: over([-0.12, 0.08, 0.24]),
		leftHand: {
			...ready,
			at: onOther("left_arm", [0.03, 0.07, -0.05]),
			low: 0.9,
		},
	});
	blue.plain(LIFTS, {
		right: { at: hung("right", [0.06, -0.95, -0.08]), loose: 1 },
		left: { at: hung("left", [0.1, -0.95, -0.12]), loose: 1 },
		hips: borneBy(back, "spine_3", [0, 0.02, 0.16]),
		turn: [0, 48, 0],
		chest: [0, 14, 0],
		rightHand: over([-0.1, 0.02, 0.26]),
		leftHand: ready,
	});
	blue.plain(OVER, {
		right: { at: hung("right", [0.08, -0.95, -0.1]), loose: 1 },
		left: { at: hung("left", [0.14, -0.92, -0.16]), loose: 1 },
		hips: borneBy(shoulder, "spine_3", [-0.04, 0.06, 0.16]),
		turn: [0, 130, 0],
		chest: [0, 20, 0],
		head: [0, 34, 0, 0],
		rightHand: { ...over([-0.12, 0.04, 0.2]), aside: 100, low: 0 },
		leftHand: spread([0.84, 0.24, 0.16], 10, -0.2),
		face: { hurt: 0.4, shut: 0.4 },
	});
	blue.plain(OVER + 0.2, {
		right: { at: hung("right", [0.1, -0.88, 0.16]), loose: 1 },
		left: { at: hung("left", [0.16, -0.84, 0.12]), loose: 1 },
		hips: [0.86, -0.2, 0.08],
		turn: [0, 204, 0],
		chest: [0, 26, 0],
		head: [0, 42, 0, 0],
		leftHand: spread([0.8, 0, 0.36], 60, -1.5),
		rightHand: across,
	});
	blue.plain(LANDS, {
		right: {
			at: hung("right", [0.1, -0.88, 0.2]),
			loose: 0.8,
			knee: [0.4, 0, 1],
		},
		left: {
			at: hung("left", [0.22, -0.74, 0.16]),
			loose: 0.8,
			knee: [0.5, 0, 1],
		},
		hips: [1.16, -0.2, 0.83],
		turn: [0, 270, 0],
		chest: [0, 12, 0],
		head: [0, 38, 0, 0],
		rightHand: across,
		face: { hurt: 1, shut: 0.8 },
		lies: 0,
	});
	blue.plain(LANDS, { leftHand: beats }, "hit");
	blue.plain(LANDS + 0.12, { lies: 1 });
	lies(blue, LANDS + 0.42, 0.14, LANDS + 0.6, across);
}
