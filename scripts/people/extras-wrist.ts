/** Watches, bangles and the ends of gloves, round the cross-section of this forearm just above the hand. */
import { Vector3 } from "three";
import { CASE, DIAL, STRAP, swatch, watchArt } from "./extras-art";
import {
	type Bind,
	bounds,
	builder,
	cut,
	hull,
	mixed,
	type Point,
	reach,
} from "./extras-mesh";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Piece } from "./piece";
import type { Rig } from "./rig";

export function wrists(model: Model, rig: Rig) {
	const arms = ([1, -1] as const).map((g) => {
		const side = g > 0 ? "left" : "right";
		const bone = (name: string) => rig.names.indexOf(`${side}_${name}`);
		const [elbow, hand] = [bone("elbow"), bone("hand")];
		const spot = (j: number) => new Vector3().fromArray(model.bones.at, j * 3);
		const [a, b] = [spot(elbow), spot(hand)];
		const way = a.clone().sub(b).normalize();
		const near = (v: number) => {
			const p = new Vector3().fromArray(model.at, v * 3).sub(b);
			const t = p.dot(way);
			return (
				t > -0.04 && t < 0.11 && p.addScaledVector(way, -t).length() < 0.07
			);
		};
		const faces: number[] = [];
		const { skin } = model.parts;
		for (let i = 0; i < skin.length; i += 3)
			if (near(skin[i]!) && near(skin[i + 1]!) && near(skin[i + 2]!))
				faces.push(skin[i]!, skin[i + 1]!, skin[i + 2]!);
		return {
			g,
			faces,
			corners: [...new Set(faces)],
			elbow,
			hand,
			knuckles: bone("hand_middle_1"),
			index: bone("hand_index_1"),
			pinky: bone("hand_pinky_1"),
			local: new Float32Array(model.corners * 3),
		};
	});

	return (made: Made, worn: Piece[], g: 1 | -1) => {
		const arm = arms[g > 0 ? 0 : 1]!;
		const spot = (j: number) => new Vector3().fromArray(made.joints, j * 3);
		const origin = spot(arm.hand);
		const way = spot(arm.elbow).sub(origin).normalize();
		// The back of the hand, as ./pose.ts finds the palm.
		const back = new Vector3()
			.crossVectors(
				spot(arm.index).sub(spot(arm.pinky)),
				spot(arm.knuckles).sub(origin),
			)
			.multiplyScalar(g);
		back.addScaledVector(way, -back.dot(way)).normalize();
		const side = new Vector3().crossVectors(way, back);
		const rel = new Vector3();
		for (const v of arm.corners) {
			rel.fromArray(made.at, v * 3).sub(origin);
			arm.local[v * 3] = rel.dot(way);
			arm.local[v * 3 + 1] = rel.dot(back);
			arm.local[v * 3 + 2] = rel.dot(side);
		}
		const section = (t: number) => {
			const outline = hull(cut(arm.local, arm.faces, 0, t));
			const b = bounds(outline);
			const middle: Point = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
			/** A place so far round from the back of the wrist, and so far off the skin. */
			return (angle: number, off: number, along = t) => {
				const way_: Point = [Math.cos(angle), Math.sin(angle)];
				const far = reach(outline, middle, way_) + off;
				return origin
					.clone()
					.addScaledVector(way, along)
					.addScaledVector(back, middle[0] + way_[0] * far)
					.addScaledVector(side, middle[1] + way_[1] * far);
			};
		};
		/** As the nearest skin is held. */
		const bind = (p: Vector3): Bind => {
			let [best, at] = [9, 0];
			for (const v of arm.corners) {
				const far =
					(made.at[v * 3]! - p.x) ** 2 +
					(made.at[v * 3 + 1]! - p.y) ** 2 +
					(made.at[v * 3 + 2]! - p.z) ** 2;
				if (far < best) [best, at] = [far, v];
			}
			return [0, 1, 2, 3].map((k) => [
				made.of[at * 4 + k]!,
				made.hold[at * 4 + k]! / 255,
			]);
		};
		/** Whether a sleeve goes round the arm there. */
		const covered = (t: number) =>
			worn.some((piece) => {
				for (let v = 0; v < piece.at.length / 3; v++) {
					rel.fromArray(piece.at, v * 3).sub(origin);
					const s = rel.dot(way);
					if (
						Math.abs(s - t) < 0.012 &&
						rel.addScaledVector(way, -s).lengthSq() < 0.05 ** 2
					)
						return true;
				}
				return false;
			});
		const place = [0.021, 0.008].find((t) => !covered(t));
		return { section, bind, back, side, way, place, covered };
	};
}
type Wrist = ReturnType<ReturnType<typeof wrists>>;

const AROUND = 16;
const turn = (k: number, n = AROUND) => (k / n) * Math.PI * 2;
const BANGLE = 16;

