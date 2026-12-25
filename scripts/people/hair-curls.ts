/** Curls: a puffed mass with a scalloped edge, and curled locks over it or hanging from it. */
import type { Hairdo } from "./hair";
import { grown, height, type Level, type Cut, runOf } from "./hair-cuts";
import { offEars, run } from "./hair-flow";
import {
	add,
	cross,
	dirOf,
	downOf,
	mix,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import { outward, type Solids } from "./hair-mesh";

interface Puff {
	/** Millimetres off the skin: over the top, in front, at the sides, behind. */
	lift: [number, number, number, number];
	past: [number, number, number];
	/** Half the width of one bunch of curls and how far it swells, in millimetres. */
	bump: [number, number];
	/** Little curls standing from the mass: how many, how wide in millimetres. */
	curls: [number, number];
	/** With curls that hang over the brow and before the ears: how many, how wide in millimetres. */
	hung?: [number, number];
	/** With locks combed up from the hairline. */
	swept?: boolean;
	/** Cut closer toward the nape, by so much of its height there. */
	taper?: number;
	/** It stays full for so many millimetres past the hairline beside the face and behind: a ball, not a cap. */
	round?: number;
}
export const puffs = {
	curly: {
		lift: [20, 19, 32, 26],
		past: [2, 2, 14],
		bump: [15, 11],
		curls: [120, 17],
		hung: [34, 14],
	},
	tightCurls: {
		lift: [17, 15, 16, 15],
		past: [4, 0, 8],
		bump: [10, 7],
		curls: [140, 12],
		hung: [24, 10],
		taper: 0.45,
	},
	shortAfro: {
		lift: [26, 22, 21, 22],
		past: [0, 0, 8],
		bump: [17, 13],
		curls: [70, 12],
		swept: true,
		taper: 0.72,
	},
	afro: {
		lift: [46, 32, 60, 62],
		past: [0, 50, 62],
		bump: [30, 19],
		curls: [26, 15],
		swept: true,
		round: 40,
	},
} satisfies Record<string, Puff>;

/** `count` directions spread evenly over the ball. */
export function spread(count: number, turn = 0): P[] {
	return Array.from({ length: count }, (_, i) => {
		const y = 1 - (2 * (i + 0.5)) / count;
		const a = i * 2.39996 + turn;
		const r = Math.sqrt(1 - y * y);
		return [r * Math.sin(a), y, r * Math.cos(a)];
	});
}

export function puffed(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	puff: Puff,
	next: () => number,
) {
	const full = 1 + 0.4 * how.full + 0.25 * how.long;
	const [top, front, side, back] = puff.lift;
	const [wide, swell] = puff.bump.map((v) => v / 1000) as [number, number];
	// A bunch's half width as a chord of the ball, and so many that they just overlap.
	const reach = wide / 0.11;
	const centres = spread(Math.round(6 / reach ** 2), next() * 6).map((d) =>
		unit(add(d, [next() - 0.5, next() - 0.5, next() - 0.5], reach * 0.5)),
	);
	/** How much the bunch at this direction swells: round tops with creases between. */
	const bumped = (d: P) => {
		let most = 0;
		for (const c of centres) {
			const far =
				((d[0] - c[0]) ** 2 + (d[1] - c[1]) ** 2 + (d[2] - c[2]) ** 2) /
				reach ** 2;
			if (far < 1) most = Math.max(most, Math.sqrt(1 - far));
		}
		return most * swell;
	};
	const lifted = (d: P, within: number) => {
		const a = Math.abs((Math.atan2(d[0], d[2]) * 180) / Math.PI);
		const low =
			a < 90
				? mix(front, side, smooth(25, 85, a))
				: mix(side, back, smooth(100, 160, a));
		const base = mix(top, low, smooth(20, 75, downOf(d))) / 1000;
		const on = within + (puff.round ?? 0) * smooth(48, 84, a);
		const edge = Math.sqrt(smooth(-6, Math.min(40, 26 + top * 0.35), on));
		const short = 1 - (puff.taper ?? 0) * smooth(68, 118, downOf(d));
		return (
			short *
			(base * full * (0.15 + 0.85 * edge) + bumped(d) * (0.4 + 0.6 * edge))
		);
	};
	const many = 60;
	const strands = Array.from({ length: many }, (_, i) => {
		const round = (((i / many) * 360 + 180) % 360) - 180;
		const a = Math.abs(round);
		return run(
			skull,
			how,
			{
				root: [0, 1, 0],
				round,
				past: mix(
					mix(puff.past[0], puff.past[1], smooth(58, 92, a)),
					puff.past[2],
					smooth(112, 144, a),
				),
				hem: Number.NEGATIVE_INFINITY,
				lift: (down, within) => lifted(dirOf(down, round), within),
			},
			20,
		);
	});
	// Fine curls seen as one mass have no lines in it.
	solids.mass(strands, 0.012, 0.25, puff.round !== undefined, "closed");
	if (puff.hung && how.bald === "none") {
		const [many, thick] = puff.hung;
		for (let k = 0; k < many; k++) {
			const round = -112 + (224 * (k + 0.2 + 0.6 * next())) / many;
			let edge = 10;
			while (edge < 130 && skull.within(dirOf(edge + 2, round), how) > 0)
				edge += 2;
			if (skull.hidden?.(dirOf(edge - 4, round))) continue;
			// Longest over the brow; every other one stops short of its neighbour.
			const front = 1 - smooth(38, 62, Math.abs(round));
			const long = mix(11, 21 + 6 * next(), front) * (k % 2 ? 0.66 : 1);
			const [from, sway] = [edge - 15, 4.5 + 2.5 * next()];
			const root = lifted(dirOf(from, round), 12) + 0.003;
			const phase = next() * 6;
			const way = next() < 0.5 ? -1 : 1;
			const path = Array.from({ length: 8 }, (_, i) => {
				const t = i / 7;
				// It falls in waves, and turns in at its end.
				const turned = 5 * smooth(0.6, 1, t);
				return skull.at(
					dirOf(
						from +
							(long + 15) * Math.sin(Math.min(1, t * 1.12) * 1.57) -
							turned * 0.6,
						round + sway * Math.sin(phase + t * 5.2) + way * turned,
					),
					mix(root, 0.007, smooth(0.25, 0.8, t)) +
						0.004 * Math.cos(phase + t * 5.2),
				);
			});
			solids.lock(path, {
				wide: (thick / 1000) * (0.85 + 0.4 * next()),
				thick: thick / 2200,
				root: 0.6,
				full: 2.2,
				strip: k,
				line: 0.7,
				slim: true,
			});
		}
	}

	if (puff.swept && how.bald === "none") {
		// From the hairline it is combed up into the mass, all round the face.
		const many = 24;
		for (let k = 0; k < many; k++) {
			const round = -112 + (224 * (k + 0.3 + 0.4 * next())) / many;
			let [on, off] = [10, 130];
			for (let i = 0; i < 9; i++) {
				const middle = (on + off) / 2;
				if (skull.within(dirOf(middle, round), how) > 0) on = middle;
				else off = middle;
			}
			const lean = (next() - 0.5) * 9;
			const long = 16 + 12 * next();
			const path = Array.from({ length: 7 }, (_, i) => {
				const t = i / 6;
				const d = dirOf(on - long * t, round + lean * t);
				const rise = lifted(d, skull.within(d, how));
				return skull.at(d, mix(0.001, rise + 0.002, smooth(0, 0.62, t)));
			});
			if (skull.hidden?.(dirOf(on - 4, round))) continue;
			solids.lock(path, {
				wide: 0.011 + 0.006 * next(),
				thick: 0.005,
				root: 0.3,
				full: 1.4,
				strip: k,
				line: 0.2,
				slim: true,
			});
		}
	}
	const count = Math.round(puff.curls[0] * 0.72);
	const thick = puff.curls[1] * 1.1;
	if (!count) return;
	let made = 0;
	for (const d of spread(Math.round(count * 2.1), next() * 6)) {
		const within = skull.within(d, how);
		if (within < 1 || made >= count || skull.hidden?.(d)) continue;
		made++;
		const at = skull.at(d, lifted(d, within) - 0.006);
		curl(solids, skull, at, thick / 1000, next);
	}
}

/** A short lock turned into a comma, lying on the mass: a drawn curl. */
function curl(
	solids: Solids,
	skull: Skull,
	at: P,
	wide: number,
	next: () => number,
) {
	const out = outward(skull, at);
	const side = unit(cross(out, [0.001, 1, 0]));
	const up = cross(side, out);
	// Mostly hanging from its root, a little to one side or the other.
	const a = -Math.PI / 2 + (next() - 0.5) * 2.4;
	const one: P = add(add([0, 0, 0], side, Math.cos(a)), up, Math.sin(a));
	const two: P = cross(out, one);
	const r = wide * (0.8 + 0.4 * next());
	const turn = next() < 0.5 ? -1 : 1;
	const path = Array.from({ length: 7 }, (_, i) => {
		const t = i / 6;
		const b = t * 3.6;
		return add(
			add(add(at, one, Math.sin(b) * r), two, (1 - Math.cos(b)) * r * turn),
			out,
			0.003 + 0.008 * Math.sin(t * Math.PI),
		);
	});
	solids.lock(path, {
		wide: wide * 1.05,
		thick: wide * 0.45,
		root: 0.8,
		strip: Math.floor(next() * 4),
		line: 0.35,
		slim: true,
	});
}

interface Clumps {
	cut: Cut;
	/** Where they end. */
	to: [Level, Level];
	/** How many lie side by side all round, and how far down the next row lies, in millimetres. */
	round: number;
	step: number;
	/** How long and how wide one is, and how far its end stands off, in millimetres. */
	long: number;
	wide: number;
	flick: number;
	/** How far it waves to either side, and the length of a wave, in millimetres. */
	wave: [number, number];
	/** Sweeps front-facing curls back slightly so eyes remain readable in profile. */
	clearFace?: boolean;
}
const under = (hem: [Level, Level], lift: Cut["lift"]): Cut => ({
	lift,
	parted: true,
	past: [-2, 0, 0],
	hem,
	flare: 30,
	tuft: [12, 30],
	drawn: "longCurls",
	peak: true,
	shade: true,
	wave: [8, 80],
	fine: [44, 18],
});
export const clumps = {
	fluffy: {
		cut: under(["mouth", "chin"], [40, 26, 34, 36]),
		to: ["mouth", "neck"],
		round: 18,
		step: 40,
		long: 104,
		wide: 42,
		flick: 24,
		wave: [9, 62],
		clearFace: true,
	},
	/** Wide round the cheeks, down to the neck. */
	cloudCurls: {
		cut: {
			...under(["nose", "neck"], [42, 20, 68, 54]),
			flare: 22,
			under: 6,
		},
		to: ["mouth", "neck"],
		round: 20,
		step: 36,
		long: 92,
		wide: 38,
		flick: 20,
		wave: [8, 56],
		clearFace: true,
	},
	bigCurls: {
		cut: under(["shoulder", "chest"], [20, 14, 36, 36]),
		to: ["shoulder", "chest"],
		round: 22,
		step: 50,
		long: 250,
		wide: 34,
		flick: 26,
		wave: [12, 92],
		clearFace: true,
	},
	wildElder: {
		cut: {
			...under(["nose", "neck"], [30, 20, 62, 50]),
			flare: 28,
			under: 4,
		},
		to: ["eye", "neck"],
		round: 22,
		step: 32,
		long: 74,
		wide: 42,
		flick: 24,
		wave: [10, 48],
	},
} satisfies Record<string, Clumps>;

/** A mass of waves, and over it short pointed locks in rows, each row's ends over the roots of the next. */
export function clumped(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	of: Clumps,
	next: () => number,
) {
	grown(solids, skull, how, of.cut, next);
	const full = 1 + 0.25 * how.full;
	const [bow, turn] = of.wave.map((v) => v / 1000) as [number, number];
	const [step, long] = [of.step / 1000, of.long / 1000];
	for (let k = 0; k < 2 * of.round; k++) {
		// Every other one begins half a row lower.
		const angle = (360 * (k / 2 + 0.36 * (next() - 0.5))) / of.round;
		const round = (((angle % 360) + 540) % 360) - 180;
		const own = runOf(skull, how, of.cut, round);
		if (of.clearFace && Math.abs(round) < 38)
			own.hem = Math.max(own.hem, skull.brow + 0.004);
		if (Math.abs(round) > 44) {
			const end = height(skull, of.to[Math.abs(round) < 110 ? 0 : 1]);
			own.hem = end - how.long * 0.09 + (next() - 0.6) * 0.05;
		}
		const axis = run(skull, how, own, 72);
		const each = Math.hypot(...sub(axis[1]!, axis[0]!));
		const total = each * 71;
		const on = (far: number) => {
			const i = Math.min(70, Math.max(0, Math.floor(far / each)));
			return add(axis[i]!, sub(axis[i + 1]!, axis[i]!), far / each - i);
		};
		const hand = round < 0 ? -1 : 1;
		const frontFace = of.clearFace ? smooth(92, 32, Math.abs(round)) : 0;
		const calm = 1 - 0.55 * frontFace;
		for (
			let end = total - (k % 2 ? 0.5 : 0) * 2 * step;
			end > 0.045;
			end -= 2 * step
		) {
			const much = 0.75 + 0.5 * next();
			// The uppermost begin at the parting itself, and lie flat there.
			const from = Math.max(0.002, end - long * much);
			const flat = smooth(0.02, 0.1, end - 0.03);
			const phase = round / 30 + next() * 2;
			const off = 0.004 + 0.008 * next() * flat;
			const aside = (next() < 0.7 ? 1 : -1) * hand * (0.5 + next());
			// Over the top an end lies on the others: standing up it would be a horn.
			const high = downOf(unit(sub(on(end), skull.c)));
			const flick = (of.flick / 1000) * smooth(24, 92, high) * much * calm;
			const path = Array.from({ length: 10 }, (_, i) => {
				const t = i / 9;
				const p = on(mix(from, end, t));
				const out = outward(skull, p);
				const along = unit(sub(on(mix(from, end, t) + 0.004), p));
				const side = unit(cross(along, out));
				const a = phase + ((end - from) * t * 2 * Math.PI) / turn;
				const tip = smooth(0.5, 1, t) ** 2;
				const lift =
					off * smooth(0, 0.4, t) +
					bow * calm * 0.5 * (1 - Math.cos(a)) * smooth(0, 0.3, t) * flat +
					flick * tip -
					(0.006 + off) * tip * smooth(70, 30, high);
				const q = add(
					add(p, side, bow * calm * Math.sin(a) * smooth(0, 0.3, t)),
					out,
					lift * full,
				);
				const nudged = add(
					q,
					side,
					(of.flick / 1000) * 0.6 * aside * tip * calm,
				);
				const lowFace = frontFace
					? frontFace * smooth(skull.brow + 0.02, skull.brow - 0.025, nudged[1])
					: 0;
				let cleared: P = nudged;
				if (lowFace) {
					const shifted: P = [
						nudged[0] + hand * 0.014 * lowFace,
						nudged[1],
						nudged[2] - 0.026 * lowFace,
					];
					const rel = sub(shifted, skull.c);
					const d = unit(rel);
					const minR = skull.radius(d) + 0.004;
					cleared = Math.hypot(...rel) < minR ? add(skull.c, d, minR) : shifted;
				}
				return offEars(skull, cleared);
			});
			const wide = (of.wide / 1000) * full * (0.75 + 0.5 * next());
			solids.lock(path, {
				wide,
				thick: wide * mix(0.26, 0.42, flat),
				root: from < 0.02 ? 0.8 : 0.35,
				full: 1.9,
				strip: Math.floor(next() * 4),
				line: 0.45,
				slim: true,
			});
		}
	}
}
