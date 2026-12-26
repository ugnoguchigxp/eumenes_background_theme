/** 小内刈: he feigns a shoulder throw; the other sits back on his heels, and the right one is swept from the inside. */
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

/** So much later than it says the throw begins; and in it, when the foot is taken, and when his back is down. */
const LATER = 0.46;
const REAPS = 0.86;
const LANDS = 1.42;
/** Where his left foot stands all the while. */
const stood = { at: [-0.17, 0.15], yaw: 24 } as const;

export const kouchi: Throw = {
	name: "小内刈",
	breaks: "崩し　背負投と見せて引き、相手をかかとへこらえさせる",
	says: "小内刈　踏ん張ったかかとを、内側から刈る",
	sets: 1.06,
	steps: [0.4, LATER + 0.64, LATER + LANDS + 0.06],
	long: 3.5,
	enters: 0.1,
	lifts: LATER + REAPS,
	lands: LATER + LANDS,
	lost: [1.1, LATER + LANDS],
	write(white, blue) {
		gripped(white, blue);
		// ---- He makes as if to turn in for a shoulder throw, and draws at that sleeve.
		white.step(
			"right",
			[0.08, 0.4],
			{ at: [-0.05, 0.03], yaw: 54, heel: 12 },
			0.05,
		);
		white.plain(0.1, { hips: at.hips!, turn: at.turn!, chest: at.chest! });
		white.plain(0.48, {
			hips: [-0.38, 0.02, 0.12],
			turn: [50, 2, 0],
			chest: [16, 6, 0],
			head: [-24, 4, 0, 0.4],
			face: { angry: 0.7 },
		});
		const feet = (heel: number, right = heel): Moves => ({
			right: { ...at.right!, heel: right },
			left: { ...at.left!, heel },
		});
		blue.plain(0.2, { ...feet(0), hips: at.hips!, turn: at.turn! });
		blue.plain(0.54, { ...feet(16), hips: [-0.23, 0, 0] });
		blue.plain(
			0.52,
			{
				turn: [12, 13, 0],
				chest: [4, 4, 0],
				head: [0, 6, 0, 0.5],
				face: { gasps: 0.4 },
			},
			"flow",
			JERKED,
		);
		// ---- The other will not be drawn: he sits back, on his heels. That was what he wanted.
		blue.plain(1.16, {
			...feet(0, -5),
			hips: [-0.53, -0.06, 0.12],
			turn: [8, -13, 6],
			chest: [0, 2, 2],
			head: [0, 8, 0, 0.7],
			face: { angry: 0.5 },
		});

		// ---- He goes in after him, the left foot close behind, and the right one hooks that heel.
		const [w, b] = [later(white, LATER, 0.23), later(blue, LATER, -0.23)];
		throws(w, b);
	},
};
/** The throw itself, as if it began by itself. */
function throws(white: Writer, blue: Writer) {
	white.step("left", [0.36, 0.64], { at: [-0.44, 0.2], yaw: 46 }, 0.05);
	white.plain(0.72, {
		hips: [-0.42, 0.02, 0.12],
		turn: [16, 8, 0],
		chest: [8, 10, 0],
		head: [0, 6, 0, 0.6],
	});
	white.plain(
		0.62,
		{ right: { at: [-0.28, 0.03], yaw: 54, heel: 12 } },
		"stop",
	);
	const hooks = { roll: 34, heel: 6, loose: 0.5 };
	white.plain(REAPS, {
		right: {
			...hooks,
			at: [0.16, 0.03],
			up: 0.04,
			yaw: 50,
			knee: [0.7, 0, 1],
		},
		hips: [-0.31, 0.03, 0.16],
		turn: [22, 10, -4],
		chest: [2, 12, -4],
	});
	white.plain(REAPS + 0.26, {
		right: {
			...hooks,
			at: [-0.24, -0.09],
			up: 0.08,
			yaw: 44,
			knee: [0.8, 0, 1],
		},
		hips: [-0.2, 0.04, 0.16],
		turn: [4, 20, -4],
		chest: [-6, 16, -4],
		rightHand: lapel(),
	});
	white.plain(
		LANDS + 0.06,
		{ right: { at: [0.08, -0.16], yaw: -4, knee: [0.2, 0, 1] } },
		"stop",
	);
	white.plain(LANDS, {
		hips: [0.02, 0.06, 0.24],
		turn: [-4, 42, 0],
		chest: [-6, 28, 0],
		head: [0, 6, 0, 0.8],
		leftHand: sleeve("right", 0.2),
	});
	white.plain(LANDS + 0.1, { rightHand: free });
	const stoops: Moves = {
		hips: [0.06, 0.05, 0.26],
		turn: [-4, 42, 0],
		chest: [-6, 28, 0],
	};
	leaves(white, LANDS + 0.55, stoops, [-0.08, 0.02, 0.05]);

	// ---- With no foot to stand on he goes down behind himself: seat, back, and the free arm with it.
	const taken = near("right_foot", [-0.2, 0.03, -0.1]);
	blue.plain(REAPS, {
		hips: [-0.36, -0.1, 0.13],
		turn: [12, -21, 11],
		chest: [0, 2, 3],
		head: [0, 14, 0, 0.6],
		right: { at: [0.03, -0.13], yaw: -10, heel: -8 },
		left: { ...stood, heel: 10 },
		leftHand: at.leftHand!,
		rightHand: at.rightHand!,
		face: { hurt: 0.3, gasps: 0.4 },
	});
	blue.plain(REAPS + 0.1, {
		right: { at: taken, yaw: -10, heel: -14, loose: 0.3 },
	});
	blue.plain(REAPS + 0.24, {
		right: { at: taken, yaw: -14, heel: -20, loose: 0.6 },
		hips: [-0.54, 0, 0.27],
		turn: [8, -36, 6],
		chest: [0, 12, 0],
		head: [0, 26, 0, 0.3],
		leftHand: ready,
		rightHand: { ...lapel(), curl: 1.6 },
	});
	blue.plain(LANDS - 0.2, { left: { ...stood, heel: -8, loose: 0.2 } });
	blue.plain(LANDS - 0.1, {
		hips: [-0.7, 0.02, 0.72],
		turn: [4, -56, 3],
		chest: [0, 28, 0],
		head: [0, 40, 0, 0],
	});
	blue.plain(LANDS, {
		hips: [-0.76, 0.02, 0.83],
		turn: [4, -84, 2],
		chest: [0, 14, 0],
		head: [0, 38, 0, 0],
		rightHand: held,
		face: { hurt: 1, shut: 0.7 },
		lies: 0,
		right: {
			at: hung("right", [0.02, -0.86, 0.34]),
			loose: 0.8,
			knee: [0.3, 0, 1],
		},
	});
	blue.plain(LANDS, { leftHand: beats }, "hit");
	blue.plain(LANDS + 0.09, {
		hips: [-0.77, 0.02, 0.83],
		turn: [4, -90, 2],
		chest: [0, 8, 0],
		lies: 1,
		left: {
			at: hung("left", [0.2, -0.5, 0.56]),
			loose: 0.8,
			knee: [0.4, 0, 1],
		},
	});
	lies(blue, LANDS + 0.46, 0.06, LANDS + 0.55);
}
