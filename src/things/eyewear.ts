import {
	line,
	meshOf,
	post,
	solid,
	swept,
	type Solid,
} from "../algorithms/solid";
import {
	add,
	cross,
	length,
	scale,
	sub,
	unit,
	type V,
} from "../algorithms/vector";
import { thing } from "./kit/thing";

const TAU = Math.PI * 2;
const LENS_RING = 28;
const LENS_THICK = 0.0018;

/** Parametric closed lens outline for one eye; `g = 1` is left (+x), `-1` is right (-x). */
function lensOutline(
	shape: "round" | "boston" | "square" | "wayfarer" | "catEye" | "aviator",
	a: number,
	b: number,
	g: 1 | -1,
	count = LENS_RING,
): [number, number][] {
	const pts: [number, number][] = [];
	for (let i = 0; i < count; i++) {
		const theta = (i / count) * TAU;
		const c = Math.cos(theta);
		const s = Math.sin(theta);
		let x = a * c;
		let y = b * s;
		if (shape === "square") {
			const p = 3.6;
			x = a * Math.sign(c) * Math.abs(c) ** (2 / p);
			y = b * Math.sign(s) * Math.abs(s) ** (2 / p);
		} else if (shape === "boston") {
			const p = 2.4;
			x = a * Math.sign(c) * Math.abs(c) ** (2 / p);
			y = b * Math.sign(s) * Math.abs(s) ** (2 / p);
			if (s < 0) x *= 0.9 + 0.1 * (1 + s);
			else y *= 0.92;
		} else if (shape === "wayfarer") {
			const p = 3.2;
			x = a * Math.sign(c) * Math.abs(c) ** (2 / p);
			y = b * Math.sign(s) * Math.abs(s) ** (2 / p);
			if (s > 0) x *= 1 + 0.06 * s;
			else x *= 0.9 + 0.1 * (1 + s);
			if (s > 0 && c * g > 0) y += b * 0.08 * c * g * s;
		} else if (shape === "catEye") {
			const p = 2.5;
			x = a * Math.sign(c) * Math.abs(c) ** (2 / p);
			y = b * Math.sign(s) * Math.abs(s) ** (2 / p);
			const outer = Math.max(0, c * g);
			if (s > 0) y += b * 0.28 * outer ** 1.6 * s;
			else x *= 0.92 + 0.08 * (1 + s);
		} else if (shape === "aviator") {
			const p = 2.6;
			x = a * Math.sign(c) * Math.abs(c) ** (2 / p);
			y = b * Math.sign(s) * Math.abs(s) ** (2 / p);
			if (s < 0) {
				const drop = 0.22 * Math.max(0, c * g);
				y -= b * drop * -s;
				x *= 0.92 + 0.08 * (1 + s);
			}
		}
		pts.push([x, y]);
	}
	return pts;
}

/** Add a closed thin lens prism centred at `(cx, cy, cz)`. */
function addLens(
	out: Solid,
	contour: readonly [number, number][],
	cx: number,
	cy: number,
	cz: number,
	thick: number,
) {
	const n = contour.length;
	const half = thick / 2;
	const base = out.position.length / 3;
	const push = (p: V, norm: V) => {
		out.position.push(...p);
		out.normal.push(...norm);
		return out.position.length / 3 - 1;
	};
	const cFront = push([cx, cy, cz + half], [0, 0, 1]);
	const cBack = push([cx, cy, cz - half], [0, 0, -1]);
	const fRing: number[] = [];
	const bRing: number[] = [];
	for (const [x, y] of contour) {
		fRing.push(push([cx + x, cy + y, cz + half], [0, 0, 1]));
		bRing.push(push([cx + x, cy + y, cz - half], [0, 0, -1]));
	}
	for (let i = 0; i < n; i++) {
		const j = (i + 1) % n;
		out.index.push(cFront, fRing[i]!, fRing[j]!);
		out.index.push(cBack, bRing[j]!, bRing[i]!);
		// Side bevel wall with outward radial normal.
		const p0: V = [cx + contour[i]![0], cy + contour[i]![1], cz + half];
		const p1: V = [cx + contour[j]![0], cy + contour[j]![1], cz + half];
		const p2: V = [cx + contour[j]![0], cy + contour[j]![1], cz - half];
		const p3: V = [cx + contour[i]![0], cy + contour[i]![1], cz - half];
		const edge = sub(p1, p0);
		const nrm = unit(cross(edge, [0, 0, -1]));
		const a0 = push(p0, nrm);
		const a1 = push(p1, nrm);
		const a2 = push(p2, nrm);
		const a3 = push(p3, nrm);
		out.index.push(a0, a2, a1, a0, a3, a2);
	}
	void base;
}

