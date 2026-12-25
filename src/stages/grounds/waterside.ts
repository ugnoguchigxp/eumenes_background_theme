/** All that is built and grows at a river or a pond: its bed, what holds its banks, the bridge and the jetty over it, reeds, stones and lilies. */
import { type Bridge, bridge } from "../../algorithms/bridge";
import {
	type GroundPlan,
	type Land,
	type Layout,
	layouts,
	type Rim,
	type Waters,
} from "../../algorithms/grounds";
import {
	board,
	type Built,
	corner,
	frame,
	type Of,
	quad,
	type Rgb,
	turned,
	type Frame,
} from "../../algorithms/house/pieces";
import { rock, rockForms } from "../../algorithms/rock";
import { hash2 } from "../../algorithms/value-noise";
import type { V } from "../../algorithms/vector";

const here = frame([0, 0, 0]);
const HALF_WAY = 1.75;

/** What lies under the water where its banks go straight down: earth, as far as one sees into it. */
function bed(out: Built, { rims, bed }: Waters) {
	const of: Of = { stuff: "earth", tint: [0.33, 0.31, 0.25], seed: 5 };
	const all = rims.flat();
	const [x0, x1] = [
		Math.min(...all.map(({ x }) => x)) - 1,
		Math.max(...all.map(({ x }) => x)) + 1,
	];
	const [z0, z1] = [
		Math.min(...all.map(({ z }) => z)) - 1,
		Math.max(...all.map(({ z }) => z)) + 60,
	];
	quad(
		out,
		here,
		[
			[x0, bed, z1],
			[x1, bed, z1],
			[x1, bed, z0],
			[x0, bed, z0],
		],
		of,
	);
}
const stone: Rgb = [0.56, 0.54, 0.49];
/** Whether the bridge's own blocks are there. */
const atBridge =
	({ bridge }: GroundPlan, more = 0) =>
	({ x, z }: { x: number; z: number }) =>
		!!bridge &&
		Math.abs(z - bridge.z) < HALF_WAY + more &&
		Math.abs(x - bridge.x) < bridge.asked.span / 2 + 1;

/** A wall along the edge, straight down into the water, with a coping of cut stone. */
function walled(out: Built, plan: GroundPlan, { rims, bed }: Waters) {
	const crossed = atBridge(plan);
	for (const [n, line] of rims.entries()) {
		let gone = 0;
		for (let k = 1; k < line.length; k++) {
			const [a, b] = [line[k - 1]!, line[k]!];
			const long = Math.hypot(b.x - a.x, b.z - a.z);
			// (The land is to the right of the way along it: seen from the water it goes from `b` to `a`.)
			const [p, q] = facing(a, b);
			quad(
				out,
				here,
				[
					[p.x, bed, p.z],
					[q.x, bed, q.z],
					[q.x, 0, q.z],
					[p.x, 0, p.z],
				],
				{ stuff: "ashlar", tint: [0.48, 0.47, 0.42], seed: 9 },
				{ from: [p === a ? gone : -gone - long, bed] },
			);
			gone += long;
			if (crossed(a) || crossed(b)) continue;
			const at = (r: Rim, far: number, y: number): V => [
				r.x + r.out[0] * far,
				y,
				r.z + r.out[1] * far,
			];
			// Two lengths of the line to a block.
			const block = Math.floor(k / 2);
			const of: Of = {
				stuff: "plaster",
				tint: stone.map(
					(c) => c * (0.95 + 0.035 * ((block * 7 + n) % 4)),
				) as unknown as Rgb,
				seed: (block * 53) % 256,
			};
			const [low, top] = [-0.2, 0.04];
			quad(
				out,
				here,
				[
					at(p, -0.05, low),
					at(q, -0.05, low),
					at(q, -0.05, top),
					at(p, -0.05, top),
				],
				of,
			);
			quad(
				out,
				here,
				[
					at(p, -0.05, top),
					at(q, -0.05, top),
					at(q, 0.4, top),
					at(p, 0.4, top),
				],
				of,
			);
			quad(
				out,
				here,
				[
					at(q, 0.4, -0.02),
					at(p, 0.4, -0.02),
					at(p, 0.4, top),
					at(q, 0.4, top),
				],
				of,
			);
			quad(
				out,
				here,
				[at(q, -0.05, low), at(p, -0.05, low), at(p, 0, low), at(q, 0, low)],
				of,
			);
		}
	}
}
/** Which of two places on the edge comes first for whoever looks at it from the water. */
function facing(a: Rim, b: Rim): [Rim, Rim] {
	// (Up is y: the face looks along (b - a) × up, and that has to be away from the land.)
	const [dx, dz] = [b.x - a.x, b.z - a.z];
	return -dz * a.out[0] + dx * a.out[1] < 0 ? [a, b] : [b, a];
}

