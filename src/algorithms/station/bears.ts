/** What holds a platform's roof up: columns of cast iron, posts of wood, bent rails, concrete, beams of steel, or tubes that branch. */
import {
	bar,
	board,
	type Built,
	type Frame,
	type Of,
	type P,
	type Rgb,
	toned,
	turned,
} from "../house/pieces";
import {
	bow,
	flanged,
	oblong,
	railed,
	ribbon,
	rounded,
	type Section,
	swept,
} from "../house/swept";
import type { V } from "../vector";
import { below, heightAt, type Shed } from "./shed";

type Bearer = (out: Built, f: Frame, shed: Shed) => void;
const X: V = [1, 0, 0];
const Y: V = [0, 1, 0];
const Z: V = [0, 0, 1];
/** Beams along the platform, each under the roof at one z. */
function along(
	out: Built,
	f: Frame,
	{ from, to, line }: Shed,
	zs: readonly number[],
	[wide, high]: P,
	of: Of,
	under = 0,
) {
	for (const z of zs) {
		const y = heightAt(line, z) - under;
		board(
			out,
			f,
			[from + 0.055, y - high, z - wide / 2],
			[to - 0.055, y - 0.004, z + wide / 2],
			of,
			{ but: "t" },
		);
	}
}
/** Rafters across it, from the front to the back, under each slope. */
function rafters(
	out: Built,
	f: Frame,
	{ from, to, line, roof }: Shed,
	apart: number,
	[wide, high]: P,
	of: Of,
) {
	const many = Math.max(1, Math.round((to - from - 0.2) / apart));
	const places: V[][] = [];
	// (Over a bow a beam is bent; two slopes have one each.)
	if (roof === "gable" || line.length === 2)
		for (let i = 1; i < line.length; i++)
			places.push([line[i - 1]!, line[i]!].map(([z, y]): V => [0, y, z]));
	else places.push(line.map(([z, y]): V => [0, y, z]));
	for (let k = 0; k <= many; k++) {
		const x = from + 0.1 + ((to - from - 0.2) * k) / many;
		for (const own of places)
			swept(
				out,
				f,
				own.map(([, y, z]): V => [x, y - high / 2 - 0.004, z]),
				oblong(wide, high),
				of,
				{ open: 0.75 },
			);
	}
}

/** A post on a stone, a beam across it that carries the eaves, and braces both ways. */
const timber: Bearer = (out, f, shed) => {
	const { xs, zs, line, front, back, eave, seed } = shed;
	const tint: Rgb = [0.4, 0.33, 0.265];
	const wood = (k: number): Of => ({
		stuff: "timber",
		tint: toned(tint, 0.92 + 0.05 * (k % 4)),
		seed: (seed * 7 + k * 31) % 256,
	});
	const thick = 0.15;
	const tie = eave - 0.17;
	const [mid, peak] = [(front + back) / 2, Math.max(...line.map(([, y]) => y))];
	for (const [k, x] of xs.entries()) {
		board(
			out,
			f,
			[x - 0.06, tie - 0.18, back + 0.3],
			[x + 0.06, tie, front - 0.3],
			wood(k),
		);
		if (
			peak - eave > 0.5 &&
			Math.min(...zs.map((z) => Math.abs(z - mid))) > 0.4
		)
			board(
				out,
				f,
				[x - 0.055, tie, mid - 0.055],
				[x + 0.055, peak - 0.18, mid + 0.055],
				wood(k + 1),
				{ but: "td" },
			);
		for (const [j, z] of zs.entries()) {
			board(
				out,
				f,
				[x - 0.17, 0, z - 0.17],
				[x + 0.17, 0.16, z + 0.17],
				{ stuff: "plaster", tint: [0.55, 0.54, 0.5], seed: 60 + k },
				{ but: "d", laid: true },
			);
			const top = zs.length === 1 ? heightAt(line, z) - 0.18 : tie - 0.18;
			board(
				out,
				f,
				[x - thick / 2, 0.16, z - thick / 2],
				[x + thick / 2, top, z + thick / 2],
				wood(k * 2 + j),
				{ but: "td" },
			);
			const arm = 0.82;
			for (const [dx, dz] of [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
			] as const) {
				const out_ =
					dz && (z + dz * arm > front - 0.2 || z + dz * arm < back + 0.2);
				if (out_) continue;
				const lift = dz ? tie - 0.16 : tie + 0.02;
				bar(
					out,
					f,
					[x + dx * 0.05, lift - arm, z + dz * 0.05],
					[x + dx * arm, lift, z + dz * arm],
					0.09,
					0.1,
					wood(k + j + 2),
				);
			}
		}
	}
	const beam = wood(3);
	along(out, f, shed, zs.length ? zs : [back + 0.1], [0.13, 0.16], beam, 0.05);
	along(
		out,
		f,
		shed,
		// (Where posts stand below the eaves theirs is the same one.)
		[front - 0.36, back + 0.36].filter((at) =>
			zs.every((z) => Math.abs(z - at) > 0.13),
		),
		[0.11, 0.13],
		wood(5),
		0.05,
	);
	if (peak - eave > 0.3)
		along(out, f, shed, [mid], [0.12, 0.17], wood(6), 0.05);
	rafters(out, f, shed, 0.455, [0.045, 0.055], wood(7));
};

