/** What a horse does on its own account or for others, each as it is so many seconds after it began. */
import { randomOf } from "../../random";
import { clamp, gently, mix, smooth, type V } from "../../vector";
import {
	type Built,
	type FootName,
	muzzleOf,
	reached,
	type Stance,
} from "./stance";

/** What may be asked of it; `to` is a place from the middle between its feet, as it looks along +z. */
export const horseActs = {
	tap: "strikes the ground with its right fore foot, as often as it is asked",
	paw: "scrapes the ground with a fore foot",
	nod: "nods",
	shake: "shakes its head, as for no",
	look: "turns its head to a place, its ears after it",
	eat: "takes something with its lips, as out of a hand, and chews",
	nuzzle: "rubs its nose against somebody",
	graze: "has its nose down on the ground",
	shy: "starts back from something, its head up",
	nip: "snaps at somebody, its ears laid back",
	strain: "twists its head to see past what is beside its eyes",
	droop: "hangs its head, and rests a hind leg",
	neigh: "lifts its head and neighs",
	snort: "blows through its nose",
	rear: "goes up on its hind legs",
} as const;
export type HorseHow = keyof typeof horseActs;
export type HorseAct = {
	how: HorseHow;
	/** Seconds: when it begins, and how long it takes. */
	from: number;
	lasts: number;
	to?: V;
	/** Of `tap` and `paw`: when its foot comes down each time; and when it goes back to where it stood. */
	strikes?: readonly number[];
	/** How often, of a nod or a shake. */
	times?: number;
	/** The last tap is with its left foot. */
	leftLast?: boolean;
};

/** From 0 to 1 and back: it takes `on` seconds to begin, and `off` to be over. */
const held = (u: number, lasts: number, on: number, off: number) =>
	gently(u / on) * gently((lasts - u) / off);

/** Seconds between two taps: few are slow, and many are fast. */
export const beatOf = (times: number) =>
	times <= 3 ? 0.78 : times <= 6 ? 0.66 : times <= 10 ? 0.54 : 0.46;
const READY = 0.6;
const BACK = 0.75;
/** How far a foot that scrapes the ground is drawn back over it, for one metre at the withers. */
const SCRAPED = 0.17;
/** When each of so many taps comes down, from when the foot is lifted for the first; and how long all of it takes. */
export function tapping(times: number) {
	const beat = beatOf(times);
	const strikes = Array.from({ length: times }, (_, i) => READY + i * beat);
	return { strikes, lasts: strikes.at(-1)! + BACK + 0.25 };
}

/** A foot that strikes at given seconds, from when it is lifted until it stands again. */
function striking(
	now: Stance,
	foot: FootName,
	second: number,
	{
		from,
		strikes,
		end,
	}: { from: number; strikes: readonly number[]; end: number },
	H: number,
	paws: boolean,
) {
	const last = strikes.at(-1)!;
	// (It stays there for a moment, and then goes back close to the ground: whoever counts must not take that for one more.)
	const leaves = last + 0.4;
	const out = 0.13 * H;
	const on = gently((second - from) / (strikes[0]! - from));
	const back = gently((second - leaves) / (end - leaves));
	let up = 0;
	let pitch = 0;
	let ahead = out * on * (1 - back);
	const next = strikes.findIndex((at) => at > second);
	if (second > from && next >= 0) {
		const before = next ? strikes[next - 1]! : from;
		const long = strikes[next]! - before;
		const all = (second - before) / long;
		// (What scrapes the ground is drawn back over it before it is lifted once more.)
		const scrapes = paws && next > 0 ? 0.36 : 0;
		const t = clamp((all - scrapes) / (1 - scrapes));
		// (It waits up there, and then comes down fast.)
		const high = smooth(0, 0.5, t) * (1 - smooth(0.68, 1, t) ** 1.3);
		up = high * 0.115 * H * clamp(long / 0.5, 0.75, 1);
		pitch = 0.75 * high + 0.1 * smooth(0.7, 1, t);
		if (scrapes)
			ahead -=
				SCRAPED * H * smooth(0, scrapes, all) * (1 - smooth(0.1, 0.8, t));
	} else if (second > last && second < end) {
		const t = back;
		if (paws)
			ahead -= SCRAPED * H * smooth(last, last + 0.3, second) * (1 - back);
		up = Math.sin(Math.PI * t) * 0.012 * H;
		pitch =
			0.1 * (1 - smooth(last, last + 0.12, second)) +
			0.16 * Math.sin(Math.PI * t);
	} else if (second <= from || second >= end) return;
	now.feet[foot] = { at: [0, up, ahead], pitch };
	// Its weight goes over to the other three.
	const off = on * (1 - back);
	const side = foot === "RF" ? 1 : -1;
	now.root = [
		now.root[0] + side * 0.014 * H * off,
		now.root[1] - 0.004 * H * off,
		now.root[2] - 0.016 * H * off,
	];
	now.roll -= side * 0.01 * off;
	// (The shoulder gives a little with each.)
	const since = second - (strikes.findLast((at) => at <= second) ?? -9);
	now.root = [
		now.root[0],
		now.root[1] - 0.004 * H * Math.exp(-since * 14),
		now.root[2],
	];
	now.low += 0.02 * Math.exp(-since * 9);
}