/** Round piles side by side, driven in along the edge. */
function piled(out: Built, plan: GroundPlan, { rims, bed, level }: Waters) {
	const crossed = atBridge(plan);
	const APART = 0.17;
	for (const [n, line] of rims.entries()) {
		let left = 0;
		for (let k = 1; k < line.length; k++) {
			const [a, b] = [line[k - 1]!, line[k]!];
			const long = Math.hypot(b.x - a.x, b.z - a.z);
			const far = a.z < -30;
			const [p, q] = facing(a, b);
			// Behind them boards hold the earth back.
			quad(
				out,
				here,
				[
					[p.x, bed, p.z],
					[q.x, bed, q.z],
					[q.x, 0.01, q.z],
					[p.x, 0.01, p.z],
				],
				{ stuff: "planks", tint: [0.36, 0.31, 0.25], seed: 3 },
			);
			if (far || crossed(a)) continue;
			for (; left < long; left += APART) {
				const t = left / long;
				const [x, z] = [a.x + t * (b.x - a.x), a.z + t * (b.z - a.z)];
				const own = hash2(Math.round(x * 50), Math.round(z * 50), n + 3);
				const r = 0.072 + 0.018 * own;
				const top = 0.05 + 0.09 * hash2(Math.round(x * 50), 3, n);
				turned(
					out,
					here,
					[x - a.out[0] * 0.05, 0, z - a.out[1] * 0.05],
					[
						[r, level - 0.5],
						[r, top - 0.012],
						[r * 0.8, top],
						[0.002, top + 0.004],
					],
					{
						stuff: "timber",
						tint: [0.42 + 0.07 * own, 0.37 + 0.06 * own, 0.3 + 0.05 * own],
						seed: Math.floor(own * 255),
					},
					6,
				);
			}
			left -= long;
		}
	}
}

/** Another shape's corners and triangles, `scale` as large, put in a frame. */
function shaped(
	out: Built,
	f: Frame,
	{
		position,
		normal,
		index,
	}: {
		position: ArrayLike<number>;
		normal: ArrayLike<number>;
		index: ArrayLike<number>;
	},
	scale: number,
	of: Of,
) {
	const first = out.position.length / 3;
	for (let i = 0; i < position.length; i += 3) {
		const at: V = [
			position[i]! * scale,
			position[i + 1]! * scale,
			position[i + 2]! * scale,
		];
		corner(out, f, at, [normal[i]!, normal[i + 1]!, normal[i + 2]!], of, [
			at[0] + at[2],
			at[1] + at[2] * 0.4,
		]);
	}
	for (let i = 0; i < index.length; i++) out.index.push(first + index[i]!);
}
/** All stones are one of so many. */
const STONES = 6;

