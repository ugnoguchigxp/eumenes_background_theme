/**
 * Where feet come down. Before anybody walks it is planned from the whole way where each foot stands and from when to
 * when; what a foot does at a time is then read off. A foot that is down does not move, but for its heel or its toes,
 * about which it rolls.
 */
import { Quaternion, Vector3 } from "three";
import { stepAt, type Step } from "../../../src/play";
import type { Built, Foot } from "./built";
import { type Gait, gaitOf } from "./gaits";
import { type Side, sides } from "./people";
import { about, clamp, eased, mix, X, Y } from "./turns";

type Ground = (x: number, z: number) => number;
/** A foot flat on the ground: where its ankle is, how it is turned, and the height that it stands at. */
export type Print = {
	ankle: Vector3;
	turn: Quaternion;
	ground: number;
	/** How badly one stands there: metres between the highest and the lowest that is under it, and more the more aslant. */
	uneven: number;
};
/** A foot stands so from one moment to another; moments are counted in steps, not in seconds. */
type Fall = {
	print: Print;
	lands: number;
	lifts: number;
	/** How far it rolls over its heel when it comes and over its toes when it goes: 1 at a good pace, 0 on the spot. */
	heel: number;
	toes: number;
	/** How far they run then: 0 as they walk. */
	run: number;
	/** What the way to the next print is lifted by, over uneven ground. */
	raised?: { t: number; by: number }[];
};
export type FootNow = {
	ankle: Vector3;
	turn: Quaternion;
	/** Degrees that the toes are bent back up. */
	toes: number;
	down: boolean;
};

/** Where a foot stands whose ankle is `x` beside and `z` before a body that is at a place and turned so. */
export function printed(
	foot: Foot,
	[x, z]: readonly [number, number],
	yaw: number,
	own: { x: number; z: number; out: number },
	groundAt: Ground,
): Print {
	const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
	const at = new Vector3(
		x + own.x * c + own.z * s,
		0,
		z - own.x * s + own.z * c,
	);
	const flat = new Quaternion().setFromAxisAngle(
		Y,
		yaw + (own.out * Math.PI) / 180,
	);
	// The sole lies as the ground does under the heel, the toes and both edges.
	const read = ([dx, dz]: readonly [number, number]) => {
		const off = new Vector3(dx, 0, dz).applyQuaternion(flat);
		return { dx, dz, high: groundAt(at.x + off.x, at.z + off.z) };
	};
	const places: [number, number][] = [
		[-0.03, foot.back + 0.01],
		[0.03, foot.back + 0.01],
		[-0.035, foot.ball.z],
		[0.04, foot.ball.z],
		[0, foot.tip - 0.01],
		[-0.03, foot.ball.z / 2],
		[0.03, foot.ball.z / 2],
	];
	const under = places.map(read);
	const long = foot.tip - foot.back - 0.02;
	const steep = clamp(
		(under[4]!.high - (under[0]!.high + under[1]!.high) / 2) / long,
		-0.5,
		0.5,
	);
	const aslant = clamp(
		((under[1]!.high - under[0]!.high) / 0.06 +
			(under[3]!.high - under[2]!.high) / 0.075) /
			2,
		-0.35,
		0.35,
	);
	const over = ({ dx, dz, high }: ReturnType<typeof read>) =>
		high - steep * dz - aslant * dx;
	const highs = under.map(over);
	const [low, high] = [Math.min(...highs), Math.max(...highs)];
	// What stands close behind the heel or before the toes would be in their way when they roll.
	const close = [foot.back - 0.03, foot.tip + 0.03].map((dz) =>
		Math.max(0, over(read([0, dz])) - high),
	);
	// (Where it cannot lie even, it presses in a little rather than to stand on one point.)
	const ground = high - Math.min(0.005, (high - low) / 2);
	const up = new Vector3(-aslant, 1, -steep).normalize();
	const turn = flat
		.clone()
		.multiply(new Quaternion().setFromUnitVectors(Y, up));
	at.y = ground;
	return {
		ankle: at.add(new Vector3(0, foot.high, 0).applyQuaternion(turn)),
		turn,
		ground,
		uneven: high - low + 0.1 * Math.hypot(steep, aslant) + Math.max(...close),
	};
}

