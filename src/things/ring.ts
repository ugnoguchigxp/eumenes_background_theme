import {
	block,
	meshOf,
	post,
	solid,
	spun,
	type Solid,
} from "../algorithms/solid";
import { cross, sub, unit, type V } from "../algorithms/vector";
import { thing } from "./kit/thing";

const TAU = Math.PI * 2;

/** Builds a closed band round the +y axis with inner radius `innerR`, width `wide`, and radial thickness `thick`. */
function addRingBand(
	out: Solid,
	innerR: number,
	thick: number,
	wide: number,
	profile: "domed" | "flat" | "twisted",
	signet: boolean,
) {
	const segs = 36;
	const prof = 12;
	const cy = wide / 2;
	const rings: number[][] = [];
	for (let i = 0; i < segs; i++) {
		const theta = (i / segs) * TAU;
		const c = Math.cos(theta);
		const s = Math.sin(theta);
		// Broaden at +z (theta ≈ π/2) for signet rings.
		const front = signet ? Math.max(0, s) ** 4 : 0;
		const localWide = wide * (1 + 0.9 * front);
		const localThick = thick * (1 + 0.55 * front);
		const twistPhase = profile === "twisted" ? theta * 6 : 0;
		const ring: number[] = [];
		for (let k = 0; k < prof; k++) {
			const phi = (k / prof) * TAU;
			const cp = Math.cos(phi);
			const sp = Math.sin(phi);
			let rOff = (cp * 0.5 + 0.5) * localThick;
			let yOff = sp * (localWide / 2);
			let nR = cp;
			let nY = sp;
			if (profile === "flat") {
				const p = 5;
				const fx = Math.sign(cp) * Math.abs(cp) ** (2 / p);
				const fy = Math.sign(sp) * Math.abs(sp) ** (2 / p);
				rOff = (fx * 0.5 + 0.5) * localThick;
				yOff = fy * (localWide / 2);
			} else if (profile === "twisted") {
				const wave = Math.sin(twistPhase + phi * 2);
				rOff =
					(cp * 0.5 + 0.5) * localThick * (1 + 0.14 * wave) +
					0.0002 * Math.max(0, wave);
				yOff = sp * (localWide / 2) * (1 + 0.06 * Math.cos(twistPhase + phi));
			}
			const r = innerR + rOff;
			const pos: V = [r * c, cy + yOff, r * s];
			const nrm = unit([nR * c, nY * 0.7, nR * s]);
			out.position.push(...pos);
			out.normal.push(...nrm);
			ring.push(out.position.length / 3 - 1);
		}
		rings.push(ring);
	}
	for (let i = 0; i < segs; i++) {
		const a = rings[i]!;
		const b = rings[(i + 1) % segs]!;
		for (let k = 0; k < prof; k++) {
			const k2 = (k + 1) % prof;
			const p0 = a[k]!;
			const p1 = a[k2]!;
			const p2 = b[k2]!;
			const p3 = b[k]!;
			const v0: V = [
				out.position[p0 * 3]!,
				out.position[p0 * 3 + 1]!,
				out.position[p0 * 3 + 2]!,
			];
			const v1: V = [
				out.position[p1 * 3]!,
				out.position[p1 * 3 + 1]!,
				out.position[p1 * 3 + 2]!,
			];
			const v2: V = [
				out.position[p2 * 3]!,
				out.position[p2 * 3 + 1]!,
				out.position[p2 * 3 + 2]!,
			];
			const faceN = cross(sub(v1, v0), sub(v2, v0));
			const avgN: V = [
				out.normal[p0 * 3]! + out.normal[p1 * 3]! + out.normal[p2 * 3]!,
				out.normal[p0 * 3 + 1]! +
					out.normal[p1 * 3 + 1]! +
					out.normal[p2 * 3 + 1]!,
				out.normal[p0 * 3 + 2]! +
					out.normal[p1 * 3 + 2]! +
					out.normal[p2 * 3 + 2]!,
			];
			if (faceN[0] * avgN[0] + faceN[1] * avgN[1] + faceN[2] * avgN[2] >= 0) {
				out.index.push(p0, p1, p2, p0, p2, p3);
			} else {
				out.index.push(p0, p2, p1, p0, p3, p2);
			}
		}
	}
}

/** Add a faceted/domed stone centred at `[0, cy, zBase]`, facing +z. */
function addStone(
	out: Solid,
	shape: "round" | "square" | "oval",
	radius: number,
	cy: number,
	zBase: number,
) {
	const tmp = solid();
	const sides = shape === "square" ? 4 : 16;
	const h = radius * 1.1;
	spun(
		tmp,
		[
			[0, 0, 0, -1],
			[radius * 0.55, h * 0.1, 0.85, -0.5],
			[radius, h * 0.52, 1, 0],
			[radius * 0.72, h * 0.92, 0.6, 0.8],
			[0, h, 0, 1],
		],
		sides,
	);
	// Rotate spun (+y axis) onto +z axis and scale X for oval.
	const sx = shape === "oval" ? 1.25 : 1;
	const sy = shape === "oval" ? 0.88 : 1;
	const turn = shape === "square" ? Math.PI / 4 : 0;
	const ct = Math.cos(turn);
	const st = Math.sin(turn);
	for (let i = 0; i < tmp.position.length; i += 3) {
		const px = tmp.position[i]!;
		const py = tmp.position[i + 1]!;
		const pz = tmp.position[i + 2]!;
		const rx = (px * ct - pz * st) * sx;
		const rz = (px * st + pz * ct) * sy;
		out.position.push(rx, cy + rz, zBase + py);
		const nx = tmp.normal[i]!;
		const ny = tmp.normal[i + 1]!;
		const nz = tmp.normal[i + 2]!;
		const rnx = nx * ct - nz * st;
		const rnz = nx * st + nz * ct;
		out.normal.push(...unit([rnx / sx, rnz / sy, ny]));
	}
	for (let i = 0; i < tmp.index.length; i += 3)
		out.index.push(tmp.index[i]!, tmp.index[i + 2]!, tmp.index[i + 1]!);
}