/** A tuft of reeds: long leaves that bend over, and brown heads on some of the stalks. */
function reeds(out: Built, f: Frame, high: number, seed: number) {
	const chance = (use: number) => hash2(seed, use, 41);
	const many = 9;
	for (let k = 0; k < many; k++) {
		const turn = chance(k) * 2 * Math.PI;
		const [c, s] = [Math.cos(turn), Math.sin(turn)];
		const off = 0.2 * Math.sqrt(chance(k + 20));
		const [x, z] = [off * Math.cos(k * 2.4), off * Math.sin(k * 2.4)];
		const tall = high * (0.7 + 0.3 * chance(k + 40));
		const lean = tall * (0.08 + 0.3 * chance(k + 60));
		const wide = 0.011 + 0.008 * chance(k + 80);
		const pale = 0.85 + 0.3 * chance(k + 100);
		const of: Of = {
			stuff: "paint",
			tint: [0.36 * pale, 0.42 * pale, 0.25 * pale],
			seed: k * 9,
		};
		const stalk = k % 4 === 0;
		/** Three places up it: it bends the more, the higher. */
		const at = (t: number, side: number): V => {
			const over = stalk ? 0.25 * lean * t * t : lean * t * t;
			const w = wide * (stalk ? 0.5 : 1 - t ** 3) * side;
			return [
				x + c * over - s * w,
				tall * (t - (stalk ? 0 : 0.12 * t * t)),
				z + s * over + c * w,
			];
		};
		const up: V = [c * 0.35, 0.93, s * 0.35];
		const rows = [0, 0.4, 0.75, 1].map((t) =>
			[-1, 1].map((side) =>
				corner(out, f, at(t, side), up, of, [t * tall, side * wide]),
			),
		);
		for (let i = 1; i < rows.length; i++) {
			const [[a, b], [d, e]] = [rows[i - 1]!, rows[i]!] as [
				[number, number],
				[number, number],
			];
			// (One sees them from either side.)
			out.index.push(a, b, e, a, e, d, b, a, e, e, a, d);
		}
		if (stalk && k % 8 === 0) {
			const [px, py, pz] = at(1, 0);
			turned(
				out,
				f,
				[px, py - 0.17, pz],
				[
					[0.002, 0],
					[0.012, 0.012],
					[0.012, 0.13],
					[0.002, 0.15],
				],
				{ stuff: "earth", tint: [0.34, 0.25, 0.19], seed: k },
				5,
			);
		}
	}
}
/** Some leaves of a water lily, flat on the water, each with its notch; and now and then a flower. */
function lily(out: Built, f: Frame, size: number, seed: number) {
	const chance = (use: number) => hash2(seed, use, 43);
	const many = 3 + Math.floor(3 * chance(1));
	for (let k = 0; k < many; k++) {
		const r = size * (0.17 + 0.09 * chance(k + 10));
		const off = k ? size * 0.32 : 0;
		const turn = (k / Math.max(1, many - 1)) * 2 * Math.PI + chance(2) * 6;
		const [x, z] = [off * Math.cos(turn), off * Math.sin(turn)];
		const pale = 0.88 + 0.24 * chance(k + 30);
		const of: Of = {
			stuff: "paint",
			tint: [0.29 * pale, 0.385 * pale, 0.26 * pale],
			seed: k * 5,
		};
		const y = 0.006 + 0.003 * k;
		const first = corner(out, f, [x, y, z], [0, 1, 0], of, [x, z]);
		const from = chance(k + 50) * 6.28;
		const sides = 11;
		for (let i = 0; i <= sides; i++) {
			const a = from + 0.16 + ((2 * Math.PI - 0.32) * i) / sides;
			const at: V = [x + r * Math.cos(a), y + 0.003, z + r * Math.sin(a)];
			corner(out, f, at, [0, 1, 0], of, [at[0], at[2]]);
			if (i) out.index.push(first, first + i + 1, first + i);
		}
	}
	if (chance(3) > 0.42) return;
	const pink = chance(4) < 0.5;
	const of: Of = {
		stuff: "paint",
		tint: pink ? [0.72, 0.56, 0.57] : [0.76, 0.75, 0.69],
		seed: 2,
	};
	for (const [many, long, up] of [
		[8, 0.075, 0.35],
		[6, 0.055, 0.8],
	] as const)
		for (let k = 0; k < many; k++) {
			const a = ((k + (many === 6 ? 0.5 : 0)) / many) * 2 * Math.PI;
			const [c, s] = [Math.cos(a), Math.sin(a)];
			const wide = 0.02;
			const tip: V = [c * long, 0.015 + long * up, s * long];
			const [l, r]: [V, V] = [
				[
					c * long * 0.5 - s * wide,
					0.018 + long * up * 0.4,
					s * long * 0.5 + c * wide,
				],
				[
					c * long * 0.5 + s * wide,
					0.018 + long * up * 0.4,
					s * long * 0.5 - c * wide,
				],
			];
			const n: V = [c * -0.3, 0.9, s * -0.3];
			const four = ([[0, 0.014, 0], l, tip, r] as const).map((p) =>
				corner(out, f, p, n, of, [p[0], p[2]]),
			) as [number, number, number, number];
			const [p, q, t, u] = four;
			out.index.push(p, q, t, p, t, u, p, t, q, p, u, t);
		}
}