const towards = (
	now: Stance,
	w: number,
	to: Partial<
		Pick<Stance, "low" | "curl" | "nose" | "left" | "tilt" | "lids" | "jaw">
	>,
) => {
	for (const [name, it] of Object.entries(to) as [keyof typeof to, number][])
		now[name] = mix(now[name], it, w);
};
const ears = (now: Stance, w: number, back: number, aside = 0) => {
	for (const side of ["L", "R"] as const)
		now.ears[side] = {
			back: mix(now.ears[side].back, back, w),
			aside: mix(now.ears[side].aside, aside, w),
		};
};
/** How it holds its head to look at a place. */
function seeing({ skeleton, measures }: Built, to: V) {
	const eyes = skeleton.head.at;
	const [dx, dy, dz] = [
		to[0],
		to[1] - eyes[1],
		to[2] - skeleton.spots.neck1[2],
	];
	const flat = Math.hypot(dx, dz);
	// (It sees to the side: it need not turn all the way.)
	const left = clamp(Math.atan2(dx, dz) * 0.72, -1.5, 1.5);
	const down = clamp(
		-Math.atan2(dy, Math.max(0.4 * measures.high, flat)),
		-0.6,
		0.9,
	);
	return { left, low: 0.42 * down, nose: 0.25 * down - 0.02 };
}

