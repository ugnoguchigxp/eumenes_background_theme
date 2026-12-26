/** How a horse goes: which foot is down when, and where, so that none slides. */
import { clamp, gently, type V } from "../../vector";
import type { Foot, FootName } from "./stance";

/** `at`: when in a stride each foot comes down, 0 to 1; `down`: for how much of it that stays. */
type Gait = {
	at: Record<FootName, number>;
	down: number;
	/** Metres that a stride takes, and that a foot is lifted, for one metre at the withers. */
	long: number;
	lift: number;
	/** How far the trunk goes up and down, metres, and how often to a stride. */
	bounce: number;
	beats: 1 | 2;
	rock: number;
	/** Metres a second for a horse of 1.6 m. */
	speed: number;
};
export const gaits = {
	walk: {
		at: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 },
		down: 0.63,
		long: 0.98,
		lift: 0.085,
		bounce: 0.012,
		beats: 2,
		rock: 0.012,
		speed: 1.5,
	},
	trot: {
		at: { LH: 0, RF: 0.02, RH: 0.5, LF: 0.52 },
		down: 0.42,
		long: 1.55,
		lift: 0.15,
		bounce: 0.035,
		beats: 2,
		rock: 0.01,
		speed: 3.6,
	},
	canter: {
		at: { RH: 0, LH: 0.22, RF: 0.25, LF: 0.45 },
		down: 0.36,
		long: 2.1,
		lift: 0.17,
		bounce: 0.05,
		beats: 1,
		rock: 0.07,
		speed: 5.6,
	},
} as const satisfies Record<string, Gait>;
export type GaitName = keyof typeof gaits;

/** Where it is after so many metres of its way, and which way it looks, in radians from +z on to +x. */
export type Way = (gone: number) => { x: number; z: number; yaw: number };
export type Going = {
	gait: GaitName;
	/** Metres that it has gone, and that it goes in all. */
	gone: number;
	total: number;
	/** Straight ahead, if nothing is said. */
	way?: Way;
};

/**
 * It sets off with short steps, and ends with such: over the first stride it comes to its full pace, and over the last it
 * comes to a stand. So much of that it has when it begins.
 */
const FIRST = 0.1;
const RAMP = (1 + FIRST) / 2;
/** Strides that take it so far, and how long the full ones of them are. */
function stridesOf(gait: GaitName, total: number, high: number) {
	const many = Math.max(
		2,
		Math.round(total / (gaits[gait].long * high) + 2 - 2 * RAMP),
	);
	return { many, long: total / (many - 2 + 2 * RAMP) };
}
const ramp = (phase: number) =>
	FIRST * phase + ((1 - FIRST) / 2) * phase * phase;
/** Strides' lengths that it has gone after so many strides out of `many`. */
function goneBy(phase: number, many: number): number {
	const at = clamp(phase, 0, many);
	if (at < 1) return ramp(at);
	if (at > many - 1) return many - 2 + 2 * RAMP - ramp(many - at);
	return RAMP + at - 1;
}
/** The other way round. */
function phaseAt(gone: number, many: number): number {
	const all = many - 2 + 2 * RAMP;
	const back = (x: number) =>
		(Math.sqrt(FIRST * FIRST + 2 * (1 - FIRST) * Math.max(0, x)) - FIRST) /
		(1 - FIRST);
	if (gone < RAMP) return back(gone);
	if (gone > all - RAMP) return many - back(all - gone);
	return gone - RAMP + 1;
}
/** Metres that are no way: it is there already, and lifts no foot for them. */
const NOTHING = 0.01;
/** How long it takes to go so far at its own pace, or at so many parts of that; and how far it is at each second of it. */
export function paced(gait: GaitName, total: number, high: number, pace = 1) {
	if (total < NOTHING) return { seconds: 0, gone: () => total };
	const { many, long } = stridesOf(gait, total, high);
	const own = gaits[gait];
	// (Small horses take more strides: these are slower the longer their legs are.)
	const often = (pace * own.speed) / (own.long * 1.6 * Math.sqrt(high / 1.6));
	return {
		seconds: many / often,
		gone: (second: number) => goneBy(second * often, many) * long,
	};
}