/** Old rails: two stand together, and part to either side at the top. */
const rail: Bearer = (out, f, shed) => {
	const { xs, zs, line, front, back, paint, seed, roof } = shed;
	const iron = (k: number): Of => ({
		stuff: "iron",
		tint: toned(paint, 0.9 + 0.05 * (k % 3)),
		seed: (seed * 11 + k * 17) % 256,
	});
	const own = railed(0.13);
	const mid = (front + back) / 2;
	const [first, last] = [front - 0.35, back + 0.35];
	const purlin = 0.1;
	for (const [k, x] of xs.entries()) {
		for (const z of zs) {
			board(
				out,
				f,
				[x - 0.2, 0, z - 0.24],
				[x + 0.2, 0.22, z + 0.24],
				{ stuff: "concrete", tint: [0.55, 0.54, 0.51], seed: 70 + k },
				{ but: "d", laid: true },
			);
			for (const side of [1, -1] as const) {
				const edge = side > 0 ? first : last;
				// Of two rows each has an arm to its own eaves, and one that meets the other's.
				const inward =
					zs.length === 2 &&
					Math.sign(z - mid) !== side &&
					Math.abs(z - mid) > 0.2;
				const to = inward ? mid : edge;
				const reach = Math.abs(to - z) - 0.07;
				if (reach < 0.25) continue;
				const top = heightAt(line, to) - 0.16 - (inward ? 0.42 : 0);
				const spring = Math.max(1.5, top - 0.62 * reach - 0.45);
				const foot = z + side * 0.075;
				swept(
					out,
					f,
					[
						[x, 0.2, foot],
						[x, spring * 0.6, foot],
						...bow(
							[x, spring, foot + side * reach],
							[[0, 0, -side], Y],
							[reach, top - spring],
							0,
							Math.PI / 2,
							5,
						),
					],
					own,
					iron(k),
					{ right: [side, 0, 0], open: 0.9 },
				);
			}
			// Plates that hold the two together.
			for (const y of [0.5, 1.15, 1.8])
				board(
					out,
					f,
					[x - 0.058, y, z - 0.085],
					[x + 0.058, y + 0.12, z + 0.085],
					iron(1),
					{ but: "td" },
				);
			// The middle one goes on up to the roof.
			swept(
				out,
				f,
				[
					[x, 1.7, z],
					[x, heightAt(line, z) - purlin, z],
				],
				oblong(0.07, 0.07),
				iron(2),
				{ up: Z },
			);
			for (const side of [-1, 1])
				bar(
					out,
					f,
					[x + side * 0.04, 2.35, z],
					[x + side * 0.95, heightAt(line, z) - purlin - 0.05, z],
					0.06,
					0.06,
					iron(3),
					Z,
				);
		}
		// Straight rails lie under both slopes.
		for (let i = 1; i < line.length; i++) {
			const [p, q] = [line[i - 1]!, line[i]!];
			swept(
				out,
				f,
				[p, q].map(([z, y]): V => [
					x,
					y - purlin - 0.055,
					Math.min(first + 0.1, Math.max(last - 0.1, z)),
				]),
				railed(0.1),
				iron(k + 1),
			);
		}
	}
	const slopes =
		roof === "gable" ? [0, 0.34, 0.68, 0.94] : [0.05, 0.35, 0.65, 0.95];
	const rows = slopes.flatMap((t) =>
		t ? [mid + (first + 0.15 - mid) * t, mid - (mid - last + 0.15) * t] : [mid],
	);
	along(out, f, shed, rows, [0.07, 0.1], {
		stuff: "timber",
		tint: [0.44, 0.39, 0.32],
		seed: 19,
	});
	rafters(out, f, shed, 0.91, [0.05, 0.03], {
		stuff: "timber",
		tint: [0.46, 0.41, 0.34],
		seed: 21,
	});
};

