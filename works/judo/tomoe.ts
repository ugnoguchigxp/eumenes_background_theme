/** 巴投げ: he goes down on his back under the other, a foot against his belly, and sends him over his own head. */
import type { Vector3 } from "three";
import type { Hand, Moves, Place } from "../../film/fighting/body";
import { hung, lapel, onOther, sleeve, type Throw, type Writer } from "./pair";
import { at, beats, gripped, JERKED, later, lies, ready } from "./stance";

/** So much later than it says the throw begins, and so far on in the way that he has pushed the other. */
export const LATER = 0.7;
const PUSHED = 0.17;
/** In it: the foot is against the belly; his back is on the mat; and the leg is straight, and lets him go. */
const MEETS = 0.66;
export const DOWN = 0.9;
const LIFTS = 1.1;
export const SENDS = 1.28;
const LANDS = 1.82;
/** Where the other's hips are then: ahead on his line, and so much lower than he stands. */
const SENT = [0.5, -0.25] as const;

/** Where that foot is, from the hip, in legs' lengths along the line and up; `fore`: how the hips are turned by then. */
function presses(fore: number, ahead: number, high: number, out = -0.02) {
	const f = (fore * Math.PI) / 180;
	const [sin, cos] = [Math.sin(f), Math.cos(f)];
	return hung("right", [
		out,
		ahead * sin + high * cos,
		ahead * cos - high * sin,
	]);
}
/** The foot that bears him is there, until he is gone; but no farther than a leg that is not quite straight. */
const belly: Place = (now) => {
	const { bones, root } = now.own;
	const [hip, knee, foot] = ["leg", "knee", "foot"].map((it) =>
		bones.rest(`right_${it}`),
	) as [Vector3, Vector3, Vector3];
	const from = bones.at("right_leg").applyMatrix4(root);
	const way = onOther("hips", [0.03, 0.02, 0.17])(now).sub(from);
	return from.add(
		way.clampLength(0, 0.96 * (hip.distanceTo(knee) + knee.distanceTo(foot))),
	);
};
const up: Hand = { ...ready, at: [0.1, 0.42, 0.72], low: -0.3 };
/** He pushes; the other pushes back, and is let come: so all his weight is before his feet. */
export function yields(white: Writer, blue: Writer) {
	gripped(white, blue);
	white.step("right", [0.08, 0.34], { at: [-0.03, -0.13], yaw: -6 }, 0.04);
	white.step("left", [0.32, 0.54], { at: [-0.25, 0.15], yaw: 20 }, 0.03);
	white.plain(0.44, {
		hips: [-0.2, 0, 0.07],
		turn: [7, 14, 0],
		chest: [0, 11, 0],
		head: [0, 2, 0, 0.7],
		face: { angry: 0.8 },
	});
	blue.plain(0.12, { hips: at.hips!, turn: at.turn!, chest: at.chest! });
	blue.step("left", [0.16, 0.42], { at: [-0.64, 0.17], yaw: 26 }, 0.04);
	blue.step("right", [0.36, 0.6], { at: [-0.42, -0.14], yaw: -8 }, 0.03);
	blue.plain(
		0.5,
		{
			hips: [-0.57, 0, 0.09],
			turn: [9, -5, 0],
			chest: [0, 5, 0],
			head: [0, 12, 0, 0.7],
			face: { gasps: 0.4 },
		},
		"flow",
		JERKED,
	);
	const comes: Moves = {
		hips: [-0.36, 0, 0.04],
		turn: [6, 21, 0],
		chest: [0, 6, 0],
		head: [0, -4, 0, 0.7],
		face: { angry: 0.8 },
	};
	blue.plain(0.94, comes);
	white.plain(0.86, {
		hips: [-0.26, 0, 0.12],
		turn: [6, 0, 0],
		chest: [0, 8, 0],
	});
	const both = [
		later(white, LATER, PUSHED),
		later(blue, LATER, -PUSHED),
	] as const;
	sends(...both);
	return both;
}
/** Until he has let go of him it is all the same, whatever becomes of the other. */
function sends(white: Writer, blue: Writer) {
	// ---- White draws him on to his toes, and puts the left foot between his feet.
	const between = {
		at: [0.22, 0.1],
		yaw: -4,
		knee: [-0.05, 0.4, 1],
	} as const;
	white.step("left", [0.2, 0.46], between, 0.05);
	white.plain(0.44, {
		hips: [-0.38, 0.01, 0.2],
		turn: [3, -8, -6],
		chest: [0, 12, -3],
		head: [10, 8, -8, 0],
	});
	// ---- He sits down by that heel, and the right foot goes up against the belly.
	white.plain(0.34, { right: at.right! }, "stop");
	// (The foot goes by its shin: drawn up while it is brought there and pushes, and let down as it sends him off.)
	const sole = { loose: 1, knee: [0.6, 0.2, 1] } as const;
	white.plain(0.52, {
		right: { ...sole, bend: 0, at: presses(-16, 0.42, -0.34) },
	});
	white.plain(MEETS, {
		right: { ...sole, bend: -8, at: presses(-30, 0.36, 0.4) },
		hips: [-0.3, 0, 0.54],
		turn: [2, -30, -4],
		chest: [0, 24, 0],
		head: [6, 14, -4, 0],
		face: { angry: 0.8 },
	});
	white.plain(DOWN, {
		right: { ...sole, bend: -12, at: belly },
		hips: [-0.14, 0, 0.83],
		turn: [0, -78, 0],
		chest: [0, 26, 0],
		head: [0, 26, 0, 0],
		leftHand: at.leftHand!,
		rightHand: at.rightHand!,
		lies: 0,
	});
	// ---- The leg pushes, the hands draw: he goes up, and over.
	white.plain(LIFTS, {
		right: { ...sole, bend: -8, at: belly },
		hips: [-0.12, 0, 0.82],
		turn: [0, -88, 0],
		chest: [0, 28, 0],
		head: [6, 12, 0, 0],
	});
	white.plain(SENDS, {
		right: { ...sole, bend: 8, at: belly },
		hips: [-0.12, 0, 0.62],
		turn: [0, -102, 0],
		chest: [0, 10, 0],
		head: [24, -4, 14, 0],
		leftHand: sleeve("right", 0.14),
	});
	white.plain(SENDS - 0.08, { rightHand: lapel() });
	white.plain(SENDS + 0.1, { rightHand: up });
	white.plain(SENDS + 0.2, { leftHand: up });
	const rests: Moves = {
		hips: [-0.11, 0, 0.83],
		turn: [0, -90, 0],
		chest: [0, 8, 0],
		leftHand: { ...beats, at: [0.52, -0.62, 0.02] },
		rightHand: { ...beats, at: [0.52, -0.62, 0.02] },
		face: { angry: 0.2, gasps: 0.4 },
		lies: 1,
	};
	// (The foot goes on after him.)
	white.plain(SENDS + 0.12, {
		right: { ...sole, bend: 30, at: presses(-102, -0.6, 0.78) },
	});
	white.plain(SENDS + 0.32, {
		right: {
			...sole,
			bend: 24,
			at: presses(-96, -0.06, 0.9, 0.22),
		},
	});
	white.plain(SENDS + 0.56, {
		right: {
			...sole,
			bend: 14,
			heel: -25,

			at: presses(-90, 0.48, 0.62, 0.12),
		},
	});
	white.plain(SENDS + 0.3, { left: between }, "stop");
	white.plain(SENDS + 0.8, rests, "stop");
	white.plain(
		SENDS + 0.95,
		{
			left: { at: [0.36, 0.12], yaw: 0 },
			right: { at: [0.34, -0.24], yaw: -10 },
		},
		"stop",
	);

	// ---- Blue: he would stay on his feet, and brings the other one up to the first.
	const knee = [0.75, 0, 1] as const;
	const feet = (heel: number): Moves => ({
		right: { at: [-0.2, -0.21], yaw: -18, heel, knee },
		left: { at: [-0.21, 0.21], yaw: 18, heel, knee },
	});
	blue.step("left", [0.16, 0.36], feet(4).left!, 0.05);
	blue.step("right", [0.36, 0.52], feet(18).right!, 0.04);
	blue.plain(0.42, {
		hips: [-0.1, 0.02, 0.01],
		// (Each head goes by the other one, on its own left.)
		turn: [4, 23, -7],
		chest: [0, 8, -4],
		head: [10, 4, -8, 0],
	});
	blue.plain(MEETS, {
		...feet(34),
		hips: [-0.17, 0.02, 0.07],
		turn: [0, 34, -5],
		chest: [0, 12, -3],
		head: [8, 0, -6, 0],
		face: { gasps: 0.6 },
	});
	blue.plain(DOWN, {
		...feet(48),
		hips: [-0.15, 0, 0.16],
		turn: [0, 48, 0],
		chest: [0, 16, 0],
		head: [0, -4, 0, 0],
		leftHand: at.leftHand!,
	});
	// (The hand that is not held up lets go, and is stretched out to where he will come down.)
	blue.plain(0.74, { rightHand: at.rightHand! });
	const reaches: Hand = { ...ready, at: [0.42, 0.22, 0.8] };
	blue.plain(LIFTS - 0.02, { rightHand: reaches });
	blue.plain(LIFTS, {
		right: {
			at: hung("right", [0.34, -0.87, -0.16]),
			loose: 1,
			bend: 30,
			heel: 118,
		},
		left: {
			at: hung("left", [0.32, -0.85, -0.2]),
			loose: 1,
			bend: 22,
			heel: 118,
		},
		hips: [0.02, 0, 0.01],
		turn: [0, 80, 0],
		chest: [0, 14, 0],
		head: [0, 0, 0, 0],
		face: { gasps: 0.5, hurt: 0.4, shut: 0.3 },
	});
	blue.plain(SENDS - 0.07, { hips: [0.27, 0, -0.15] });
	blue.plain(SENDS, {
		right: { at: hung("right", [0.1, -0.94, -0.06]), loose: 1, bend: 28 },
		left: { at: hung("left", [0.14, -0.92, -0.1]), loose: 1, bend: 18 },
		hips: [SENT[0], 0, SENT[1]],
		turn: [0, 118, 0],
		chest: [0, 10, 0],
		head: [20, 20, 12, 0],
		leftHand: { ...at.leftHand!, curl: 1.4 },
		rightHand: { ...reaches, at: [0.36, 0.46, 0.7] },
	});
}

