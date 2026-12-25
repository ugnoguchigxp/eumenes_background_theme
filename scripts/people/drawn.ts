/**
 * What makes a person look drawn where none of our shaders run: shade kept in the corners' colours, and a dark
 * shell, turned inside out, for the line.
 */
import type { Matrix4 } from "three";
import type { Held } from "./piece";
import { bent } from "./rig";
import { clothTone, paleness, paleTone } from "./toon";

export interface Lit extends Held {
	at: Float32Array;
	normal: Float32Array;
	index: ArrayLike<number>;
	/** Where the light stops, of a face turned to it. */
	edge: number;
	/** Throws a shadow, and takes one. */
	casts?: boolean;
	takes?: boolean;
	/** What shade makes of the colour at a corner: red, green and blue. */
	tone: (v: number) => readonly number[];
}

/** From where the person stands: a little to their right, and from above, as on the screen. */
const light = [-0.27, 0.51, 0.816] as const;
const across = [0.949, 0, 0.314] as const;
const over = [
	light[1] * across[2] - light[2] * across[1],
	light[2] * across[0] - light[0] * across[2],
	light[0] * across[1] - light[1] * across[0],
] as const;
const dot = (a: readonly number[], b: ArrayLike<number>, at: number) =>
	a[0]! * b[at]! + a[1]! * b[at + 1]! + a[2]! * b[at + 2]!;
const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
/** Metres to a cell of the lamp's picture, and how much nearer something is that throws a shadow. */
const cell = 0.004;
const apart = 0.012;
const wide = 420;
const high = 700;

/** How far what the lamp sees is from it, cell by cell. */
function seenByLamp(all: { at: Float32Array; index: ArrayLike<number> }[]) {
	const near = new Float32Array(wide * high).fill(-Infinity);
	for (const { at, index } of all)
		for (let i = 0; i < index.length; i += 3) {
			const three = [0, 1, 2].map((k) => {
				const v = index[i + k]! * 3;
				return [
					dot(across, at, v) / cell + wide / 2,
					dot(over, at, v) / cell + high / 3,
					dot(light, at, v),
				] as const;
			});
			const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = three as [
				(typeof three)[0],
				(typeof three)[0],
				(typeof three)[0],
			];
			const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
			if (Math.abs(area) < 1e-6) continue;
			const low = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5));
			const top = Math.min(high - 1, Math.floor(Math.max(ay, by, cy) + 0.5));
			const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5));
			const right = Math.min(wide - 1, Math.floor(Math.max(ax, bx, cx) + 0.5));
			for (let y = low; y <= top; y++)
				for (let x = left; x <= right; x++) {
					const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
					const w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
					if (v < -0.02 || w < -0.02 || v + w > 1.02) continue;
					const far = az + v * (bz - az) + w * (cz - az);
					if (far > near[y * wide + x]!) near[y * wide + x] = far;
				}
		}
	/** How much of a place lies in the shadow of something. */
	return (at: Float32Array, v: number) => {
		const x = dot(across, at, v) / cell + wide / 2;
		const y = dot(over, at, v) / cell + high / 3;
		const far = dot(light, at, v) + apart;
		let dark = 0;
		for (const dx of [-1, 0, 1])
			for (const dy of [-1, 0, 1]) {
				const [i, j] = [Math.round(x) + dx, Math.round(y) + dy];
				if (i < 0 || j < 0 || i >= wide || j >= high) continue;
				if (near[j * wide + i]! > far) dark++;
			}
		return dark / 9;
	};
}

/** The colour that each corner's own is multiplied with, in the stance of `bones`. */
export function shaded(sheets: Lit[], bones: Matrix4[]) {
	const still = bones.map((it) => it.clone().setPosition(0, 0, 0));
	const stood = sheets.map((it) => ({ ...it, at: bent(it.at, it, bones) }));
	const shadow = seenByLamp(stood.filter(({ casts }) => casts));
	return stood.map((it) => {
		const normal = bent(it.normal, it, still);
		const out: number[] = [];
		for (let v = 0; v < normal.length; v += 3) {
			const lit =
				dot(light, normal, v) * (1 - (it.takes ? shadow(it.at, v) : 0));
			const dark = 1 - smooth(it.edge - 0.1, it.edge + 0.1, lit);
			const tone = it.tone(v / 3);
			for (let k = 0; k < 3; k++) out.push(1 + (tone[k]! - 1) * dark);
		}
		return out;
	});
}

/** What shade makes of cloth of a colour, given as light. */
export function toneOf(colour: number[]) {
	const much = paleness(colour);
	return clothTone.map((n, k) => n + (paleTone[k]! - n) * much);
}

/** The colour of the line, as light. */
export const ink = [0.03, 0.017, 0.014] as const;

/**
 * The shell: corners moved out along their normals by `wide` metres and the corner's own `line`, triangles turned
 * round, and none where there is no line at all.
 */
export function shell(
	at: ArrayLike<number>,
	normal: ArrayLike<number>,
	index: ArrayLike<number>,
	line: (v: number) => number,
	wide: number,
) {
	const out = Array.from(
		at,
		(n, i) => n + normal[i]! * wide * Math.max(0, line(Math.floor(i / 3))),
	);
	const turned: number[] = [];
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!];
		if (line(a) > 0 || line(b) > 0 || line(c) > 0) turned.push(a, c, b);
	}
	return { at: out, index: turned };
}
