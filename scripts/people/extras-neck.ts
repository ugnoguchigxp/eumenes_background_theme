/** What hangs round the neck: it lies on the skin or on the outermost of the clothes. */
import { Vector3 } from "three";
import { clothArt, swatch } from "./extras-art";
import { type Bind, builder, lerp, type Point, smooth } from "./extras-mesh";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Piece } from "./piece";
import type { Rig } from "./rig";

const CELL = 0.004;
const WIDE = 0.16;
/** How high over the joint at the neck's foot a collar closes in front. */
const collar = 0.074;

export function necks(model: Model, rig: Rig) {
	const chest: number[] = [];
	const { skin } = model.parts;
	const inside = (v: number) =>
		Math.abs(model.at[v * 3]!) < 0.24 &&
		model.at[v * 3 + 1]! > 0.82 &&
		model.at[v * 3 + 1]! < 1.62 &&
		v >= model.head;
	const near = (v: number) =>
		Math.abs(model.at[v * 3]!) < 0.24 &&
		model.at[v * 3 + 1]! > 0.82 &&
		model.at[v * 3 + 1]! < 1.6;
	for (let i = 0; i < skin.length; i += 3)
		if (near(skin[i]!) && near(skin[i + 1]!) && near(skin[i + 2]!))
			chest.push(skin[i]!, skin[i + 1]!, skin[i + 2]!);
	const holders = [...new Set(chest)].filter(inside);
	const joint = (made: Made, name: string) =>
		new Vector3().fromArray(made.joints, rig.names.indexOf(name) * 3);

	/** The front of the body and of what is on it, and how far the neck reaches each way. */
	return (made: Made, layers: Piece[]) => {
		const neck = joint(made, "neck");
		const hips = joint(made, "hips");
		const floor = hips.y - 0.04;
		const columns = Math.ceil((WIDE * 2) / CELL);
		const lines = Math.ceil((neck.y + 0.12 - floor) / CELL);
		const depth = new Float32Array(columns * lines).fill(-9);
		const sheets = [
			{ at: made.at, index: chest as ArrayLike<number> },
			...layers,
		];
		for (const { at, index } of sheets)
			for (let i = 0; i < index.length; i += 3) {
				const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
				// Nothing behind the neck, under the floor or above it shows in front.
				if (Math.max(at[a + 2]!, at[b + 2]!, at[c + 2]!) < neck.z) continue;
				if (Math.max(at[a + 1]!, at[b + 1]!, at[c + 1]!) < floor) continue;
				raster(at, a, b, c, depth, columns, floor);
			}
		/** How far forward the surface is at a place seen from the front. */
		const front = (x: number, y: number) => {
			const c = Math.round((x + WIDE) / CELL - 0.5);
			const r = Math.round((y - floor) / CELL - 0.5);
			let best = -9;
			for (let reach = 1; reach < 6 && best < -1; reach += 2)
				for (let i = -reach; i <= reach; i++)
					for (let j = -reach; j <= reach; j++) {
						const [cc, rr] = [c + i, r + j];
						if (cc >= 0 && cc < columns && rr >= 0 && rr < lines)
							best = Math.max(best, depth[rr * columns + cc]!);
					}
			return best < -1 ? neck.z + 0.08 : best;
		};
		const axis = neck.z + 0.008;
		// The corners near the neck, once: how high, how far out and which way.
		const ringed: number[] = [];
		const keep = (at: Float32Array, v: number) => {
			const y = at[v * 3 + 1]!;
			if (y < neck.y - 0.02 || y > neck.y + 0.15) return;
			const [x, z] = [at[v * 3]!, at[v * 3 + 2]! - axis];
			const r = Math.hypot(x, z);
			if (r < 0.105) ringed.push(y, r, x / r, z / r);
		};
		for (const v of holders) keep(made.at, v);
		for (const { at } of layers)
			for (let v = 0; v < at.length / 3; v++) keep(at, v);
		/** How far from the neck's middle its surface is, an angle round from the front. */
		const round = (angle: number, y: number) => {
			const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
			let far = 0;
			for (let i = 0; i < ringed.length; i += 4)
				if (
					ringed[i + 1]! > far &&
					Math.abs(ringed[i]! - y) < 0.011 &&
					ringed[i + 2]! * sin + ringed[i + 3]! * cos > 0.965
				)
					far = ringed[i + 1]!;
			return far || 0.06;
		};
		const known = new Map<number, Bind>();
		/** As the nearest skin is held; places a centimetre or so apart are held alike. */
		const bind = (p: Vector3): Bind => {
			const [x, y, z] = [p.x, p.y, p.z].map((n) => Math.round(n / 0.015));
			const key = (x! * 512 + y!) * 512 + z!;
			const had = known.get(key);
			if (had) return had;
			let [best, at] = [9, 0];
			for (const v of holders) {
				const dy = made.at[v * 3 + 1]! - p.y;
				if (dy * dy >= best) continue;
				const far =
					(made.at[v * 3]! - p.x) ** 2 +
					dy * dy +
					(made.at[v * 3 + 2]! - p.z) ** 2;
				if (far < best) [best, at] = [far, v];
			}
			const own = [0, 1, 2, 3].map((k): [number, number] => [
				made.of[at * 4 + k]!,
				made.hold[at * 4 + k]! / 255,
			]);
			known.set(key, own);
			return own;
		};
		return { neck, hips, axis, front, round, bind };
	};
}
type Neckline = ReturnType<ReturnType<typeof necks>>;