/** Add a closed watertight swept tube along a closed loop of 3D points. */
function addClosedLoop(
	out: Solid,
	points: readonly V[],
	radii: (i: number, t: number) => [number, number],
	sides = 8,
) {
	const n = points.length;
	const rings: number[][] = [];
	const forward: V = [0, 0, 1];
	for (let i = 0; i < n; i++) {
		const prev = points[(i + n - 1) % n]!;
		const curr = points[i]!;
		const next = points[(i + 1) % n]!;
		const tangent = unit(sub(next, prev));
		const outDir = unit(cross(tangent, forward));
		const [rOut, rZ] = radii(i, i / n);
		const ring: number[] = [];
		for (let k = 0; k < sides; k++) {
			const ang = (k / sides) * TAU;
			const c = Math.cos(ang);
			const s = Math.sin(ang);
			const pos = add(add(curr, outDir, rOut * c), forward, rZ * s);
			const nrm = unit(add(scale(outDir, c / rOut), forward, s / rZ));
			out.position.push(...pos);
			out.normal.push(...nrm);
			ring.push(out.position.length / 3 - 1);
		}
		rings.push(ring);
	}
	for (let i = 0; i < n; i++) {
		const a = rings[i]!;
		const b = rings[(i + 1) % n]!;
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

function shiftSolids(list: Solid[], dy: number) {
	if (Math.abs(dy) < 1e-9) return;
	for (const s of list)
		for (let i = 1; i < s.position.length; i += 3) s.position[i]! += dy;
}

const lensStuff = {
	clear: "lens",
	smoke: "smoke-lens",
	green: "green-lens",
	amber: "amber-lens",
} as const;

export const eyewear = thing({
	means:
		"A pair of glasses or sunglasses with shaped lenses, rim style, bridge, and hinged temple arms",
	values: {
		shape: {
			means: "shape of the lenses",
			usual: "boston",
			of: ["round", "boston", "square", "wayfarer", "catEye", "aviator"],
		},
		rim: {
			means: "how much frame surrounds each lens",
			usual: "full",
			of: ["full", "half", "rimless"],
		},
		wide: {
			means: "overall front width in metres",
			usual: 0.138,
			least: 0.125,
			most: 0.155,
		},
		tall: {
			means: "lens height relative to half-width",
			usual: 0.85,
			least: 0.65,
			most: 1.05,
		},
		thick: {
			means: "thickness of the frame rim in metres",
			usual: 0.0034,
			least: 0.0022,
			most: 0.0055,
		},
		bridge: {
			means: "single bridge or double brow bar",
			usual: "single",
			of: ["single", "double"],
		},
		lens: {
			means: "lens tint from clear reading glass to dark sunglasses",
			usual: "clear",
			of: ["clear", "smoke", "green", "amber"],
		},
		frame: {
			means: "material of the frame and temple arms",
			usual: "tortoise",
			of: ["tortoise", "black-steel", "gold", "silver", "brass", "lacquer-red"],
		},
	},
	make({ shape, rim, wide, tall, thick, bridge, lens, frame: stuff }) {
		const frame = solid();
		const glass = solid();
		const leftTemple = solid();
		const rightTemple = solid();

		const halfW = wide / 2;
		const bridgeGap = Math.max(0.015, wide * 0.13);
		const lensA = Math.min(
			(halfW - bridgeGap / 2 - thick - 0.005) * 0.5,
			wide * 0.21,
		);
		const spread = bridgeGap / 2 + lensA;
		const lensB = lensA * tall;
		const frontZ = 0.068;
		const lensY = lensB + thick + 0.004;

		const hingePoints: [V, V] = [
			[halfW - thick * 0.5, lensY + lensB * 0.2, frontZ - 0.003],
			[-(halfW - thick * 0.5), lensY + lensB * 0.2, frontZ - 0.003],
		];

		for (const [idx, g] of ([1, -1] as const).entries()) {
			const cx = g * spread;
			const contour = lensOutline(shape, lensA, lensB, g);
			const inset = contour.map(([x, y]): [number, number] => [
				x * 0.99,
				y * 0.99,
			]);
			addLens(glass, inset, cx, lensY, frontZ, LENS_THICK);

			const loopPts: V[] = contour.map(([x, y]) => [cx + x, lensY + y, frontZ]);
			if (rim === "full") {
				const rOut = thick * 0.5;
				const rZ = Math.max(0.0014, thick * 0.52);
				addClosedLoop(frame, loopPts, () => [rOut, rZ], 8);
			} else if (rim === "half") {
				addClosedLoop(
					frame,
					loopPts,
					(i) => {
						const ang = (i / contour.length) * TAU;
						const top = Math.sin(ang) > -0.15;
						return top
							? [thick * 0.52, Math.max(0.0014, thick * 0.55)]
							: [0.00075, 0.0008];
					},
					8,
				);
			} else {
				// Rimless: thin mounts at hinge and bridge ends.
				const innerMount: V = [cx - g * lensA, lensY + lensB * 0.12, frontZ];
				post(
					frame,
					add(innerMount, [0, 0, -0.0022], 1),
					add(innerMount, [0, 0, 0.0022], 1),
					[thick * 0.9, thick * 0.9],
					{ sides: 8, bevel: 0.0004 },
				);
			}
			// Endpiece connecting outer lens rim to temple hinge.
			const outerEdge: V = [cx + g * lensA, lensY + lensB * 0.2, frontZ];
			const hinge = hingePoints[idx]!;
			post(
				frame,
				outerEdge,
				hinge,
				[Math.max(0.0026, thick * 0.95), Math.max(0.0024, thick * 0.85)],
				{ sides: 8, bevel: 0.0004 },
			);
			// Small nose pad post inside lower bridge.
			const padRoot: V = [cx - g * lensA * 0.85, lensY - lensB * 0.1, frontZ];
			const padTip: V = [
				cx - g * (lensA * 0.68),
				lensY - lensB * 0.2,
				frontZ - 0.009,
			];
			post(frame, padRoot, padTip, [0.0016, 0.0032], {
				sides: 8,
				bevel: 0.0004,
			});
		}

		// Curved nose bridge joining the two inner rims.
		const innerX = spread - lensA;
		const bridgePts: V[] = [-1, -0.5, 0, 0.5, 1].map((f) => {
			const arch = 1 - f * f;
			return [
				f * (innerX + 0.001),
				lensY + lensB * 0.16 + 0.006 * arch,
				frontZ + 0.0025 * arch,
			];
		});
		swept(
			frame,
			line(bridgePts),
			[Math.max(0.0022, thick * 0.72), Math.max(0.002, thick * 0.62)],
			{ rows: 10, sides: 8, even: 0.5 },
		);

		// Optional double bridge / brow bar.
		if (bridge === "double") {
			const browY = lensY + lensB * 0.86;
			const browPts: V[] = [-1, -0.5, 0, 0.5, 1].map((f) => [
				f * (spread + lensA * 0.35),
				browY + 0.002 * (1 - f * f),
				frontZ + 0.001 * (1 - f * f),
			]);
			swept(
				frame,
				line(browPts),
				[Math.max(0.0018, thick * 0.55), Math.max(0.0018, thick * 0.5)],
				{ rows: 10, sides: 8, even: 0.5 },
			);
		}

		// Left and right hinged temple arms extending back and curving down over the ears.
		const templeSpecs = [
			[leftTemple, hingePoints[0], 1] as const,
			[rightTemple, hingePoints[1], -1] as const,
		];
		for (const [armSolid, hinge, g] of templeSpecs) {
			const armW = Math.max(0.0024, thick * 0.72);
			const armH = Math.max(0.0032, thick * 0.95);
			const armWay = line([
				hinge,
				[hinge[0] + g * 0.002, hinge[1], frontZ - 0.036],
				[hinge[0] + g * 0.0025, hinge[1] - 0.001, frontZ - 0.095],
				[hinge[0] + g * 0.001, hinge[1] - 0.007, frontZ - 0.118],
				[hinge[0] - g * 0.003, Math.max(0.004, lensY * 0.25), frontZ - 0.132],
			]);
			swept(
				armSolid,
				armWay,
				[(t) => armH * (1 - 0.25 * t), (t) => armW * (1 - 0.2 * t)],
				{ rows: 16, sides: 8, even: 0.5 },
			);
		}

		const allSolids = [frame, glass, leftTemple, rightTemple];
		let minY = Infinity;
		for (const s of allSolids)
			for (let i = 1; i < s.position.length; i += 3)
				minY = Math.min(minY, s.position[i]!);
		shiftSolids(allSolids, -minY);

		const leftHinge: V = [
			hingePoints[0][0],
			hingePoints[0][1] - minY,
			hingePoints[0][2],
		];
		const rightHinge: V = [
			hingePoints[1][0],
			hingePoints[1][1] - minY,
			hingePoints[1][2],
		];
		const gripZ = frontZ - 0.012;
		const leftGrip: V = [
			hingePoints[0][0] + 0.002,
			hingePoints[0][1] - minY,
			gripZ,
		];
		const rightGrip: V = [
			hingePoints[1][0] - 0.002,
			hingePoints[1][1] - minY,
			gripZ,
		];
		void length;

		return {
			parts: [
				{ name: "frame", stuff, shape: meshOf(frame) },
				{ name: "lens", stuff: lensStuff[lens], shape: meshOf(glass) },
				{
					name: "left-temple",
					stuff,
					shape: meshOf(leftTemple),
					on: "left-temple",
				},
				{
					name: "right-temple",
					stuff,
					shape: meshOf(rightTemple),
					on: "right-temple",
				},
			],
			joints: [
				{
					name: "left-temple",
					at: leftHinge,
					turns: { about: [0, 1, 0], most: 1.48 },
				},
				{
					name: "right-temple",
					at: rightHinge,
					turns: { about: [0, -1, 0], most: 1.48 },
				},
			],
			grips: {
				one: {
					palm: rightGrip,
					into: [1, 0, 0],
					along: [0, 0, 1],
					about: 0.014,
				},
				both: {
					left: {
						palm: leftGrip,
						into: [-1, 0, 0],
						along: [0, 0, -1],
						about: 0.014,
					},
					right: {
						palm: rightGrip,
						into: [1, 0, 0],
						along: [0, 0, -1],
						about: 0.014,
					},
				},
			},
		};
	},
});