export function acted(
	built: Built,
	now: Stance,
	act: HorseAct,
	second: number,
	seed: number,
) {
	const u = second - act.from;
	const { lasts } = act;
	if (u < 0 || u > lasts) return;
	const H = built.measures.high;
	const { spots, head } = built.skeleton;
	const muzzle = muzzleOf(built.skeleton);
	switch (act.how) {
		case "tap":
		case "paw": {
			const strikes =
				act.strikes ??
				tapping(act.times ?? 3).strikes.map((it) => it + act.from);
			const end = act.from + lasts;
			const right = act.leftLast ? strikes.slice(0, -1) : strikes;
			if (right.length)
				striking(
					now,
					"RF",
					second,
					{
						from: act.from,
						strikes: right,
						end: act.leftLast ? right.at(-1)! + BACK : end,
					},
					H,
					act.how === "paw",
				);
			if (act.leftLast)
				striking(
					now,
					"LF",
					second,
					{ from: strikes.at(-1)! - 0.55, strikes: strikes.slice(-1), end },
					H,
					false,
				);
			break;
		}
		case "nod": {
			const times = act.times ?? 2;
			const w = held(u, lasts, 0.25, 0.3);
			const wave = 0.5 - 0.5 * Math.cos((2 * Math.PI * times * u) / lasts);
			now.low += w * 0.34 * wave;
			now.nose += w * 0.3 * wave;
			break;
		}
		case "shake": {
			const times = act.times ?? 2;
			const w = held(u, lasts, 0.25, 0.3);
			const wave = Math.sin((2 * Math.PI * times * u) / lasts);
			now.left += w * 0.42 * wave;
			now.tilt += w * 0.14 * wave;
			ears(now, w * 0.5, 0.35, 0.4);
			break;
		}
		case "look": {
			const w = held(u, lasts, 0.6, 0.7);
			towards(now, w, seeing(built, act.to ?? [0, 1.4, 3]));
			ears(now, w, -0.3);
			break;
		}
		case "eat": {
			const to = act.to ?? [0, 1.05, muzzle[2] + 0.1];
			const takes = Math.min(1.1, lasts * 0.4);
			const w = gently(u / 0.7) * (1 - gently((u - takes) / 0.8));
			towards(now, w, reached(built, to, -0.12));
			// (Its lips work at what it takes, and then its jaws.)
			const chews =
				smooth(takes - 0.3, takes + 0.1, u) * gently((lasts - u) / 0.4);
			now.jaw = Math.max(
				now.jaw,
				chews * (0.3 + 0.3 * Math.sin(u * 13)),
				w * 0.5 * smooth(0.5, 0.8, u) * smooth(takes + 0.1, takes - 0.1, u),
			);
			now.low += chews * 0.05;
			now.nose += chews * 0.025 * Math.sin(u * 13);
			ears(now, w, -0.3);
			break;
		}
		case "nuzzle": {
			const w = held(u, lasts, 0.8, 0.8);
			const rub = 0.035 * H * Math.sin(u * 4.4) * smooth(0.7, 1.1, u);
			const [x, y, z] = act.to ?? [0, 1.25, muzzle[2]];
			towards(
				now,
				w,
				reached(built, [x, y + rub, z], 0.12, 0.05 * Math.sin(u * 2.2)),
			);
			ears(now, w, 0.12, 0.35);
			now.lids = Math.max(now.lids, w * 0.55);
			break;
		}
		case "graze": {
			const w = held(u, lasts, 1.2, 1.2);
			const aside = 0.12 * H * Math.sin(u * 0.55);
			towards(
				now,
				w,
				reached(built, [aside, 0.03 * H, spots.neck1[2] + 0.36 * H], 0.1),
			);
			now.root = [now.root[0], now.root[1] - 0.008 * H * w, now.root[2]];
			now.jaw = Math.max(now.jaw, w * (0.3 + 0.3 * Math.sin(u * 9)));
			ears(now, w, 0.05, 0.3);
			break;
		}
		case "shy": {
			// (Back on its haunches at once, and slowly on again.)
			const w = gently(u / 0.22) * gently((lasts - u) / 1.1);
			const off = act.to ? (act.to[0] > 0 ? -1 : 1) : 1;
			now.root = [
				now.root[0] + off * 0.05 * H * w,
				now.root[1] - 0.035 * H * w,
				now.root[2] - 0.12 * H * w,
			];
			now.pitch -= 0.09 * w;
			const shake = 0.05 * Math.exp(-u * 1.6) * Math.sin(u * 21);
			towards(now, w, {
				low: -0.4,
				curl: 0.12,
				nose: -0.3,
				...(act.to && { left: seeing(built, act.to).left * 0.8 }),
			});
			now.left += shake * w;
			ears(now, w, -0.4);
			now.tail.lift += 0.7 * w;
			for (const [name, by] of [
				["LF", 1],
				["RF", 0.55],
			] as const) {
				const t = clamp((u - 0.03) / 0.34);
				now.feet[name] = {
					at: [
						off * 0.03 * H * by * gently(t),
						Math.sin(Math.PI * t) * 0.09 * H * by,
						-0.05 * H * gently(t) * (1 - gently((u - lasts + 0.9) / 0.8)),
					],
					pitch: Math.sin(Math.PI * t) * 0.6 * by,
				};
			}
			break;
		}
		case "nip": {
			const to = act.to ?? [0.4, 1.3, muzzle[2]];
			const draws = held(u, lasts, 0.35, 0.7);
			const snaps = smooth(0.34, 0.5, u) * smooth(0.95, 0.6, u);
			ears(now, draws, 1.05, 0);
			const aim = reached(built, to, -0.32);
			towards(now, draws, {
				low: -0.1,
				curl: 0.35,
				nose: 0.05,
				left: aim.left * 0.75,
			});
			towards(now, snaps, aim);
			now.jaw = Math.max(now.jaw, smooth(0.3, 0.42, u) * smooth(0.56, 0.5, u));
			now.root = [now.root[0], now.root[1], now.root[2] + 0.04 * H * snaps];
			now.tail.swing += 1.1 * draws * Math.sin(u * 9);
			break;
		}
		case "strain": {
			const w = held(u, lasts, 0.4, 0.6);
			const aim = act.to ? seeing(built, act.to).left : 1;
			// (One way as far as that goes, then the other, higher each time; and its feet do not stand still.)
			const wave = Math.sin(u * 2.5 - 0.6);
			towards(now, w, {
				low: -0.28 + 0.16 * Math.sin(u * 3.7),
				curl: 0.18,
				nose: -0.12 + 0.2 * Math.sin(u * 4.4),
				left: aim * (0.75 + 0.75 * wave),
				tilt: -Math.sign(aim) * 0.24 * (0.4 + wave),
			});
			ears(now, w, 0.45 + 0.3 * Math.sin(u * 5), 0.35);
			now.root = [
				now.root[0] + 0.025 * H * w * Math.sin(u * 2.5),
				now.root[1] - 0.012 * H * w,
				now.root[2] - 0.045 * H * w * (0.5 + 0.5 * Math.sin(u * 1.8)),
			];
			now.yaw += 0.05 * w * Math.sin(u * 2.5 - 0.2);
			now.bend += 0.1 * w * wave * Math.sign(aim);
			now.tail.swing += 1.2 * w * Math.sin(u * 7);
			(["LF", "RF"] as const).forEach((name, k) => {
				const turn = (u - k * 0.62) / 1.24;
				const t = clamp((turn - Math.floor(turn)) / 0.36);
				const up = Math.sin(Math.PI * t) * w;
				now.feet[name] = {
					at: [0, up * 0.09 * H, up * 0.03 * H],
					pitch: up * 0.8,
				};
			});
			break;
		}
		case "droop": {
			const w = held(u, lasts, 1.8, 1.4);
			towards(now, w, { low: 0.62, curl: 0.15, nose: 0.1 });
			ears(now, w, 0.3, 0.75);
			now.lids = Math.max(now.lids, 0.55 * w);
			resting(now, "RH", w, H);
			break;
		}
		case "neigh": {
			const w = held(u, lasts, 0.45, 0.6);
			towards(now, w, { low: -0.36, curl: -0.05, nose: -0.42 });
			now.jaw = Math.max(now.jaw, w * (0.75 + 0.25 * Math.sin(u * 31)));
			now.nose += w * 0.02 * Math.sin(u * 33);
			ears(now, w, 0.1);
			break;
		}
		case "snort": {
			const w = held(u, lasts, 0.25, 0.4);
			now.low += 0.22 * w;
			now.nose += w * (0.2 + 0.05 * Math.sin(u * 26));
			now.jaw = Math.max(now.jaw, w * 0.3 * (0.5 + 0.5 * Math.sin(u * 40)));
			break;
		}
		default: {
			// It goes up on its hind legs, its fore feet drawn in.
			const w = held(u, lasts, 0.75, 0.75);
			const up = 0.78 * w;
			now.pitch -= up;
			const hip = [spots.femur[1], spots.femur[2]] as const;
			const [cy, cz] = [spots.pelvis[1], 0];
			// (Round its hips: what the trunk is turned about lies before them.)
			const [dy, dz] = [hip[0] - cy, hip[1] - cz];
			const [c, s] = [Math.cos(-up), Math.sin(-up)];
			now.root = [
				now.root[0],
				now.root[1] + dy - (dy * c - dz * s) - 0.07 * H * w,
				now.root[2] + dz - (dy * s + dz * c) + 0.07 * H * w,
			];
			const beat = randomOf(seed, 5)() * 3;
			(["LF", "RF"] as const).forEach((name, k) => {
				const paddle = 0.05 * H * Math.sin(u * 6 + beat + k * 2.2);
				now.feet[name] = {
					at: [
						0,
						w * (0.72 * H + paddle),
						w * (-0.06 * H + 0.08 * H * k + paddle),
					],
					pitch: 1.5 * w,
				};
			});
			towards(now, w, { low: 0.2, curl: 0.3, nose: 0.55 });
			ears(now, w, 0.5);
			now.tail.lift += 0.5 * w;
		}
	}
	void head;
}
/** One hind foot stands on its toe, that hip lower than the other. */
export function resting(now: Stance, foot: "LH" | "RH", w: number, H: number) {
	const side = foot === "RH" ? 1 : -1;
	now.roll += side * 0.035 * w;
	now.root = [
		now.root[0] + side * 0.012 * H * w,
		now.root[1] - 0.006 * H * w,
		now.root[2],
	];
	now.feet[foot] = { at: [0, 0, 0.05 * H * w], pitch: 0.62 * w };
}