const HEEL = -17;
const TOES = 42;
/** Metres that the foot of whoever runs is lifted more on its way. */
const HIGH = 0.16;
/** The ankle and the foot when a print is rolled over the heel (`tip` < 0) or over the joint of the toes. */
function rolled({ ankle, turn }: Print, foot: Foot, tip: number) {
	if (!tip) return { ankle: ankle.clone(), turn: turn.clone(), toes: 0 };
	const round = about(X, tip);
	const pivot = tip < 0 ? foot.heel : foot.ball;
	const at = pivot.clone().sub(pivot.clone().applyQuaternion(round));
	// The heel is no wheel: what of it would go into the ground raises it.
	let deep = 0;
	for (const place of foot.sole.foot) {
		const y = place.clone().applyQuaternion(round).y + at.y + foot.high;
		deep = Math.max(deep, -y - 0.003);
	}
	at.y += deep;
	return {
		ankle: ankle.clone().add(at.applyQuaternion(turn)),
		turn: turn.clone().multiply(round),
		toes: Math.max(0, tip),
	};
}

/** A foot that stands on its toes alone, its heel so many degrees off the ground. */
export const raisedHeel = (print: Print, foot: Foot, tip: number): FootNow => ({
	...rolled(print, foot, tip),
	down: true,
});

/** What a foot does at a moment, given all that it does. */
export function footAt(
	falls: readonly Fall[],
	foot: Foot,
	when: number,
): FootNow {
	const next = falls.findIndex(({ lands }) => lands > when);
	const i = (next < 0 ? falls.length : Math.max(1, next)) - 1;
	const fall = falls[i]!;
	const { print, lands, lifts, heel, toes } = fall;
	if (when <= lifts || i === falls.length - 1) {
		const came = heel * HEEL * (1 - eased(when, lands, lands + 0.24));
		const from = Math.max(lands + 0.3, lifts - 0.6);
		const goes = toes * TOES * clamp((when - from) / (lifts - from)) ** 1.7;
		return { ...rolled(print, foot, came || goes), down: true };
	}
	return {
		...swung(
			foot,
			fall,
			falls[i + 1]!,
			(when - lifts) / (falls[i + 1]!.lands - lifts),
		),
		down: false,
	};
}
/** From one print to the next: `t` goes from 0 to 1. */
function swung(foot: Foot, a: Fall, b: Fall, t: number) {
	const [from, to] = [
		rolled(a.print, foot, a.toes * TOES),
		rolled(b.print, foot, b.heel * HEEL),
	];
	const [off, on] = [a.toes * TOES, b.heel * HEEL];
	// The toes come up under the heel first, then the heel goes out before them.
	const half = 14 * a.toes;
	const tip =
		t < 0.4
			? mix(off, half, eased(t, 0, 0.4))
			: mix(half, on, eased(t, 0.4, 1));
	const flat = a.print.turn.clone().slerp(b.print.turn, eased(t));
	// (It is on its way when it leaves the ground: the heel has gone ahead already.)
	const go =
		t * t * (3 - 2 * t) +
		0.55 * a.toes * t * (1 - t) ** 2 -
		0.12 * b.heel * t * t * (t - 1);
	const ankle = from.ankle.clone().lerp(to.ankle, go);
	ankle.y += (0.026 + 0.012 * a.toes) * Math.sin(Math.PI * t) ** 2;
	// (Whoever runs draws the heel up behind them.)
	ankle.y += HIGH * Math.min(a.run, b.run) * Math.sin(Math.PI * t);
	ankle.y += raise(a.raised, t);
	return {
		ankle,
		turn: flat.multiply(about(X, tip)),
		toes: Math.max(0, off) * (1 - eased(t, 0, 0.35)),
	};
}
/** Over each place that is in the way, the foot is as high as it has to be; between them it rises and comes down. */
const raise = (raised: Fall["raised"], t: number) =>
	Math.max(
		0,
		...(raised ?? []).map(
			({ t: at, by }) =>
				by * (t < at ? eased(t, 0, at) : eased(1 - t, 0, 1 - at)),
		),
	);

