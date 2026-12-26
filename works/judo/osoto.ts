/** 大外刈: drawn forwards, the other draws himself back; so he is on his heels, and the right leg is reaped away from outside. */
import type { Moves } from "../../film/fighting/body";
import { hung, lapel, near, sleeve, type Throw, type Writer } from "./pair";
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

/** So much later than it says the throw begins; and in it, when the leg is taken, and when his back is down. */
const LATER = 0.78;
const REAPS = 0.82;
const LANDS = 1.42;

export const osoto: Throw = {
	name: "大外刈",
	breaks: "崩し　前へ引き、こらえた相手をかかとに乗せる",
	says: "大外刈　後ろ隅へ傾け、外側から脚を刈る",
	sets: 1.06,
	steps: [0.38, LATER + 0.44, LATER + LANDS + 0.42],
	long: 3.9,
	enters: 0.1,
	lifts: LATER + REAPS,
	lands: LATER + LANDS,
	lost: [1.1, LATER + REAPS + 0.2],
	flies: [LATER + REAPS + 0.2, LATER + LANDS],
	write(white, blue) {
		gripped(white, blue);
		// ---- He goes back, and draws him forwards on to his toes.
		white.step("left", [0.08, 0.38], { at: [-0.54, 0.17], yaw: 28 }, 0.04);
		white.plain(0.46, {
			hips: [-0.55, 0, 0.14],
			turn: [10, -9, 0],
			chest: [4, 4, 0],
			head: [0, 6, 0, 0.8],
			face: { angry: 0.7 },
		});
		const feet = (left: number, right = left): Moves => ({
			right: { ...at.right!, heel: right },
			left: { ...at.left!, heel: left },
		});
		blue.plain(0.16, { ...feet(0), hips: at.hips!, turn: at.turn! });
		blue.plain(0.54, { ...feet(22), hips: [-0.2, 0, -0.01] });
		blue.plain(
			0.52,
			{
				turn: [9, 15, 0],
				chest: [0, 4, 0],
				head: [0, 4, 0, 0.5],
				face: { gasps: 0.5 },
			},
			"flow",
			JERKED,
		);
		// ---- The other draws himself up against it, and is on his heels.
		blue.plain(1.06, {
			...feet(0, -4),
			hips: [-0.46, -0.04, 0.09],
			turn: [6, -9, 4],
			chest: [0, 0, 2],
			head: [0, 6, 0, 0.8],
			face: { angry: 0.4 },
		});
		throws(later(white, LATER), later(blue, LATER));
	},
};
/** The throw itself, as if it began by itself. */
function throws(white: Writer, blue: Writer) {
	// ---- White steps in beside him, breast to breast, and leans him back over that heel.
	white.plain(0.1, { hips: [-0.42, 0.02, 0.12], turn: [10, 2, 0] });
	white.step("left", [0.1, 0.44], { at: [0.22, 0.46], yaw: 4 }, 0.06);
	white.plain(0.5, {
		hips: [-0.12, 0.34, 0.14],
		turn: [2, 10, 0],
		chest: [6, 8, 0],
		head: [0, 4, 0, 0.5],
	});
	blue.plain(0.56, {
		hips: [-0.56, -0.1, 0.09],
		turn: [4, -19, 12],
		chest: [0, -3, 5],
		head: [0, 14, 0, 0.8],
		right: { ...at.right!, heel: -10 },
		left: { ...at.left!, heel: 16 },
		face: { hurt: 0.2, gasps: 0.5 },
	});
	// ---- The leg goes past on the outside, high, and comes back through.
	white.plain(0.42, { right: at.right! }, "stop");
	white.plain(0.54, {
		right: { at: [-0.06, 0.28], up: 0.14, heel: 26, loose: 0.7 },
	});
	white.plain(0.68, {
		right: {
			at: [0.62, 0.34],
			up: 0.32,
			heel: 20,
			loose: 0.9,
			knee: [-0.3, 0.4, 1],
		},
		hips: [0, 0.36, 0.08],
		turn: [0, -4, 0],
		chest: [2, 12, 0],
	});
	white.plain(REAPS, {
		right: {
			at: [0.56, 0.17],
			up: 0.16,
			heel: 36,
			loose: 0.9,
			knee: [-0.2, 0, 1],
		},
		hips: [0.04, 0.36, 0.08],
		turn: [0, 12, 0],
		chest: [0, 14, 0],
	});
	white.plain(REAPS + 0.24, {
		right: {
			at: [-0.5, 0.26],
			up: 0.72,
			heel: 70,
			loose: 1,
			knee: [0.2, 0, 1],
		},
		hips: [0.08, 0.36, 0.1],
		turn: [-6, 38, 0],
		chest: [-6, 12, 0],
		head: [0, 6, 0, 0.3],
		// (Lower on it, or that hand would be at his own shoulder, so near are they.)
		rightHand: { ...lapel([0.03, -0.2, 0.02]), aside: 60, low: 1.4 },
	});
	white.plain(LANDS, {
		right: {
			at: [-0.58, 0.26],
			up: 0.6,
			heel: 70,
			loose: 1,
			knee: [0.2, 0, 1],
		},
		hips: [-0.02, 0.36, 0.16],
		turn: [-6, 60, 0],
		chest: [-6, 22, 0],
		leftHand: sleeve("right", 0.2),
		head: [0, 6, 0, 0.8],
	});
	white.plain(LANDS + 0.1, { rightHand: free });
	white.plain(LANDS + 0.44, { right: { at: [-0.12, 0.34], yaw: -4 } }, "stop");
	const stoops: Moves = {
		hips: [-0.04, 0.38, 0.28],
		turn: [-4, 46, 0],
		chest: [-6, 28, 0],
	};
	leaves(white, LANDS + 0.55, stoops, [0, 0.4, 0.05]);

	// ---- He goes over that leg on to his back, both legs in the air.
	const taken = near("right_foot", [-0.14, 0.05, 0.05]);
	blue.plain(REAPS, {
		hips: [-0.64, -0.13, 0.1],
		turn: [2, -26, 13],
		chest: [0, 2, 4],
		right: { ...at.right!, heel: -14 },
		leftHand: at.leftHand!,
		rightHand: at.rightHand!,
	});
	blue.plain(REAPS + 0.1, { left: { ...at.left!, heel: 20 } });
	blue.plain(REAPS + 0.12, { right: { at: taken, yaw: -6, loose: 0.6 } });
	blue.plain(REAPS + 0.26, {
		hips: [-0.74, -0.05, 0.12],
		turn: [2, -46, 7],
		chest: [0, 14, 0],
		head: [0, 34, 0, 0.2],
		right: { at: near("right_foot", [0.02, 0.05, 0.05]), yaw: -6, loose: 1 },
		left: { at: hung("left", [0.16, -0.86, 0.3]), loose: 0.8 },
		leftHand: ready,
		rightHand: { ...lapel(), curl: 1.6 },
	});
	blue.plain(REAPS + 0.42, {
		hips: [-0.8, 0.02, 0.4],
		turn: [2, -78, 4],
		chest: [0, 20, 0],
		head: [0, 42, 0, 0],
		right: { at: hung("right", [0.02, -0.6, 0.72]), loose: 1 },
		left: { at: hung("left", [0.34, -0.84, 0.24]), loose: 1 },
	});
	blue.plain(LANDS, {
		hips: [-0.86, 0.02, 0.83],
		turn: [2, -90, 2],
		chest: [0, 14, 0],
		head: [0, 38, 0, 0],
		right: { at: hung("right", [0.02, -0.5, 0.78]), loose: 1 },
		left: { at: hung("left", [0.36, -0.78, 0.36]), loose: 1 },
		rightHand: held,
		face: { hurt: 1, shut: 0.8 },
		lies: 0,
	});
	blue.plain(LANDS, { leftHand: beats }, "hit");
	blue.plain(LANDS + 0.12, { lies: 1 });
	lies(blue, LANDS + 0.46, 0.02, LANDS + 0.55);
}