/** A corner of cast iron between a column and what it bears: a bow, its two straights, and rings in it. */
function spandrel(
	out: Built,
	f: Frame,
	corner: V,
	way: V,
	[long, high]: P,
	of: Of,
) {
	const at = (u: number, v: number): V => [
		corner[0] + way[0] * u,
		corner[1] - v,
		corner[2] + way[2] * u,
	];
	const up: V = Y;
	const thin = oblong(0.045, 0.035);
	const side: V = [way[2], 0, -way[0]];
	swept(
		out,
		f,
		Array.from({ length: 6 }, (_, k) => {
			const a = (k / 5) * (Math.PI / 2);
			return at(long * (1 - Math.cos(a)), high * (1 - Math.sin(a)));
		}),
		thin,
		of,
		{ up: side },
	);
	const ring = (u: number, v: number, r: number) =>
		ribbon(
			out,
			f,
			bow(at(u, v), [way, up], r, 0, 2 * Math.PI, 8),
			0.03,
			side,
			of,
		);
	// (As large as go in between the bow and the corner, one beside the other.)
	const r = Math.min(long, high) * 0.155;
	ring(r + 0.05, r + 0.06, r);
	ring(r * 2.75 + 0.06, r * 0.62 + 0.05, r * 0.56);
	ring(r * 0.62 + 0.04, r * 2.75 + 0.07, r * 0.56);
}