/** The prints of one foot, one after the other, with all that lies between them. */
export function falling(
	foot: Foot,
	prints: readonly (Pick<Fall, "print" | "lands" | "lifts"> &
		Partial<Pick<Fall, "run">>)[],
	/** How far a foot goes at a good pace. */
	stride: number,
	groundAt: Ground,
): Fall[] {
	const falls: Fall[] = prints.map((it) => ({
		run: 0,
		...it,
		heel: 0,
		toes: 0,
	}));
	for (const [i, a] of falls.entries()) {
		const b = falls[i + 1];
		if (!b) break;
		const way = b.print.ankle.clone().sub(a.print.ankle);
		const ahead = new Vector3(0, 0, 1).applyQuaternion(b.print.turn);
		const long = clamp(way.dot(ahead) / stride, 0, 1);
		// (Up a slope one pushes off further.)
		a.toes =
			mix(way.length() > 0.02 ? 0.22 : 0, 1, long ** 0.8) *
			(1 + 1.6 * clamp(way.y, 0, 0.3));
		b.heel = long ** 1.3 * mix(1, 0.4, b.run);
		a.raised = [];
		for (let k = 1; k < 30; k++) {
			const t = k / 30;
			const { ankle, turn, toes } = swung(foot, { ...a, raised: [] }, b, t);
			const clear = 0.014 * Math.sin(Math.PI * t);
			let by = 0;
			const ball = foot.ball.clone().applyQuaternion(turn).add(ankle);
			const bent = turn.clone().multiply(about(X, -toes));
			for (const [from, places, turned] of [
				[ankle, foot.sole.foot, turn],
				[ball, foot.sole.toes, bent],
			] as const)
				for (const place of places) {
					const at = place.clone().applyQuaternion(turned).add(from);
					by = Math.max(by, groundAt(at.x, at.z) + clear - at.y);
				}
			if (by > 0) a.raised.push({ t, by });
		}
	}
	return falls;
}

export type Walk = {
	falls: Record<Side, Fall[]>;
	/** At what time they have come so many steps far. */
	when(steps: number): number;
	/** How far they have come at a time: in steps, and how they hold themselves meanwhile. */
	at(second: number): {
		steps: number;
		/** Where in the round of two steps they are, as the walk of the people counts it. */
		round: number;
		/** How much of a full walk it is, 0 to 1; and 1 while they step at all, but for the first and the last moment. */
		pace: number;
		goes: number;
		/** How far they run: 0 as they walk. */
		run: number;
		/** How much shorter and quicker their steps are than on even ground: 1 there, more on a slope. */
		quick: number;
		yaw: number;
		/** Which way they will be turned a little later. */
		soon: number;
		/** The height of the ground that carries them. */
		ground: number;
	};
};
/** Seconds from one moment of a plan to the next. */
const TICK = 1 / 60;
/** So many times as fast as they walk one begins to run, and does nothing else. */
const RUNNING = [1.1, 1.8] as const;
/** Parts of a step that the foot of whoever runs comes down later and leaves earlier; and metres that it stands further back. */
const SHORT = 0.26;
const BEHIND = 0.07;
/** Radians that they turn on the spot in one step. */
const ROUND = 0.96;
/** Parts of a step by which a foot may come down earlier or later on the way than it would on even ground. */
const AROUND = [0, 0.08, 0.16, 0.24, 0.32, 0.4].flatMap((by) => [by, -by]);