/** A watch with a strap; a smart one is a dark rounded box. */
export function watch(
	wrist: Wrist,
	smart: boolean,
	[dial, metal, strap]: [string, string, string],
) {
	const { place, bind, back, side, way } = wrist;
	if (place === undefined) return;
	const at = wrist.section(place);
	const mesh = builder();
	const wide = smart ? 0.011 : 0.0085;
	const rows = Array.from({ length: AROUND + 1 }, (_, k) =>
		[
			[-wide, 0.0004],
			[-wide + 0.001, 0.0028],
			[wide - 0.001, 0.0028],
			[wide, 0.0004],
		].map(([along, off]) => at(turn(k), off!, place + along!)),
	);
	mesh.loft(rows, { uv: () => STRAP, bind, line: 0.7 });
	const centre = at(0, 0.0022);
	const whole = bind(centre);
	const square = smart ? 4.5 : 2;
	const [a, b] = smart ? [0.0175, 0.0195] : [0.0182, 0.0182];
	const ring = (size: number, rise: number) =>
		Array.from({ length: 16 }, (_, k) => {
			const [c, s] = [Math.cos(turn(k, 16)), Math.sin(turn(k, 16))];
			return centre
				.clone()
				.addScaledVector(
					way,
					a * size * Math.sign(c) * Math.abs(c) ** (2 / square),
				)
				.addScaledVector(
					side,
					b * size * Math.sign(s) * Math.abs(s) ** (2 / square),
				)
				.addScaledVector(back, rise);
		});
	mesh.loft(
		[ring(0.92, 0), ring(1, 0.0025), ring(1, 0.0068), ring(0.86, 0.0086)],
		{
			closed: true,
			uv: () => CASE,
			bind: () => whole,
			line: 0.7,
		},
	);
	const face = [ring(0.86, 0.0086), ring(0.45, 0.009), ring(0.01, 0.009)];
	const rel = new Vector3();
	mesh.loft(face, {
		closed: true,
		toward: back,
		line: 0,
		uv: (i, k) => {
			rel.copy(face[i]![k]!).sub(centre);
			return [
				DIAL.u + (rel.dot(side) / b) * DIAL.ru,
				DIAL.v + (rel.dot(way) / a) * DIAL.rv,
			];
		},
		bind: () => whole,
	});
	return mesh.piece("watch", watchArt(dial, metal, strap));
}

/** Thin rings that lie a little aslant, one above another. */
export function bangles(wrists_: Wrist[], count: number, colours: string[]) {
	const { art, at: patch } = swatch(colours);
	const mesh = builder();
	for (const wrist of wrists_) {
		const { place, bind } = wrist;
		if (place === undefined) continue;
		for (let n = 0; n < count; n++) {
			const t = place - 0.008 + n * 0.0085;
			const at = wrist.section(t);
			const rod = 0.0017;
			mesh.tube(
				Array.from({ length: BANGLE }, (_, k) => {
					const a = turn(k, BANGLE);
					return at(a, rod + 0.0005, t + 0.0035 * Math.sin(a + n * 2.1));
				}),
				rod,
				4,
				{
					loop: true,
					line: 0.55,
					bind,
					uv: () => patch(n % colours.length),
				},
			);
		}
	}
	if (!mesh.empty()) return mesh.piece("bangles", art);
}

/** Where each kind of glove ends, in millimetres from the shoulder down the model's own arm: the hand itself is painted. */
export const gloveEnds: Record<string, number> = {
	gloves: 470,
	workGloves: 436,
	longGloves: 214,
};
/** What stands off the arm there: a narrow edge, or the wide end that a sleeve goes into. */
export function cuff(wrists_: Wrist[], kind: string, colour: string) {
	const mesh = builder();
	const { art, at: patch } = swatch([colour, mixed(colour, "#1c1210", 0.26)]);
	const wide = kind === "workGloves";
	const rows: [along: number, off: number][] = wide
		? [
				[-0.002, 0.0012],
				[0.004, 0.0042],
				[0.034, 0.0064],
				[0.062, 0.0092],
				[0.066, 0.0084],
				[0.058, 0.0004],
			]
		: [
				[0.012, 0.0008],
				[0.018, 0.0028],
				[0.03, 0.0032],
				[0.033, 0.0026],
				[0.031, 0.0002],
			];
	for (const wrist of wrists_) {
		// Long ones have no end there, and under a sleeve none is seen.
		if (kind === "longGloves" || wrist.covered(wide ? 0.05 : 0.026)) continue;
		mesh.loft(
			rows.map(([along, off]) => {
				const at = wrist.section(along);
				return Array.from({ length: AROUND + 1 }, (_, k) => at(turn(k), off));
			}),
			{
				uv: (i) => patch(i >= rows.length - 3 ? 1 : 0),
				bind: wrist.bind,
				line: 0.8,
			},
		);
	}
	if (!mesh.empty()) return mesh.piece("gloves", art);
}