/** One triangle seen from the front, into the depths; `a`, `b` and `c` are where its corners begin. */
function raster(
	at: Float32Array,
	a: number,
	b: number,
	c: number,
	depth: Float32Array,
	columns: number,
	floor: number,
) {
	const lines = depth.length / columns;
	const ax = (at[a]! + WIDE) / CELL - 0.5;
	const ay = (at[a + 1]! - floor) / CELL - 0.5;
	const bx = (at[b]! + WIDE) / CELL - 0.5 - ax;
	const by = (at[b + 1]! - floor) / CELL - 0.5 - ay;
	const cx = (at[c]! + WIDE) / CELL - 0.5 - ax;
	const cy = (at[c + 1]! - floor) / CELL - 0.5 - ay;
	const x0 = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx)));
	const x1 = Math.min(columns - 1, Math.floor(ax + Math.max(0, bx, cx)));
	const y0 = Math.max(0, Math.ceil(ay + Math.min(0, by, cy)));
	const y1 = Math.min(lines - 1, Math.floor(ay + Math.max(0, by, cy)));
	const den = bx * cy - cx * by;
	if (x0 > x1 || y0 > y1 || Math.abs(den) < 1e-9) return;
	for (let r = y0; r <= y1; r++)
		for (let col = x0; col <= x1; col++) {
			const [px, py] = [col - ax, r - ay];
			const u = (px * cy - py * cx) / den;
			const v = (py * bx - px * by) / den;
			if (u < -0.01 || v < -0.01 || u + v > 1.01) continue;
			const z = at[a + 2]! * (1 - u - v) + at[b + 2]! * u + at[c + 2]! * v;
			const k = r * columns + col;
			if (z > depth[k]!) depth[k] = z;
		}
}

/** The line of a necklace: round the back of the neck and down the front to `low`. */
function loop(line: Neckline, low: number, off: number) {
	const { neck, axis, front, round } = line;
	const high = neck.y + 0.014;
	const side = round(Math.PI / 2, high) + off;
	const falls = 18;
	const half = (g: number) =>
		Array.from({ length: falls }, (_, i) => {
			const f = i / falls;
			const x = g * side * Math.cos((f * Math.PI) / 2) ** 0.85;
			const y = lerp(high, low, Math.sin((f * Math.PI) / 2) ** 1.25);
			const z = lerp(axis, front(x, y) + off, smooth(0, 0.12, f));
			return new Vector3(x, y, z);
		});
	const behind = [120, 148, 180, 212, 240].map((degrees) => {
		const angle = (degrees * Math.PI) / 180;
		const y = high + 0.022 * smooth(0, 1, -Math.cos(angle) * 1.6);
		const r = round(angle, y) + off;
		return new Vector3(Math.sin(angle) * r, y, axis + Math.cos(angle) * r);
	});
	const bottom = new Vector3(0, low, front(0, low) + off);
	return [bottom, ...half(1).reverse(), ...behind, ...half(-1)];
}