function shiftSolids(list: Solid[], dy: number) {
	if (Math.abs(dy) < 1e-9) return;
	for (const s of list)
		for (let i = 1; i < s.position.length; i += 3) s.position[i]! += dy;
}

export const ring = thing({
	means:
		"A finger ring with adjustable size, band width, profile, and optional stone or signet setting",
	values: {
		size: {
			means: "inner diameter of the ring in metres",
			usual: 0.018,
			least: 0.015,
			most: 0.022,
		},
		wide: {
			means: "width of the band in metres",
			usual: 0.004,
			least: 0.0026,
			most: 0.007,
		},
		profile: {
			means: "cross-section style of the band",
			usual: "domed",
			of: ["domed", "flat", "twisted"],
		},
		stone: {
			means: "stone or signet top mounted on the band",
			usual: "round",
			of: ["none", "round", "square", "oval", "signet"],
		},
		stoneSize: {
			means: "diameter of the mounted stone in metres",
			usual: 0.0055,
			least: 0.0035,
			most: 0.009,
		},
		metal: {
			means: "metal of the band and setting",
			usual: "gold",
			of: ["gold", "silver", "rose-gold", "brass", "black-steel"],
		},
		gem: {
			means: "material of the mounted stone",
			usual: "gem",
			of: ["gem", "ruby", "sapphire", "emerald", "pearl", "amber"],
		},
	},
	make({ size, wide, profile, stone, stoneSize, metal, gem }) {
		const band = solid();
		const jewel = stone === "none" || stone === "signet" ? undefined : solid();

		const innerR = size / 2;
		const thick = Math.max(0.0018, wide * 0.45);
		const outerR = innerR + thick;
		const cy = wide / 2;

		addRingBand(band, innerR, thick, wide, profile, stone === "signet");

		if (stone === "signet") {
			const plateW = Math.max(wide * 1.15, stoneSize * 0.9);
			const plateH = Math.max(wide * 0.95, stoneSize * 0.72);
			block(
				band,
				[-plateW / 2, cy - plateH / 2, outerR - 0.0005],
				[plateW / 2, cy + plateH / 2, outerR + thick * 1.15],
				0.0006,
			);
		} else if (jewel && stone !== "none") {
			const r = stoneSize / 2;
			const zMount = outerR - 0.0004;
			const zStone = zMount + 0.0012;
			// Bezel cup and four small prongs.
			const cup = solid();
			spun(
				cup,
				[
					[0, 0, 0, -1],
					[r * 0.72, 0, 0.85, -0.5],
					[r * 1.06, r * 0.45, 1, 0],
					[r * 0.9, r * 0.52, 0, 1],
					[0, r * 0.3, 0, 1],
				],
				12,
			);
			const base = band.position.length / 3;
			for (let i = 0; i < cup.position.length; i += 3) {
				band.position.push(
					cup.position[i]!,
					cy + cup.position[i + 2]!,
					zMount + cup.position[i + 1]!,
				);
				band.normal.push(
					cup.normal[i]!,
					cup.normal[i + 2]!,
					cup.normal[i + 1]!,
				);
			}
			for (let i = 0; i < cup.index.length; i += 3)
				band.index.push(
					base + cup.index[i]!,
					base + cup.index[i + 2]!,
					base + cup.index[i + 1]!,
				);

			for (const sx of [-1, 1]) {
				for (const sy of [-1, 1]) {
					const px = sx * r * (stone === "oval" ? 0.88 : 0.7);
					const py = cy + sy * r * (stone === "oval" ? 0.62 : 0.7);
					post(
						band,
						[px * 0.78, cy + (py - cy) * 0.78, zMount + 0.0003],
						[px, py, zStone + r * 0.88],
						[0.001, 0.00075],
						{ sides: 6, bevel: 0.0002 },
					);
				}
			}
			addStone(jewel, stone, r, cy, zStone);
		}

		const all = jewel ? [band, jewel] : [band];
		let minY = Infinity;
		for (const s of all)
			for (let i = 1; i < s.position.length; i += 3)
				minY = Math.min(minY, s.position[i]!);
		shiftSolids(all, -minY);

		return {
			parts: [
				{ name: "band", stuff: metal, shape: meshOf(band) },
				...(jewel ? [{ name: "stone", stuff: gem, shape: meshOf(jewel) }] : []),
			],
			grips: {
				one: {
					palm: [outerR, cy - minY, 0],
					into: [-1, 0, 0],
					along: [0, 0, 1],
					about: 0.015,
				},
			},
		};
	},
});
