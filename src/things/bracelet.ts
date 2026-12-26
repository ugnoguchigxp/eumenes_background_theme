import {
	meshOf,
	solid,
	spun,
	swept,
	line,
	type Solid,
} from "../algorithms/solid";
import { cross, sub, unit, type V } from "../algorithms/vector";
import { thing } from "./kit/thing";

const TAU = Math.PI * 2;

function addTorus(
	out: Solid,
	majorR: number,
	rOut: number,
	rY: number,
	cy: number,
	segs = 36,
	sides = 10,
	twist = 0,
) {
	const rings: number[][] = [];
	for (let i = 0; i < segs; i++) {
		const theta = (i / segs) * TAU;
		const c = Math.cos(theta);
		const s = Math.sin(theta);
		const ring: number[] = [];
		for (let k = 0; k < sides; k++) {
			const phi = (k / sides) * TAU;
			const cp = Math.cos(phi);
			const sp = Math.sin(phi);
			const mod = twist ? 1 + twist * Math.sin(theta * 8 + phi * 2) : 1;
			const r = majorR + rOut * cp * mod;
			out.position.push(r * c, cy + rY * sp * mod, r * s);
			out.normal.push(...unit([cp * c, sp, cp * s]));
			ring.push(out.position.length / 3 - 1);
		}
		rings.push(ring);
	}
	for (let i = 0; i < segs; i++) {
		const a = rings[i]!;
		const b = rings[(i + 1) % segs]!;
		for (let k = 0; k < sides; k++) {
			const k2 = (k + 1) % sides;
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

function addSphere(
	out: Solid,
	radius: number,
	cx: number,
	cy: number,
	cz: number,
	sides = 10,
) {
	const tmp = solid();
	spun(
		tmp,
		[
			[0, -radius, 0, -1],
			[radius * 0.72, -radius * 0.7, 0.7, -0.7],
			[radius, 0, 1, 0],
			[radius * 0.72, radius * 0.7, 0.7, 0.7],
			[0, radius, 0, 1],
		],
		sides,
	);
	const base = out.position.length / 3;
	for (let i = 0; i < tmp.position.length; i += 3) {
		out.position.push(
			cx + tmp.position[i]!,
			cy + tmp.position[i + 1]!,
			cz + tmp.position[i + 2]!,
		);
		out.normal.push(tmp.normal[i]!, tmp.normal[i + 1]!, tmp.normal[i + 2]!);
	}
	for (const idx of tmp.index) out.index.push(base + idx);
}

function addDrop(
	out: Solid,
	radius: number,
	height: number,
	cx: number,
	cy: number,
	cz: number,
) {
	const tmp = solid();
	spun(
		tmp,
		[
			[0, 0, 0, -1],
			[radius * 0.75, height * 0.14, 0.75, -0.66],
			[radius, height * 0.36, 1, 0],
			[radius * 0.72, height * 0.68, 0.88, 0.45],
			[radius * 0.28, height * 0.92, 0.72, 0.7],
			[0, height, 0, 1],
		],
		12,
	);
	const base = out.position.length / 3;
	for (let i = 0; i < tmp.position.length; i += 3) {
		out.position.push(
			cx + tmp.position[i]!,
			cy + tmp.position[i + 1]!,
			cz + tmp.position[i + 2]!,
		);
		out.normal.push(tmp.normal[i]!, tmp.normal[i + 1]!, tmp.normal[i + 2]!);
	}
	for (const idx of tmp.index) out.index.push(base + idx);
}

function addChainLinks(out: Solid, majorR: number, linkR: number, cy: number) {
	const count = Math.max(14, Math.round((TAU * majorR) / (linkR * 3.1)));
	for (let i = 0; i < count; i++) {
		const theta = (i / count) * TAU;
		const c = Math.cos(theta);
		const s = Math.sin(theta);
		const tangent: V = [-s, 0, c];
		const outDir: V = [c, 0, s];
		const up: V = [0, 1, 0];
		const tilted = i % 2 === 0;
		const tmp = solid();
		addTorus(tmp, linkR * 1.15, linkR * 0.42, linkR * 0.42, 0, 12, 6);
		const base = out.position.length / 3;
		for (let v = 0; v < tmp.position.length; v += 3) {
			const lx = tmp.position[v]!;
			const ly = tmp.position[v + 1]!;
			const lz = tmp.position[v + 2]!;
			// Orient link along tangent with a right-handed basis (tangent × outDir = +up).
			const u = tilted ? -lz : ly;
			const w = tilted ? ly : lz;
			out.position.push(
				majorR * c + tangent[0] * lx + outDir[0] * u + up[0] * w,
				cy + tangent[1] * lx + outDir[1] * u + up[1] * w,
				majorR * s + tangent[2] * lx + outDir[2] * u + up[2] * w,
			);
			const nx = tmp.normal[v]!;
			const ny = tmp.normal[v + 1]!;
			const nz = tmp.normal[v + 2]!;
			const nu = tilted ? -nz : ny;
			const nw = tilted ? ny : nz;
			out.normal.push(
				tangent[0] * nx + outDir[0] * nu + up[0] * nw,
				tangent[1] * nx + outDir[1] * nu + up[1] * nw,
				tangent[2] * nx + outDir[2] * nu + up[2] * nw,
			);
		}
		for (const idx of tmp.index) out.index.push(base + idx);
	}
}

function shiftSolids(list: Solid[], dy: number) {
	if (Math.abs(dy) < 1e-9) return;
	for (const s of list)
		for (let i = 1; i < s.position.length; i += 3) s.position[i]! += dy;
}

export const bracelet = thing({
	means:
		"A bracelet worn round the wrist: bangle, open cuff, link chain, or beaded strand with optional charm",
	values: {
		kind: {
			means: "construction style of the bracelet",
			usual: "bangle",
			of: ["bangle", "cuff", "chain", "beads"],
		},
		wide: {
			means: "inner diameter of the bracelet in metres",
			usual: 0.062,
			least: 0.054,
			most: 0.072,
		},
		thick: {
			means: "thickness of the band or beads in metres",
			usual: 0.006,
			least: 0.0032,
			most: 0.014,
		},
		count: {
			means: "number of stacked rings",
			usual: "one",
			of: ["one", "two", "three"],
		},
		charm: {
			means: "optional dangling charm on the front edge",
			usual: "none",
			of: ["none", "drop", "bead"],
		},
		stuff: {
			means: "main material of the bracelet",
			usual: "gold",
			of: [
				"gold",
				"silver",
				"rose-gold",
				"brass",
				"black-steel",
				"brown-leather",
				"walnut",
			],
		},
		accent: {
			means: "material for beads or charm",
			usual: "pearl",
			of: ["pearl", "ruby", "sapphire", "emerald", "amber", "gem"],
		},
	},
	make({ kind, wide, thick, count, charm, stuff, accent }) {
		const main = solid();
		const ornament = kind === "beads" || charm !== "none" ? solid() : undefined;

		const innerR = wide / 2;
		const rOut = thick * 0.48;
		const rY = kind === "cuff" ? thick * 0.9 : thick * 0.5;
		const majorR = innerR + rOut;
		const rings = count === "one" ? 1 : count === "two" ? 2 : 3;
		const stepY = rY * 2 + 0.0012;

		for (let r = 0; r < rings; r++) {
			const cy = rY + r * stepY;
			if (kind === "bangle") {
				addTorus(main, majorR, rOut, rY, cy, 36, 10);
			} else if (kind === "cuff") {
				// Open C-ring leaving a ~65° gap at -z.
				const start = -Math.PI / 2 + 0.56;
				const end = (3 * Math.PI) / 2 - 0.56;
				const pts: V[] = Array.from({ length: 24 }, (_, i) => {
					const ang = start + ((end - start) * i) / 23;
					return [majorR * Math.cos(ang), cy, majorR * Math.sin(ang)];
				});
				swept(main, line(pts), [rY * 2, rOut * 2], {
					rows: 26,
					sides: 10,
					even: 0.5,
				});
			} else if (kind === "chain") {
				addChainLinks(main, majorR, Math.max(0.0026, thick * 0.52), cy);
			} else {
				const beadR = Math.max(0.0028, thick * 0.52);
				const beadCount = Math.max(
					12,
					Math.round((TAU * majorR) / (beadR * 1.98)),
				);
				for (let i = 0; i < beadCount; i++) {
					const ang = (i / beadCount) * TAU;
					// Clasp bead in main material, rest in accent.
					const target = i === 0 ? main : ornament!;
					addSphere(
						target,
						i === 0 ? beadR * 0.92 : beadR,
						majorR * Math.cos(ang),
						cy,
						majorR * Math.sin(ang),
						10,
					);
				}
			}
		}

		const totalH = (rings - 1) * stepY + rY * 2;
		if (charm !== "none") {
			const charmZ = majorR + rOut + 0.003;
			const charmY = totalH / 2;
			if (charm === "drop") {
				addDrop(ornament!, 0.0046, 0.011, 0, charmY - 0.0055, charmZ);
			} else {
				addSphere(ornament!, 0.0052, 0, charmY, charmZ, 12);
			}
		}

		const all = ornament ? [main, ornament] : [main];
		let minY = Infinity;
		for (const s of all)
			for (let i = 1; i < s.position.length; i += 3)
				minY = Math.min(minY, s.position[i]!);
		shiftSolids(all, -minY);

		const linkR = Math.max(0.0026, thick * 0.52);
		const gripR =
			kind === "chain"
				? majorR + linkR * 1.57
				: kind === "beads"
					? majorR + Math.max(0.0028, thick * 0.52)
					: majorR + rOut;

		return {
			parts: [
				{ name: "band", stuff, shape: meshOf(main) },
				...(ornament
					? [{ name: "accent", stuff: accent, shape: meshOf(ornament) }]
					: []),
			],
			grips: {
				one: {
					palm: [gripR, rY - minY, 0],
					into: [-1, 0, 0],
					along: [0, 0, 1],
					about: 0.02,
				},
			},
		};
	},
});