/** All the steps of a way, from standing to standing. */
export function planned(
	way: readonly Step[],
	built: Built,
	groundAt: Ground,
	gait: Gait = gaitOf({ mood: "calm" }),
): Walk {
	const [first, last] = [way[0]!, way.at(-1)!];
	const long = Math.max(1e-6, last.when - first.when);
	const many = Math.max(2, Math.ceil(long / TICK));
	const tick = long / many;
	const at = Array.from({ length: many + 1 }, (_, i) =>
		i === many ? last : stepAt(way, first.when + i * tick),
	);
	const { speed } = built.body;
	const often = 2 / built.walk.seconds;
	/** So many times as often they step to come as far. */
	const short = (built.wound ? 1.4 : 1) * gait.steps;
	const rate = at.map(({ pace, yaw, at: [x, z] }, i) => {
		const turns = Math.abs(yaw - at[Math.max(0, i - 1)]!.yaw) / tick / ROUND;
		// Up and down a slope the steps are shorter.
		const [s, c] = [0.2 * Math.sin(yaw), 0.2 * Math.cos(yaw)];
		const steep =
			Math.abs(groundAt(x + s, z + c) - groundAt(x - s, z - c)) / 0.4;
		return Math.max(
			0.6 * often,
			Math.hypot(short * often * Math.sqrt(pace / speed), turns) *
				(1 + 0.75 * Math.min(0.6, steep)),
		);
	});
	const count = [0];
	const even = smoothed(rate, 0.15 / tick);
	for (let i = 1; i <= many; i++)
		count.push(count[i - 1]! + ((even[i - 1]! + even[i]!) / 2) * tick);
	const steps = Math.max(2, Math.round(count.at(-1)!));
	const by = steps / count[many]!;
	const runs = smoothed(
		at.map(({ pace }) => (gait.runs ? eased(pace / speed, ...RUNNING) : 0)),
		0.15 / tick,
	);
	for (const i of count.keys()) count[i]! *= by;
	count[many] = steps;

	const when = (n: number) => {
		const i = clamp(count.findIndex((it) => it >= n) || 1, 1, many);
		const [a, b] = [count[i - 1]!, count[i]!];
		const t = clamp((n - a) / (b - a || 1));
		return first.when + (i - 1 + t) * tick;
	};
	/** Where on the way they are after so many steps. */
	const after = (n: number) => stepAt(way, when(n));
	/** How far they run then. */
	const run = (n: number) =>
		runs[clamp(Math.round((when(n) - first.when) / tick), 0, many)]!;
	const early = after(1.5).yaw - first.yaw;
	// Who turns goes off with the foot of that side; who does not, with the one that carries less.
	const { left, right } = built.feet;
	const begins: Side =
		Math.abs(early) > 0.35
			? early > 0
				? "left"
				: "right"
			: left.stands.x + right.stands.x > 0
				? "right"
				: "left";
	const falls = {} as Walk["falls"];
	const highs: { n: number; high: number }[] = [];
	for (const { side, g } of sides) {
		const foot = built.feet[side];
		const stand = ({ at, yaw }: Step) =>
			printed(foot, at, yaw, foot.stands, groundAt);
		const one = side === begins ? 1 : 2;
		const prints = [
			{
				print: stand(first),
				lands: -0.3,
				lifts: one === 1 ? 0.36 : 1.12,
				run: 0,
			},
		];
		for (let i = one; i <= steps; i += 2) {
			const slow = 1 - clamp(after(i + 0.5).pace / speed);
			const goes = i < steps - 1 ? run(i + 0.5) : 0;
			const own = {
				x: g * mix(foot.hip - 0.028, Math.abs(foot.stands.x), slow),
				z:
					mix(built.joints[ankleOf(built, side) + 2]!, foot.stands.z, slow) -
					BEHIND * goes,
				out: mix(g * 3, foot.stands.out, slow),
			};
			// Nobody steps on the edge of a stone: a little before it or behind it the foot lies even.
			const tried = AROUND.map((by) => {
				const { at, yaw } = after(i + 0.5 + by);
				return { by, print: printed(foot, at, yaw, own, groundAt) };
			});
			const cost = ({ by, print }: (typeof tried)[number]) =>
				print.uneven + 0.03 * Math.abs(by);
			const print =
				i >= steps - 1
					? stand(last)
					: tried.reduce((a, b) => (cost(b) < cost(a) ? b : a)).print;
			// (The last is down and flat before they stand.)
			const lands = Math.min(i - 0.12 + SHORT * goes, steps - 0.3);
			prints.push({ print, lands, lifts: i + 1.12 - SHORT * goes, run: goes });
			if (i < steps - 1) highs.push({ n: i + 0.5, high: print.ground });
		}
		falls[side] = falling(
			foot,
			prints,
			built.walk.speed * built.walk.seconds,
			groundAt,
		);
	}
	const stands = (which: 0 | -1) =>
		(falls.left.at(which)!.print.ground + falls.right.at(which)!.print.ground) /
		2;
	highs.push({ n: 0, high: stands(0) }, { n: steps, high: stands(-1) });
	highs.sort((a, b) => a.n - b.n);

	const goes = at.map((_, i) => {
		const end = Math.min(i, many - i) * tick;
		return eased(end, 0, Math.min(0.3, long / 2));
	});
	const pace = smoothed(
		at.map(({ pace }) => clamp(pace / speed)),
		0.2 / tick,
	).map((it, i) => goes[i]! * mix(0.16, 1, it * it * (3 - 2 * it)));
	const quick = smoothed(
		even.map((it) => Math.max(1, (it * by) / often)),
		0.2 / tick,
	);
	const yaws = smoothed(
		at.map(({ yaw }) => yaw),
		0.22 / tick,
	);
	const odd = begins === "left" ? 0.5 : 0;
	return {
		falls,
		when,
		at(second) {
			const i = clamp((second - first.when) / tick, 0, many);
			const j = Math.min(many - 1, Math.floor(i));
			const read = (list: readonly number[]) =>
				mix(list[j]!, list[j + 1]!, i - j);
			const n = read(count);
			const later = Math.min(many, i + 0.35 / tick);
			return {
				steps: n,
				round: n / 2 + 0.06 + odd,
				pace: read(pace),
				goes: read(goes),
				run: read(runs),
				quick: read(quick),
				yaw: read(yaws),
				soon: mix(
					yaws[Math.floor(later)]!,
					yaws[Math.min(many, Math.floor(later) + 1)]!,
					later % 1,
				),
				ground: through(highs, n),
			};
		},
	};
}
const ankleOf = ({ rig }: Built, side: Side) =>
	rig.names.indexOf(`${side}_foot`) * 3;
