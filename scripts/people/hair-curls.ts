/** Curls: a puffed mass with a scalloped edge, and curled locks over it or hanging from it. */
import type { Hairdo } from "./hair";
import { grown, height, type Level, type Cut, runOf } from "./hair-cuts";
import { evened, offEars, run } from "./hair-flow";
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
}
export const puffs = {
	curly: {
		lift: [20, 19, 32, 26],
		past: [2, 2, 14],
		bump: [12, 9],
		curls: [190, 11.5],
		hung: [46, 11],
	},
	shortAfro: {
		lift: [26, 22, 21, 22],
		past: [0, 0, 8],
		bump: [14, 11],
		curls: [105, 11.5],
		swept: true,
	},
	afro: {
		lift: [46, 32, 60, 62],
		past: [0, 30, 44],
		bump: [27, 17],
		curls: [120, 15],
		swept: true,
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
		const edge = Math.sqrt(smooth(-6, Math.min(40, 26 + top * 0.35), within));
		return base * full * (0.15 + 0.85 * edge) + bumped(d) * (0.4 + 0.6 * edge);
	};
	const many = 96;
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
			30,
		);
	});
	solids.mass(strands, 0.012, 0.25, false, "closed");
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
			const path = Array.from({ length: 11 }, (_, i) => {
				const t = i / 10;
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
		const many = 30;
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
				return skull.at(d, mix(0.001, rise + 0.004, smooth(0, 0.62, t)));
			});
			if (skull.hidden?.(dirOf(on - 4, round))) continue;
			solids.lock(path, {
				wide: 0.017 + 0.008 * next(),
				thick: 0.007,
				root: 0.75,
				full: 1.6,
				strip: k,
				line: 0.5,
				slim: true,
			});
		}
	}
	const [count, thick] = puff.curls;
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
	const path = Array.from({ length: 6 }, (_, i) => {
		const t = i / 5;
		const b = t * 3;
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

interface Ringlets {
	cut: Cut;
	/** Where they end. */
	to: [Level, Level];
	/** How many, how wide in millimetres; the radius of a turn and the fall of one. */
	count: number;
	wide: number;
	turn: [number, number];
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
	wave: [8, 80],
	fine: [72, 38],
});
export const ringlets = {
	fluffy: {
		cut: under(["mouth", "chin"], [44, 32, 42, 44]),
		to: ["mouth", "chin"],
		count: 40,
		wide: 34,
		turn: [15, 78],
	},
	/** Wide round the cheeks, down to the neck. */
	cloudCurls: {
		cut: {
			...under(["nose", "neck"], [46, 26, 78, 62]),
			flare: 26,
			under: 6,
		},
		to: ["mouth", "mouth"],
		count: 60,
		wide: 27,
		turn: [10, 66],
	},
	bigCurls: {
		cut: under(["shoulder", "chest"], [20, 17, 34, 40]),
		to: ["shoulder", "chest"],
		count: 38,
		wide: 38,
		turn: [17, 105],
	},
} satisfies Record<string, Ringlets>;

/** A mass of waves with ringlets hanging all round it. */
export function ringed(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	of: Ringlets,
	next: () => number,
) {
	grown(solids, skull, how, of.cut, next);
	const [radius, fall] = of.turn.map((v) => v / 1000) as [number, number];
	const full = 1 + 0.25 * how.full;
	// All round, and more of them beside the face, where they fall before the shoulders.
	const rounds = [
		...Array.from(
			{ length: of.count },
			(_, k) => 58 + (244 * (k + next() * 0.8)) / of.count,
		),
		...[40, 48, 56, 64, 72, 80, 89, 98].flatMap((a) => [a, 360 - a]),
	];
	for (const [k, turn] of rounds.entries()) {
		// Two rows: one from the side of the crown, one from underneath and longer.
		const row = k < of.count ? k % 2 : Math.floor((k - of.count) / 2) % 2;
		const round = (((turn % 360) + 180) % 360) - 180;
		const own = runOf(skull, how, of.cut, round);
		const end = height(skull, of.to[Math.abs(round) < 110 ? 0 : 1]);
		own.hem = end - how.long * 0.09 + (next() - 0.6) * 0.11 - row * 0.02;
		const lift = own.lift;
		own.lift = (down, within) =>
			lift(down, within) + (row ? 0.002 : 0.012 * smooth(35, 75, down));
		// Six corners to a turn, or it would go in zigzags.
		const axis = evened(
			run(skull, how, own, 40).slice(row ? 11 : 4),
			fall < 0.07 ? 36 : 30,
		);
		// Neighbours turn nearly alike, so that the waves read as drawn ones.
		const phase = round / 40 + next() * 1.2;
		const way = round < 0 ? -1 : 1;
		let far = 0;
		const path = axis.map((p, i) => {
			if (i) far += Math.hypot(...sub(p, axis[i - 1]!));
			const out = outward(skull, p);
			const side = unit(cross(out, [0, 1, 0]));
			const a = (far / fall) * 2 * Math.PI * way + phase;
			const r = radius * full * smooth(0.01, 0.07, far);
			return offEars(
				skull,
				add(add(p, side, Math.sin(a) * r), out, (1 - Math.cos(a)) * r * 0.6),
			);
		});
		solids.lock(path, {
			wide: (of.wide / 1000) * full * (0.8 + 0.35 * next()),
			thick: (of.wide / 2000) * full,
			strip: k,
			line: 0.7,
			full: 3,
			slim: true,
		});
	}
}
