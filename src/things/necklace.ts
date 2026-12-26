import { block, meshOf, solid, spun, type Solid } from "../algorithms/solid";
import { cross, sub, unit, type V } from "../algorithms/vector";
import { thing } from "./kit/thing";

const TAU = Math.PI * 2;

/** Teardrop/oval loop point in the XY plane (`t = 0` at top clasp, `t = 0.5` at bottom front). */
function loopAt(t: number, halfW: number, lowY: number, highY: number): V {
	const theta = t * TAU;
	const x = halfW * Math.sin(theta);
	const u = (1 + Math.cos(theta)) / 2;
	const y = lowY + (highY - lowY) * u ** 0.92;
	return [x, y, 0];
}

function addLoopTube(
	out: Solid,
	halfW: number,
	lowY: number,
	highY: number,
	radii: (t: number) => [number, number],
	segs = 44,
	sides = 8,
) {
	const forward: V = [0, 0, 1];
	const rings: number[][] = [];
	for (let i = 0; i < segs; i++) {
		const t = i / segs;
		const prev = loopAt((i + segs - 1) / segs, halfW, lowY, highY);
		const curr = loopAt(t, halfW, lowY, highY);
		const next = loopAt((i + 1) / segs, halfW, lowY, highY);
		const tangent = unit(sub(next, prev));
		const outDir = unit(cross(tangent, forward));
		const [rOut, rZ] = radii(t);
		const ring: number[] = [];
		for (let k = 0; k < sides; k++) {
			const ang = (k / sides) * TAU;
			const c = Math.cos(ang);
			const s = Math.sin(ang);
			out.position.push(
				curr[0] + outDir[0] * rOut * c + forward[0] * rZ * s,
				curr[1] + outDir[1] * rOut * c + forward[1] * rZ * s,
				curr[2] + outDir[2] * rOut * c + forward[2] * rZ * s,
			);
			out.normal.push(
				...unit([
					outDir[0] * (c / rOut) + forward[0] * (s / rZ),
					outDir[1] * (c / rOut) + forward[1] * (s / rZ),
					outDir[2] * (c / rOut) + forward[2] * (s / rZ),
				]),
			);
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
			[radius * 0.78, height * 0.16, 0.76, -0.65],
			[radius, height * 0.36, 1, 0],
			[radius * 0.7, height * 0.68, 0.88, 0.46],
			[radius * 0.25, height * 0.92, 0.72, 0.7],
			[0, height, 0, 1],
		],
		14,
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

function addDiamond(
	out: Solid,
	wide: number,
	tall: number,
	thick: number,
	cy: number,
) {
	const tmp = solid();
	const r = wide / 2;
	spun(
		tmp,
		[
			[0, -tall / 2, 0, -1],
			[r, 0, 1, 0],
			[0, tall / 2, 0, 1],
		],
		4,
	);
	const base = out.position.length / 3;
	for (let i = 0; i < tmp.position.length; i += 3) {
		out.position.push(
			tmp.position[i]!,
			cy + tmp.position[i + 1]!,
			(tmp.position[i + 2]! * thick) / (wide || 1),
		);
		out.normal.push(
			...unit([tmp.normal[i]!, tmp.normal[i + 1]!, tmp.normal[i + 2]!]),
		);
	}
	for (const idx of tmp.index) out.index.push(base + idx);
}

function shiftSolids(list: Solid[], dy: number) {
	if (Math.abs(dy) < 1e-9) return;
	for (const s of list)
		for (let i = 1; i < s.position.length; i += 3) s.position[i]! += dy;
}

export const necklace = thing({
	means:
		"A parametric necklace lying flat in XY: chain, pearl strand, choker, or collar with optional pendant",
	values: {
		kind: {
			means: "style of the necklace loop",
			usual: "chain",
			of: ["chain", "pearls", "choker", "collar"],
		},
		drop: {
			means: "overall drop height of the loop in metres",
			usual: 0.19,
			least: 0.12,
			most: 0.28,
		},
		thick: {
			means: "thickness of the chain, pearls, or band in metres",
			usual: 0.0045,
			least: 0.0028,
			most: 0.011,
		},
		pendant: {
			means: "optional pendant hanging at the front bottom",
			usual: "drop",
			of: ["none", "drop", "round", "diamond", "cross"],
		},
		pendantSize: {
			means: "size of the hanging pendant in metres",
			usual: 0.016,
			least: 0.012,
			most: 0.028,
		},
		metal: {
			means: "metal of the chain, clasp, and pendant frame",
			usual: "gold",
			of: ["gold", "silver", "rose-gold", "brass", "black-steel"],
		},
		gem: {
			means: "material of pearls or pendant stone",
			usual: "gem",
			of: ["pearl", "gem", "ruby", "sapphire", "emerald", "amber"],
		},
	},
	make({ kind, drop, thick, pendant, pendantSize, metal, gem }) {
		const frame = solid();
		const stones =
			kind === "pearls" || (pendant !== "none" && pendant !== "cross")
				? solid()
				: undefined;

		const hasPendant = pendant !== "none";
		const pGap = hasPendant ? pendantSize + 0.003 : 0;
		const lowY = pGap;
		const highY = Math.max(lowY + 0.08, drop);
		const halfW =
			kind === "choker"
				? 0.062
				: kind === "collar"
					? 0.072
					: Math.min(0.078, 0.056 + (highY - lowY) * 0.08);
		const rBase = Math.max(0.0014, thick * 0.5);

		if (kind === "pearls") {
			const beadR = Math.max(0.0024, thick * 0.62);
			const steps = 36;
			// Small metal clasp bead at the top.
			const top = loopAt(0, halfW, lowY, highY);
			addSphere(frame, beadR * 0.9, top[0], top[1], top[2], 10);
			for (let i = 1; i < steps; i++) {
				const p = loopAt(i / steps, halfW, lowY, highY);
				addSphere(stones!, beadR, p[0], p[1], p[2], 10);
			}
		} else if (kind === "choker") {
			addLoopTube(frame, halfW, lowY, highY, () => [
				rBase * 1.45,
				rBase * 0.72,
			]);
		} else if (kind === "collar") {
			addLoopTube(frame, halfW, lowY, highY, (t) => {
				const front = Math.sin(t * Math.PI) ** 1.6;
				return [rBase * (0.9 + 2.2 * front), rBase * (0.65 + 0.55 * front)];
			});
		} else {
			addLoopTube(frame, halfW, lowY, highY, () => [rBase, rBase * 0.85]);
		}

		// Optional hanging pendant below the front centre.
		if (hasPendant) {
			const attachY = lowY;
			const bailY = attachY - rBase * 0.7;
			addSphere(frame, Math.max(0.002, rBase * 0.9), 0, bailY, 0, 8);
			const bodyY = bailY - pendantSize * 0.56;
			if (pendant === "drop") {
				addDrop(
					stones!,
					pendantSize * 0.36,
					pendantSize,
					0,
					bailY - pendantSize - 0.0005,
					0,
				);
			} else if (pendant === "round") {
				addSphere(frame, pendantSize * 0.48, 0, bodyY, -0.0005, 12);
				addSphere(stones!, pendantSize * 0.42, 0, bodyY, 0.0014, 12);
			} else if (pendant === "diamond") {
				addDiamond(
					stones!,
					pendantSize * 0.78,
					pendantSize,
					Math.max(0.004, pendantSize * 0.42),
					bodyY,
				);
			} else if (pendant === "cross") {
				const bar = Math.max(0.0024, pendantSize * 0.16);
				block(
					frame,
					[-bar / 2, bailY - pendantSize, -bar * 0.45],
					[bar / 2, bailY, bar * 0.45],
					0.0005,
				);
				const crossY = bailY - pendantSize * 0.34;
				block(
					frame,
					[-pendantSize * 0.34, crossY - bar / 2, -bar * 0.45],
					[pendantSize * 0.34, crossY + bar / 2, bar * 0.45],
					0.0005,
				);
			}
		}

		const all = stones ? [frame, stones] : [frame];
		let minY = Infinity;
		for (const s of all)
			for (let i = 1; i < s.position.length; i += 3)
				minY = Math.min(minY, s.position[i]!);
		shiftSolids(all, -minY);

		// Grip points on the upper-middle left (+x) and right (-x) loop.
		const leftAt = loopAt(0.25, halfW, lowY, highY);
		const rightAt = loopAt(0.75, halfW, lowY, highY);
		const gripOut =
			kind === "collar"
				? rBase * 2.0
				: kind === "pearls"
					? Math.max(0.0024, thick * 0.62)
					: rBase * 1.1;

		return {
			parts: [
				{ name: "band", stuff: metal, shape: meshOf(frame) },
				...(stones
					? [{ name: "stones", stuff: gem, shape: meshOf(stones) }]
					: []),
			],
			grips: {
				one: {
					palm: [leftAt[0] + gripOut, leftAt[1] - minY, 0],
					into: [-1, 0, 0],
					along: [0, 0, 1],
					about: 0.016,
				},
				both: {
					left: {
						palm: [leftAt[0] + gripOut, leftAt[1] - minY, 0],
						into: [-1, 0, 0],
						along: [0, 0, 1],
						about: 0.016,
					},
					right: {
						palm: [rightAt[0] - gripOut, rightAt[1] - minY, 0],
						into: [1, 0, 0],
						along: [0, 0, 1],
						about: 0.016,
					},
				},
			},
		};
	},
});