export function chain(line: Neckline, metal: string, stone: string) {
	const { art, at } = swatch([metal, stone]);
	const mesh = builder();
	const low = line.neck.y - 0.092;
	const path = loop(line, low, 0.0017);
	const how = { bind: line.bind, uv: () => at(0), line: 0.4 };
	mesh.tube(path, 0.0011, 4, { ...how, loop: true });
	const centre = path[0]!.clone().add(new Vector3(0, -0.0085, 0.0012));
	centre.z = Math.max(centre.z, line.front(0, centre.y) + 0.0033);
	const hold = line.bind(centre);
	mesh.ball(
		centre,
		[
			new Vector3(0.0078, 0, 0),
			new Vector3(0, 0.009, 0),
			new Vector3(0, 0, 0.0028),
		],
		8,
		10,
		{ ...how, uv: () => at(1), bind: () => hold },
	);
	return mesh.piece("necklace", art);
}

/** Pearls in front, and the cord they are strung on behind, where the hair mostly is. */
export function pearls(line: Neckline, colour: string) {
	const { art, at } = swatch([colour]);
	const mesh = builder();
	const r = 0.0052;
	const path = loop(line, line.neck.y - 0.055, r + 0.0004);
	const behind = (p: Vector3) => p.z < line.axis;
	let due = 0;
	for (let i = 0; i < path.length; i++) {
		const [a, b] = [path[i]!, path[(i + 1) % path.length]!];
		if (behind(a) || behind(b)) {
			mesh.tube([a, b], 0.0012, 3, { bind: line.bind, uv: () => at(0) });
			continue;
		}
		const long = a.distanceTo(b);
		for (; due < long; due += r * 2) {
			const p = a.clone().lerp(b, due / long);
			const hold = line.bind(p);
			mesh.ball(
				p,
				[new Vector3(r, 0, 0), new Vector3(0, r, 0), new Vector3(0, 0, r)],
				3,
				5,
				{ uv: () => at(0), bind: () => hold, line: 0.4 },
			);
		}
		due -= long;
	}
	return mesh.piece("necklace", art);
}

/** A flat strip of cloth down the front: its middle, half width and height at each step. */
function strip(
	mesh: ReturnType<typeof builder>,
	line: Neckline,
	steps: [x: number, y: number, wide: number][],
	[off, thick]: [number, number],
	uv: (i: number, side: number) => Point,
	/** No step further back than this, where it starts at something that stands off. */
	least: number[] = [],
) {
	// Each step as far forward as anything under it, then eased so that it runs smoothly.
	let depth = steps.map(([x, y, w]) =>
		Math.max(...[-1, -0.5, 0, 0.5, 1].map((f) => line.front(x + f * w, y))),
	);
	depth = depth.map((z, i) => Math.max(z, (least[i] ?? -9) - off));
	for (let pass = 0; pass < 3; pass++)
		depth = depth.map((z, i) =>
			Math.max(z, ((depth[i - 1] ?? z) + (depth[i + 1] ?? z)) / 2),
		);
	const across = [
		[-1, 0],
		[-0.5, 0.8],
		[0, 1.2],
		[0.5, 0.8],
		[1, 0],
		[1, -1],
		[0, -1],
		[-1, -1],
	];
	const rows = steps.map(([x, y, w], i) =>
		across.map(([f, rise]) => {
			const z = depth[i]! + off + (rise! < 0 ? rise! * thick : rise! * 0.001);
			return new Vector3(x + f! * w, y, z);
		}),
	);
	mesh.loft(rows, {
		closed: true,
		uv: (i, k) => uv(i, across[k]![0]!),
		bind: (p) => line.bind(p),
		line: 0.8,
	});
}

export function necktie(
	line: Neckline,
	colour: string,
	second: string,
	striped: boolean,
) {
	const mesh = builder();
	// The knot stands between the tips of the collar, up at its button.
	const top = line.neck.y + collar;
	const end = line.hips.y + 0.055;
	const knot: [number, number, number][] = [
		[0, top, 0.021],
		[0, top - 0.02, 0.0205],
		[0, top - 0.05, 0.0135],
	];
	strip(mesh, line, knot, [0.0105, 0.011], (i, side) => [
		0.5 + side * 0.3,
		0.04 + i * 0.03,
	]);
	const from = top - 0.048;
	const steps = Array.from({ length: 17 }, (_, i): [number, number, number] => {
		const f = i / 16;
		const y = lerp(from, end, f);
		const wide = i === 16 ? 0.001 : lerp(0.0135, 0.036, Math.min(1, f / 0.7));
		return [0, y, i === 15 ? 0.026 : wide];
	});
	strip(mesh, line, steps, [0.0042, 0.003], (i, side) => [
		0.5 + side * 0.45,
		0.1 + (i / 16) * 0.88,
	]);
	return mesh.piece(
		"tie",
		clothArt(colour, second, striped ? "stripes" : "plain"),
	);
}