/** Columns of cast iron with leaves round their heads; a girder of lattice along each row, and arms out to the eaves. */
const iron: Bearer = (out, f, shed) => {
	const { xs, zs, line, front, back, from, to, eave, paint, seed, roof } = shed;
	const of: Of = { stuff: "iron", tint: paint, seed: seed % 256 };
	const gilt: Of = { stuff: "iron", tint: toned(paint, 1.34), seed: 6 };
	const girder = eave - (roof === "saw" ? 0.1 : 0.06);
	const deep = 0.34;
	const low = girder - deep;
	const outline: P[] = [
		[0.2, 0],
		[0.2, 0.1],
		[0.15, 0.16],
		[0.15, 0.62],
		[0.18, 0.67],
		[0.18, 0.74],
		[0.1, 0.84],
		[0.092, 1.63],
		[0.086, 1.69],
		[0.076, low - 0.5],
		[0.08, low - 0.38],
		[0.15, low - 0.1],
		[0.17, low - 0.05],
		[0.17, low],
	];
	for (const z of zs) {
		for (const x of xs) {
			turned(out, f, [x, 0, z], outline, of, 10);
			for (const [r, y] of [
				[0.123, 1.63],
				[0.103, low - 0.47],
			] as const)
				turned(
					out,
					f,
					[x, y, z],
					[
						[r - 0.02, 0],
						[r, 0.03],
						[r - 0.02, 0.06],
					],
					gilt,
					10,
				);
			// Leaves that stand off its head.
			for (let k = 0; k < 8; k++) {
				const a = (k / 8) * 2 * Math.PI;
				const [c, s] = [Math.cos(a), Math.sin(a)];
				const leaf = (r: number, y: number): V => [
					x + c * r,
					low - y,
					z + s * r,
				];
				swept(
					out,
					f,
					[leaf(0.085, 0.36), leaf(0.125, 0.2), leaf(0.2, 0.14)],
					oblong(0.05, 0.012),
					gilt,
					{ up: [c, 0.3, s], taper: (t) => [1 - 0.6 * t, 1] },
				);
			}
			const span = shed.bay / 2;
			const size: P = [Math.min(1.25, span * 0.46), 0.95];
			for (const s of [-1, 1])
				spandrel(out, f, [x + s * 0.09, low, z], [s, 0, 0], size, of);
			for (const s of [-1, 1]) {
				const eaves = s > 0 ? front - 0.08 : back + 0.08;
				const mate = zs.find((it) => Math.sign(it - z) === s);
				const reach = Math.abs((mate ?? eaves) - z);
				const wide = Math.min(
					mate === undefined ? reach * 0.85 : reach * 0.42,
					1.35,
				);
				if (wide > 0.45)
					spandrel(out, f, [x, low, z + s * 0.09], [0, 0, s], [wide, 0.95], of);
				if (mate !== undefined && s < 0) continue;
				const end = mate === undefined ? eaves : mate;
				swept(
					out,
					f,
					[
						[x, girder - deep / 2, z],
						[x, mate === undefined ? eave - 0.16 : girder - deep / 2, end],
					],
					flanged(0.09, deep * 0.82, 0.03, 0.02),
					of,
					{ taper: (t) => [1, mate === undefined ? 1 - 0.55 * t : 1] },
				);
			}
		}
		// The girder: two bars with a lattice between them.
		for (const y of [low + 0.02, girder - 0.03])
			board(out, f, [from, y - 0.025, z - 0.05], [to, y + 0.025, z + 0.05], of);
		const some = Math.round((to - from) / 0.42);
		const w = (to - from) / some;
		for (let k = 0; k < some; k++)
			ribbon(
				out,
				f,
				[
					[from + k * w, k % 2 ? girder - 0.05 : low + 0.04, z],
					[from + (k + 1) * w, k % 2 ? low + 0.04 : girder - 0.05, z],
				],
				0.035,
				Z,
				of,
			);
	}
	if (roof === "saw") return;
	const wood: Of = { stuff: "paint", tint: toned(trim, 0.92), seed: 14 };
	along(out, f, shed, [front - 0.06, back + 0.06], [0.07, 0.14], wood, 0.02);
	rafters(out, f, shed, 1, [0.055, 0.12], wood);
	if (roof !== "gable") return;
	// Over each pair of columns a tie and a post up to the ridge.
	const mid = (front + back) / 2;
	const peak = heightAt(line, mid);
	along(out, f, shed, [mid], [0.08, 0.16], wood, 0.02);
	for (const x of xs) {
		swept(
			out,
			f,
			[
				[x, girder - 0.02, mid],
				[x, peak - 0.16, mid],
			],
			rounded(0.05, 6),
			of,
			{ up: Z, smooth: true },
		);
		for (const s of [-1, 1])
			swept(
				out,
				f,
				[
					[x, girder - 0.02, mid + s * 0.1],
					below(line, x, mid + s * (front - back) * 0.24, 0.13),
				],
				rounded(0.035, 6),
				of,
				{ up: X, smooth: true },
			);
	}
};
/** The cream that boards and rafters over dark iron were painted. */
const trim: Rgb = [0.68, 0.65, 0.57];