const ahead: Way = (gone) => ({ x: 0, z: gone, yaw: 0 });
/** How a foot is that has been so far in the air, 0 to 1. */
const PUSH = 0.34;
function inAir(t: number, fore: boolean, high: number) {
	const up = Math.sin(Math.PI * clamp(t) ** 0.85);
	// The toe trails as it leaves the ground, and swings through ahead before it comes down flat.
	const pitch = fore
		? 1.55 * Math.sin(Math.PI * clamp(t / 0.82) ** 0.75) * (t < 0.82 ? 1 : 0) -
			0.12 * Math.sin(Math.PI * clamp((t - 0.82) / 0.18))
		: 1.05 * Math.sin(Math.PI * clamp(t / 0.8) ** 0.7) * (t < 0.8 ? 1 : 0);
	return { up: up * high * (fore ? 1 : 0.8), pitch };
}
/** Where each foot is from where it stands under the horse, as that is after `gone` metres. */
export function going(
	{ gait, gone, total, way = ahead }: Going,
	high: number,
	stands: Record<FootName, V>,
): {
	feet: Record<FootName, Foot>;
	root: V;
	pitch: number;
	roll: number;
	stride: number;
	calm: number;
} {
	const own: Gait = gaits[gait];
	const { many, long } = stridesOf(gait, total, high);
	const at = clamp(gone, 0, total);
	// (It sets off with the foot that would leave the ground next.)
	const first = ((own.at.RH + own.down) % 1) + 1;
	const phase = first + phaseAt(at / long, many);
	const last = first + many;
	const here = way(at);
	const [c, s] = [Math.cos(here.yaw), Math.sin(here.yaw)];
	const feet = {} as Record<FootName, Foot>;
	/** (It stood flat before the first: no heel is up at once.) */
	const heel = 0.45 * gently((phase - first) / 0.14);
	for (const name of ["LF", "RF", "LH", "RH"] as const) {
		const stand = stands[name];
		// The foot is down round the middle of each time that it bears: there it stands right under where it belongs. What
		// it did before the first stride, and would do after the last, is to stand.
		const turn = phase - own.at[name];
		const n = Math.floor(turn);
		const t = turn - n;
		const middle = (k: number) => {
			const lands = k + own.at[name];
			if (lands - (1 - own.down) < first - 1e-6) return 0;
			// (On its last step it comes down where it is to stand.)
			if (lands + own.down > last - 1e-6) return total;
			// (A fore foot comes down further ahead, and leaves sooner.)
			const middle = lands + own.down / 2 + (name[1] === "F" ? 0.045 : 0);
			return goneBy(middle - first, many) * long;
		};
		const place = (k: number): V => {
			const there = way(middle(k));
			const [a, b] = [Math.cos(there.yaw), Math.sin(there.yaw)];
			const [x, z] = [
				there.x + stand[0] * a + stand[2] * b,
				there.z - stand[0] * b + stand[2] * a,
			];
			const [dx, dz] = [x - here.x, z - here.z];
			return [dx * c - dz * s - stand[0], 0, dx * s + dz * c - stand[2]];
		};
		const [from, to] = [place(n), place(n + 1)];
		const step = Math.hypot(to[0] - from[0], to[2] - from[2]);
		// (A short step, as the first and the last, is a low one; none is none.)
		const much = clamp(step / (0.5 * long));
		if (t < own.down || step < 1e-6) {
			// (Its heel comes up before the toe leaves.)
			const on = clamp((t - own.down * (1 - PUSH)) / (own.down * PUSH));
			feet[name] = { at: from, pitch: heel * much * on ** 2 };
			continue;
		}
		// (All four stand after the last stride.)
		const leaves = n + own.at[name] + own.down;
		const lands = Math.min(last, n + 1 + own.at[name]);
		const air = clamp((phase - leaves) / (lands - leaves || 1));
		const { up, pitch } = inAir(air, name[1] === "F", own.lift * high);
		const on = gently(air);
		feet[name] = {
			at: [
				from[0] + (to[0] - from[0]) * on,
				up * much,
				from[2] + (to[2] - from[2]) * on,
			],
			pitch: Math.max(pitch, heel * (1 - air * 4)) * much,
		};
	}
	const calm = gently(phase - first) * gently(last - phase);
	const beat = 2 * Math.PI * phase;
	return {
		feet,
		root: [
			0,
			own.bounce * calm * (Math.cos(own.beats * beat + 1.1) - 0.8) * high,
			0,
		],
		pitch:
			own.rock *
			calm *
			Math.sin(own.beats * beat + (own.beats === 1 ? 2.4 : 0)),
		roll: gait === "walk" ? 0.018 * calm * Math.sin(beat) : 0,
		stride: phase,
		calm,
	};
}
/** After how many metres each foot comes down. */
export function landings(
	{ gait, total }: Pick<Going, "gait" | "total">,
	high: number,
) {
	if (total < NOTHING) return [];
	const own: Gait = gaits[gait];
	const { many, long } = stridesOf(gait, total, high);
	const first = ((own.at.RH + own.down) % 1) + 1;
	return (["LF", "RF", "LH", "RH"] as const)
		.flatMap((foot) =>
			Array.from({ length: many + 3 }, (_, k) => {
				const lands = k + own.at[foot];
				return { foot, leaves: lands - (1 - own.down), lands };
			}),
		)
		.filter(
			({ leaves }) => leaves > first - 1e-6 && leaves < first + many - 1e-6,
		)
		.map(({ foot, lands }) => ({
			foot,
			gone: goneBy(lands - first, many) * long,
		}))
		.toSorted((a, b) => a.gone - b.gone);
}
