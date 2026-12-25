/**
 * How dark the ground is under whoever stands on it and what lies there: they keep the light that comes from all round
 * from it, more the nearer they are. It is laid over the ground as a thin sheet, by the shape of the ground.
 */
import {
	BufferAttribute,
	BufferGeometry,
	CustomBlending,
	Mesh,
	type Object3D,
	ShaderMaterial,
	SrcColorFactor,
	ZeroFactor,
	OneFactor,
} from "three";
import type { Bulk, StageDrawn } from "../player/drawn";

/** A flat top above the ground, on which things lie: of a table, or of a raised floor. */
export type Top = {
	high: number;
	left: number;
	right: number;
	back: number;
	front: number;
};
export type Ground = Pick<StageDrawn, "groundAt" | "waterAt"> & {
	tops?: readonly Top[];
};

/** A sheet is so many fields long and wide. */
const FIELDS = 8;
const CORNERS = (FIELDS + 1) ** 2;
/** Metres that it reaches out beyond what throws it, for each metre that this is thick; and at the least and the most. */
const REACH = { by: 2.6, least: 0.16, most: 0.55 };
/** Higher above the ground than this, for each metre that it is thick, nothing is seen of it: of what does not say so itself. */
const HIGH = 3.2;
/** Metres under water in which it goes. */
const WET = 0.03;
/** The sheet is drawn when the ground is, and before whoever is on the stage: nothing of it comes over them. Water comes later. */
const SHEET = 5;
export const ABOVE_SHEET = 6;

const vertexShader = /* glsl */ `
attribute vec4 aFrom;
attribute vec4 aTo;
attribute vec4 aTop;
varying vec3 vAt;
varying vec4 vFrom;
varying vec4 vTo;
varying vec4 vTop;
attribute float aMuch;
varying float vMuch;
void main() {
	vAt = position;
	vFrom = aFrom;
	vTo = aTo;
	vTop = aTop;
	vMuch = aMuch;
	vec4 seen = modelViewMatrix * vec4(position, 1.0);
	// (A little nearer to the eye than the ground, and at the same place of the picture.)
	seen.xyz *= 1.0 - 0.025 / max(length(seen.xyz), 0.1);
	gl_Position = projectionMatrix * seen;
}
`;
const fragmentShader = /* glsl */ `
varying vec3 vAt;
varying vec4 vFrom;
varying vec4 vTo;
varying vec4 vTop;
varying float vMuch;
void main() {
	if (vAt.x < vTop.x || vAt.x > vTop.y || vAt.z < vTop.z || vAt.z > vTop.w) discard;
	vec3 along = vTo.xyz - vFrom.xyz;
	float t = clamp(dot(vAt - vFrom.xyz, along) / max(dot(along, along), 1e-6), 0.0, 1.0);
	vec3 to = vFrom.xyz + along * t - vAt;
	float far = max(length(to), vFrom.w);
	// So much of all that is above the ground is hidden by a ball there; and twice that, as such things are drawn.
	float hidden = max(to.y, 0.0) * vFrom.w * vFrom.w / (far * far * far);
	hidden = 1.0 - pow(1.0 - min(hidden, 0.9), 2.0);
	float off = length(to.xz) - vFrom.w;
	hidden *= 1.0 - smoothstep(0.35 * vTo.w, vTo.w, off);
	gl_FragColor = vec4(vec3(1.0 - 0.8 * hidden * vMuch), 1.0);
}
`;

const ease = (t: number) => {
	const k = Math.min(1, Math.max(0, t));
	return k * k * (3 - 2 * k);
};