/** Its corners are cut off. */
const pier: Section = [
	[-0.5, -0.17],
	[0.5, -0.17],
	[0.54, -0.1],
	[0.54, 0.1],
	[0.5, 0.17],
	[-0.5, 0.17],
	[-0.54, 0.1],
	[-0.54, -0.1],
];
/** Columns that grow wider to the top and go over into arms, each thinner the further out it goes. */
const concrete: Bearer = (out, f, shed) => {
	const { xs, zs, line, front, back, paint, seed } = shed;
	const grey: Of = {
		stuff: "concrete",
		tint: [0.57, 0.56, 0.53],
		seed: seed % 200,
	};
	const light: Of = { stuff: "plaster", tint: toned(paint, 0.94), seed: 27 };
	for (const x of xs) {
		for (const z of zs) {
			const top = heightAt(line, z) - 0.2;
			const wide = zs.length === 1 ? 0.92 : 0.6;
			swept(
				out,
				f,
				[
					[x, 0, z],
					[x, top * 0.55, z],
					[x, top * 0.85, z],
					[x, top, z],
				],
				pier,
				grey,
				{
					up: X,
					taper: (t) => [
						(0.38 + (wide - 0.38) * t ** 1.8) / 1.08,
						1 + 0.12 * t,
					],
				},
			);
			for (const s of [-1, 1]) {
				const end = s > 0 ? front - 0.1 : back + 0.1;
				const mate = zs.find((it) => Math.sign(it - z) === s);
				if (mate !== undefined && s < 0) continue;
				const stop = mate ?? end;
				const steps = 6;
				const start = z + s * 0.1;
				swept(
					out,
					f,
					Array.from({ length: steps + 1 }, (_, k): V => {
						const t = k / steps;
						const own = start + (stop - start) * t;
						const deep =
							mate === undefined
								? 0.12 + 0.46 * (1 - t) ** 1.6
								: 0.34 + 0.24 * (2 * t - 1) ** 2;
						return [x, heightAt(line, own) - deep / 2 - 0.004, own];
					}),
					oblong(0.3, 1),
					grey,
					{
						ends: true,
						taper: (t) => [
							1,
							mate === undefined
								? 0.12 + 0.46 * (1 - t) ** 1.6
								: 0.34 + 0.24 * (2 * t - 1) ** 2,
						],
					},
				);
			}
		}
	}
	along(out, f, shed, [front - 0.16, back + 0.16], [0.18, 0.16], light);
};

/** Beams of steel with flanges: columns, arms that grow thinner, and light beams along the roof. */
const steel: Bearer = (out, f, shed) => {
	const { xs, zs, line, front, back, from, to, paint, seed, roof, walled } =
		shed;
	const of: Of = { stuff: "iron", tint: paint, seed: seed % 256 };
	const plate: Of = { stuff: "concrete", tint: [0.52, 0.515, 0.5], seed: 71 };
	const flat = roof === "flat";
	const slim = zs.length === 2;
	const size = slim ? 0.15 : 0.24;
	const purlin = flat && slim ? 0.05 : 0.1;
	const under = (z: number) => heightAt(line, z) - purlin;
	const feet = walled ? [back + 0.12] : zs;
	for (const x of xs)
		for (const z of feet) {
			if (!walled)
				board(
					out,
					f,
					[x - size * 0.9, 0, z - size * 0.9],
					[x + size * 0.9, 0.035, z + size * 0.9],
					plate,
					{ but: "d", laid: true },
				);
			const foot = walled ? under(z) - 0.5 : 0.03;
			swept(
				out,
				f,
				[
					[x, foot, z],
					[x, under(z) - 0.02, z],
				],
				slim ? oblong(size, size) : flanged(size, size, 0.02, 0.014),
				of,
				{ up: Z },
			);
			for (const s of [-1, 1]) {
				const end = s > 0 ? front - 0.05 : back + 0.05;
				const mate = zs.find((it) => Math.sign(it - z) === s);
				if (mate !== undefined && s < 0) continue;
				if (Math.abs(end - z) < 0.3) continue;
				const stop = mate ?? end;
				const [thick, thin] = [slim ? 0.2 : 0.3, slim ? 0.2 : 0.13];
				const steps = line.length > 3 ? 7 : 1;
				const depth = (t: number) =>
					mate === undefined ? thick + (thin - thick) * t : thick;
				swept(
					out,
					f,
					Array.from({ length: steps + 1 }, (_, k): V => {
						const own = z + ((stop - z) * k) / steps;
						return [x, under(own) - depth(k / steps) / 2, own];
					}),
					flanged(slim ? 0.12 : 0.18, thick, 0.018, 0.012),
					of,
					{ ends: true, taper: (t) => [1, depth(t) / thick] },
				);
			}
		}
	if (flat && slim) {
		along(out, f, shed, [front - 0.12, back + 0.12, ...zs], [0.09, 0.2], of);
		return;
	}
	const many = Math.max(2, Math.round((front - back) / 1.35));
	along(
		out,
		f,
		shed,
		Array.from(
			{ length: many + 1 },
			(_, k) => front - 0.12 - ((front - back - 0.24) * k) / many,
		),
		[0.06, purlin],
		{ ...of, tint: toned(paint, 0.94) },
	);
	if (roof !== "butterfly" || feet.length !== 1) return;
	// The rain runs to the middle, along a gutter and down by a column.
	const z = zs[0]!;
	const y = heightAt(line, z);
	board(out, f, [from, y - 0.02, z - 0.13], [to, y + 0.02, z + 0.13], of);
	for (const x of xs.filter((_, k) => k % 2 === 0))
		swept(
			out,
			f,
			[
				[x + 0.02, 0.02, z + 0.17],
				[x + 0.02, y - 0.32, z + 0.17],
			],
			rounded(0.075, 7),
			{ stuff: "paint", tint: [0.6, 0.6, 0.58], seed: 5 },
			{ up: X, smooth: true },
		);
};