export const tomoe: Throw = {
	name: "巴投げ",
	breaks: "崩し　押して、押し返す力をもらう",
	says: "巴投げ　下に滑り込み、足で腹を押し上げて頭越しに投げる",
	sets: LATER + 0.3,
	steps: [0.34, 0.42, 0.54, 0.6, LATER + 0.36, LATER + 0.46],
	long: 4.3,
	enters: 0.1,
	lifts: LATER + DOWN + 0.08,
	sits: LATER + DOWN,
	lands: LATER + LANDS,
	lost: [LATER + 0.3, LATER + SENDS],
	flies: [LATER + SENDS, LATER + LANDS],
	blueLeads: true,
	write(...two) {
		const [white, blue] = yields(...two);
		// (He sees after him, over his own head.)
		white.plain(LANDS + 0.5, { head: [26, -26, 0, 0] }, "stop");
		blue.plain(SENDS + 0.22, { leftHand: ready, rightHand: ready });
		blue.plain(SENDS + 0.14, { turn: [0, 156, 0] });
		blue.plain(SENDS + 0.28, {
			right: { at: hung("right", [0.12, -0.88, 0.14]), loose: 1, bend: 22 },
			left: { at: hung("left", [0.16, -0.86, 0.1]), loose: 1, bend: 12 },
			turn: [0, 212, 0],
			chest: [0, 26, 0],
			head: [10, 42, 0, 0],
		});
		blue.plain(LANDS, {
			right: {
				at: hung("right", [0.14, -0.86, 0.24]),
				loose: 0.8,
				knee: [0.4, 0, 1],
			},
			left: {
				at: hung("left", [0.22, -0.78, 0.2]),
				loose: 0.8,
				knee: [0.5, 0, 1],
			},
			hips: [2.2, 0, 0.83],
			turn: [0, 270, 0],
			chest: [0, 12, 0],
			head: [0, 38, 0, 0],
			face: { hurt: 1, shut: 0.8 },
			lies: 0,
		});
		blue.plain(LANDS, { leftHand: beats, rightHand: beats }, "hit");
		blue.plain(LANDS + 0.12, { lies: 1 });
		lies(blue, LANDS + 0.44, 0.12, LANDS + 0.6, beats);
	},
};