export function bowTie(line: Neckline, colour: string) {
	const mesh = builder();
	const y = line.neck.y + collar - 0.012;
	const z = Math.max(line.front(0, y), line.front(0.03, y)) + 0.011;
	const how = {
		uv: (): Point => [0.5, 0.5],
		bind: (p: Vector3) => line.bind(p),
		line: 0.7,
	};
	for (const g of [1, -1]) {
		const rows = [
			[0.006, 0.009, 0.005],
			[0.025, 0.016, 0.0055],
			[0.053, 0.025, 0.006],
			[0.066, 0.0235, 0.004],
			[0.0685, 0.001, 0.0005],
		].map(([x, high, thick]) =>
			Array.from({ length: 10 }, (_, k) => {
				const a = (k / 10) * Math.PI * 2;
				return new Vector3(
					g * x!,
					y + Math.sin(a) * high!,
					z + Math.cos(a) * thick! - x! * x! * 1.6,
				);
			}),
		);
		mesh.loft(rows, { ...how, closed: true });
	}
	mesh.ball(
		new Vector3(0, y, z + 0.002),
		[
			new Vector3(0.008, 0, 0),
			new Vector3(0, 0.012, 0),
			new Vector3(0, 0, 0.007),
		],
		6,
		8,
		how,
	);
	return mesh.piece("bowTie", clothArt(colour, colour, "plain"));
}

export function scarf(line: Neckline, colour: string, second: string) {
	const mesh = builder();
	const { neck, axis } = line;
	const base = neck.y + collar + 0.026;
	const steps = 24;
	const rows = Array.from({ length: steps + 1 }, (_, i) => {
		const angle = ((i % steps) / steps) * Math.PI * 2;
		const ahead = (1 + Math.cos(angle)) / 2;
		const y = base - 0.026 * ahead * ahead;
		// Over a collar, where one stands there.
		const inner =
			Math.min(
				0.1,
				Math.max(line.round(angle, y - 0.012), line.round(angle, y + 0.012)),
			) - 0.004;
		const fat = 0.018 + 0.003 * Math.sin(angle * 3 + 1);
		return Array.from({ length: 10 }, (_, k) => {
			const a = (k / 10) * Math.PI * 2;
			const up = 0.03 * Math.sin(a) + 0.005 * Math.sin(angle * 2 + 1);
			// Never inside what lies under its lower edge.
			const r = inner + fat * (0.95 + Math.cos(a));
			return new Vector3(
				Math.sin(angle) * r,
				y + up,
				axis + Math.cos(angle) * r,
			);
		});
	});
	mesh.loft(rows, {
		closed: true,
		uv: (i, k) => [(k / 10) * 0.9, 0.1 + (0.5 * i) / steps],
		bind: (p) => line.bind(p),
		line: 0.9,
	});
	const knot = axis + Math.min(0.1, line.round(0, base - 0.026)) + 0.024;
	for (const [x, long, wide, off] of [
		[0.028, 0.27, 0.033, 0.012],
		[-0.012, 0.19, 0.031, 0.02],
	] as const) {
		const tail = Array.from(
			{ length: 10 },
			(_, i): [number, number, number] => {
				const f = i / 9;
				return [
					x * (0.6 + 0.6 * f),
					base - 0.028 - long * f,
					wide * (0.62 + 0.38 * Math.min(1, f * 2.2)),
				];
			},
		);
		strip(
			mesh,
			line,
			tail,
			[off, 0.006],
			(i, side) => [0.5 + side * 0.45, i / 9],
			[knot + off * 0.3, knot - 0.008 + off * 0.3],
		);
	}
	return mesh.piece("scarf", clothArt(colour, second, "bands"));
}