/** One round column that parts into four thin arms, with a tube along the middle of the roof. */
const tube: Bearer = (out, f, shed) => {
	const { xs, zs, line, front, back, from, to, bay, paint, seed } = shed;
	const of: Of = { stuff: "iron", tint: paint, seed: seed % 256 };
	const fork = Math.min(2.45, shed.eave - 0.8);
	for (const z of zs) {
		const [near, far] =
			zs.length === 1
				? [front, back]
				: [
						z > (front + back) / 2 ? front : (front + back) / 2,
						z > (front + back) / 2 ? (front + back) / 2 : back,
					];
		for (const x of xs) {
			turned(
				out,
				f,
				[x, 0, z],
				[
					[0.19, 0],
					[0.19, 0.03],
					[0.115, 0.032],
					[0.1, fork - 0.05],
					[0.13, fork],
					[0.13, fork + 0.09],
					[0, fork + 0.13],
				],
				of,
				14,
			);
			for (const sx of [-1, 1])
				for (const [edge, part] of [
					[near, 0.66],
					[far, 0.66],
				] as const) {
					const to_ = z + (edge - z) * part;
					if (Math.abs(to_ - z) < 0.3) continue;
					const end = below(line, x + sx * bay * 0.25, to_, 0.09);
					swept(out, f, [[x, fork + 0.04, z], end], rounded(0.1, 8), of, {
						smooth: true,
						up: X,
						taper: (t) => [1 - 0.35 * t, 1 - 0.35 * t],
					});
				}
		}
		for (const [edge, part] of [
			[near, 0.66],
			[far, 0.66],
		] as const) {
			const own = z + (edge - z) * part;
			const y = heightAt(line, own) - 0.06;
			swept(
				out,
				f,
				[
					[from, y, own],
					[to, y, own],
				],
				rounded(0.1, 8),
				of,
				{ smooth: true },
			);
		}
	}
	rafters(out, f, shed, 1.25, [0.05, 0.07], of);
};

const bearers = {
	iron,
	timber,
	rail,
	concrete,
	steel,
	tube,
} as const satisfies Record<Shed["bears"], Bearer>;
export const borne = (out: Built, f: Frame, shed: Shed) =>
	bearers[shed.bears](out, f, shed);