/** Each number as the middle of those `wide` before and after it; fewer towards the ends, which stay as they are. */
export function smoothed(list: readonly number[], wide: number) {
	const sum = [0];
	for (const it of list) sum.push(sum.at(-1)! + it);
	return list.map((_, i) => {
		const w = Math.min(Math.round(wide), i, list.length - 1 - i);
		return (sum[i + w + 1]! - sum[i - w]!) / (2 * w + 1);
	});
}
/** A smooth line through heights. */
function through(all: readonly { n: number; high: number }[], n: number) {
	const i = clamp(
		all.findIndex((it) => it.n >= n),
		1,
		all.length - 1,
	);
	const [a, b] = [all[i - 1]!, all[i]!];
	const wide = b.n - a.n || 1;
	const slope = (k: number) => {
		const [p, q] = [all[k - 1], all[k + 1]];
		return p && q ? (q.high - p.high) / (q.n - p.n) : 0;
	};
	const t = clamp((n - a.n) / wide);
	const [t2, t3] = [t * t, t * t * t];
	return (
		(2 * t3 - 3 * t2 + 1) * a.high +
		(t3 - 2 * t2 + t) * wide * slope(i - 1) +
		(3 * t2 - 2 * t3) * b.high +
		(t3 - t2) * wide * slope(i)
	);
}