export function createContact(
	into: Object3D,
	{ groundAt, waterAt, tops = [] }: Ground,
) {
	const material = new ShaderMaterial({
		vertexShader,
		fragmentShader,
		// (It is among what hides things for its place in the order: that does not hang on how far away its middle is.)
		transparent: false,
		depthWrite: false,
		blending: CustomBlending,
		blendSrc: ZeroFactor,
		blendDst: SrcColorFactor,
		blendSrcAlpha: ZeroFactor,
		blendDstAlpha: OneFactor,
	});
	const mesh = new Mesh(new BufferGeometry(), material);
	mesh.frustumCulled = false;
	mesh.matrixAutoUpdate = false;
	mesh.renderOrder = SHEET;
	into.add(mesh);
	let room = 0;
	/** Makes room for so many sheets. */
	function widen(count: number) {
		room = Math.ceil(count / 16) * 16;
		mesh.geometry.dispose();
		const geometry = new BufferGeometry();
		for (const [name, size] of [
			["position", 3],
			["aFrom", 4],
			["aTo", 4],
			["aTop", 4],
			["aMuch", 1],
		] as const)
			geometry.setAttribute(
				name,
				new BufferAttribute(new Float32Array(room * CORNERS * size), size),
			);
		const index: number[] = [];
		for (let k = 0; k < room; k++)
			for (let i = 0; i < FIELDS; i++)
				for (let j = 0; j < FIELDS; j++) {
					const a = k * CORNERS + i * (FIELDS + 1) + j;
					const b = a + FIELDS + 1;
					index.push(a, b, a + 1, a + 1, b, b + 1);
				}
		geometry.setIndex(index);
		mesh.geometry = geometry;
	}

	/** The top that something stands on, if it is over one. */
	const under = ({ from, to, round }: Bulk) => {
		const [x, z] = [(from[0] + to[0]) / 2, (from[2] + to[2]) / 2];
		const low = Math.min(from[1], to[1]) - 0.5 * round;
		return tops.find(
			({ high, left, right, back, front }) =>
				low > high && x > left && x < right && z > back && z < front,
		);
	};

	return {
		/** Lays it anew; what was laid before is gone. */
		lay(all: readonly Bulk[]) {
			const sheets = all.flatMap((bulk) => {
				const top = under(bulk);
				const { from, to, round, high = HIGH * round } = bulk;
				const [x, z] = [(from[0] + to[0]) / 2, (from[2] + to[2]) / 2];
				const low = Math.min(from[1], to[1]);
				const above = low - (top?.high ?? groundAt(x, z)) - round;
				const much = 1 - ease((above / high - 0.4) / 0.6);
				return much > 0.01 ? [{ bulk, top, much }] : [];
			});
			if (sheets.length > room) widen(sheets.length);
			const { geometry } = mesh;
			geometry.setDrawRange(0, sheets.length * FIELDS * FIELDS * 6);
			if (!sheets.length) return;
			const [position, aFrom, aTo, aTop, aMuch] = [
				"position",
				"aFrom",
				"aTo",
				"aTop",
				"aMuch",
			].map((name) => geometry.getAttribute(name) as BufferAttribute) as [
				BufferAttribute,
				BufferAttribute,
				BufferAttribute,
				BufferAttribute,
				BufferAttribute,
			];
			sheets.forEach(({ bulk: { from, to, round }, top, much }, k) => {
				const reach = Math.min(
					REACH.most,
					Math.max(REACH.least, REACH.by * round),
				);
				const out = round + reach;
				const [x0, x1] = [
					Math.min(from[0], to[0]) - out,
					Math.max(from[0], to[0]) + out,
				];
				const [z0, z1] = [
					Math.min(from[2], to[2]) - out,
					Math.max(from[2], to[2]) + out,
				];
				for (let i = 0; i <= FIELDS; i++)
					for (let j = 0; j <= FIELDS; j++) {
						const c = k * CORNERS + i * (FIELDS + 1) + j;
						const x = x0 + ((x1 - x0) * j) / FIELDS;
						const z = z0 + ((z1 - z0) * i) / FIELDS;
						const y = top?.high ?? groundAt(x, z);
						position.setXYZ(c, x, y, z);
						aFrom.setXYZW(c, ...from, round);
						aTo.setXYZW(c, ...to, reach);
						if (top) aTop.setXYZW(c, top.left, top.right, top.back, top.front);
						else aTop.setXYZW(c, -1e6, 1e6, -1e6, 1e6);
						const dry = top ? 1 : ease(1 + (y - waterAt(x, z)) / WET);
						aMuch.setX(c, much * dry);
					}
			});
			for (const one of [position, aFrom, aTo, aTop, aMuch])
				one.needsUpdate = true;
		},
		dispose() {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			material.dispose();
		},
	};
}