/** A jetty of boards on piles. */
function jetty(out: Built, plan: GroundPlan, { bed, level }: Waters) {
	const own = (layouts[plan.layout] as Layout).water?.jetty;
	if (!own) return;
	const { from, to, begins, ends } = own;
	const top = 0.03;
	const wood = (k: number, dark = 1): Of => ({
		stuff: "timber",
		tint: [0.46 * dark, 0.415 * dark, 0.35 * dark],
		seed: (k * 37) % 256,
	});
	const long = begins - ends;
	const many = Math.round(long / 0.15);
	for (let k = 0; k < many; k++) {
		const z = begins - ((k + 0.5) / many) * long;
		const off = 0.03 * (hash2(k, 3, 7) - 0.5);
		board(
			out,
			here,
			[from + off, top - 0.045, z - 0.069],
			[to + off, top, z + 0.069],
			wood(k, 0.93 + 0.14 * hash2(k, 5, 7)),
		);
	}
	for (const x of [from + 0.22, (from + to) / 2, to - 0.22])
		board(
			out,
			here,
			[x - 0.06, top - 0.22, ends + 0.05],
			[x + 0.06, top - 0.045, begins - 0.02],
			wood(60, 0.8),
		);
	for (const z of [ends + 0.25, (begins + ends) / 2 - 0.4])
		for (const x of [from + 0.02, to - 0.02])
			turned(
				out,
				here,
				[x, 0, z],
				[
					[0.1, bed - 0.1],
					[0.1, level],
					[0.095, top + 0.3],
					[0.08, top + 0.32],
					[0.002, top + 0.33],
				],
				wood(70 + x, 0.84),
				9,
			);
}

/** The bridge of a plan as it is built, about its own middle. */
export const bridgeOf = (plan: GroundPlan): Bridge | undefined =>
	plan.bridge && bridge(plan.bridge.asked, plan.seed);

/** All that stays where it is, but for the bridge; a wall is there whatever grows before it. */
export function waterside(out: Built, plan: GroundPlan, land: Land) {
	const waters = land.by;
	if (!waters) return;
	const { bank } = plan.scenery;
	if (waters.sheer) bed(out, waters);
	if (bank === "wall") walled(out, plan, waters);
	if (bank === "piles") piled(out, plan, waters);
	jetty(out, plan, waters);
	for (const [k, { x, z, up }] of (plan.bridge?.lamps ?? []).entries())
		board(
			out,
			here,
			[x - 0.27, waters.bed, z - 0.27],
			[x + 0.27, up + 0.002, z + 0.27],
			{ stuff: "ashlar", tint: stone, seed: k },
			{ but: "d", laid: true },
		);
	const stones = plan.plants.some(({ kind }) => kind === "stone")
		? Array.from({ length: STONES }, (_, k) =>
				rock(rockForms[k % 2 ? "granite" : "fieldstone"], plan.seed + k),
			)
		: [];
	for (const { kind, x, z, size, seed } of plan.plants) {
		if (kind === "stone") {
			const grey = 0.44 + 0.12 * hash2(seed, 1, 3);
			shaped(
				out,
				frame([x, land.at(x, z) - 0.14 * size, z], seed),
				stones[seed % STONES]!,
				size,
				{
					stuff: "plaster",
					tint: [grey * 1.02, grey, grey * 0.93],
					seed: seed % 256,
				},
			);
		} else if (kind === "reeds")
			reeds(out, frame([x, land.at(x, z), z]), size, seed);
		else lily(out, frame([x, waters.level, z], seed), size, seed);
	}
}
