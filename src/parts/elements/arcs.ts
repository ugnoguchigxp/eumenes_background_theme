import {
	BufferAttribute,
	BufferGeometry,
	CustomBlending,
	DoubleSide,
	Group,
	Matrix4,
	Mesh,
	type Object3D,
	OneFactor,
	OneMinusSrcAlphaFactor,
	PlaneGeometry,
	ShaderMaterial,
	Vector3,
} from "three";
import { visionNoise } from "../vision/patterns";

/** Into how many pieces an arc is bent, and of how many places on the thing its other end is chosen. */
const [PIECES, TRIED] = [22, 14];
/** Of so many arcs one leaves the thing altogether, and ends in the air. */
const FREE = 4;

/** Light that comes on top of what is behind it. */
export const over = {
	blending: CustomBlending,
	blendSrc: OneFactor,
	blendDst: OneMinusSrcAlphaFactor,
	transparent: true,
	depthWrite: false,
	side: DoubleSide,
} as const;

const arcVertex = /* glsl */ `
attribute vec3 aTo;
attribute vec3 aOut;
/** How far along it is, on which side of its line, and a number of its own. */
attribute vec3 aWhere;
uniform float uTime;
uniform float uAmount;
uniform float uSize;
varying float vSide;
varying float vMuch;
${visionNoise}
vec3 pushed(float t, float often, float own) {
	vec3 q = vec3(t * often, own, uTime * (1.1 + 0.16 * often));
	return vec3(vNoise(q), vNoise(q + 17.0), vNoise(q + 31.0)) - 0.5;
}
vec3 arcAt(float t) {
	float own = aWhere.z * 91.0;
	vec3 p = mix(position, aTo, t) + aOut * 4.0 * t * (1.0 - t) * (0.7 + 0.3 * sin(uTime * (1.0 + aWhere.z) + own));
	float loose = min(1.0, 5.0 * min(t, 1.0 - t));
	return p + uSize * loose * (0.34 * pushed(t, 2.6, own) + 0.20 * pushed(t, 7.0, own + 5.0) + 0.10 * pushed(t, 19.0, own + 9.0));
}
void main() {
	float t = aWhere.x, own = aWhere.z * 91.0;
	vSide = aWhere.y;
	// They come and go slowly and by turns: all together they never flicker.
	float there = smoothstep(0.34, 0.60, vNoise(vec3(own, uTime * 0.85, 3.0)));
	vMuch = uAmount * there * (0.55 + 0.45 * smoothstep(0.0, 0.2, t) * smoothstep(0.0, 0.2, 1.0 - t));
	vec4 seen = modelViewMatrix * vec4(arcAt(t), 1.0);
	vec2 way = (modelViewMatrix * vec4(arcAt(t + 0.02) - arcAt(t - 0.02), 0.0)).xy;
	seen.xy += normalize(vec2(-way.y, way.x) + 1e-6) * vSide * 0.075 * uSize * length(modelViewMatrix[0].xyz);
	gl_Position = projectionMatrix * seen;
}
`;
const arcFragment = /* glsl */ `
varying float vSide;
varying float vMuch;
void main() {
	float off = abs(vSide);
	float line = 1.0 - smoothstep(0.05, 0.14, off);
	float round_ = exp(-off * 5.0) * (1.0 - off);
	vec3 colour = vec3(0.97, 0.97, 1.0) * line * 1.2 + vec3(0.40, 0.45, 0.76) * round_ * 0.75;
	gl_FragColor = vec4(colour, max(line, 0.55 * round_)) * vMuch;
}
`;
/** The air round it is lit. */
const haloVertex = /* glsl */ `
uniform float uSize;
varying vec2 vOn;
void main() {
	vOn = position.xy * 2.0;
	vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
	seen.xy += position.xy * 3.4 * uSize * length(modelViewMatrix[0].xyz);
	gl_Position = projectionMatrix * seen;
}
`;
const haloFragment = /* glsl */ `
varying vec2 vOn;
uniform float uAmount;
void main() {
	float r = length(vOn);
	gl_FragColor = vec4(vec3(0.34, 0.39, 0.66) * 0.75 * exp(-r * r * 5.0) * (1.0 - smoothstep(0.7, 1.0, r)) * uAmount, 0.0);
}
`;

/** Every so many corners of a thing, along its own axes. */
function cornersOf(object: Object3D) {
	const corners: Vector3[] = [];
	object.updateWorldMatrix(true, true);
	const back = object.matrixWorld.clone().invert();
	const to = new Matrix4();
	object.traverse((it) => {
		if (!(it instanceof Mesh)) return;
		const { position } = (it.geometry as BufferGeometry).attributes;
		if (!position) return;
		to.multiplyMatrices(back, it.matrixWorld);
		const step = Math.max(1, Math.floor(position.count / 160));
		for (let i = 0; i < position.count; i += step)
			corners.push(
				new Vector3().fromBufferAttribute(position, i).applyMatrix4(to),
			);
	});
	return corners;
}

/**
 * One arc: from where to where it leaps, how far out of the straight line between them it bends in its middle, and a
 * number of its own, 0 to 1, by which it moves otherwise than the others.
 */
export type Arc = { from: Vector3; to: Vector3; out: Vector3; own: number };

/**
 * Arcs that are given one by one, and the light of them in the air about their `middle`. `size`: by how many metres they
 * are thrown about, and how thick they are for it; it is that of a thing that they play all about.
 */
export function drawnArcs(
	arcs: readonly Arc[],
	{ middle, size }: { middle: Vector3; size: number },
) {
	const [position, aTo, aOut, aWhere, index] = [[], [], [], [], []] as [
		number[],
		number[],
		number[],
		number[],
		number[],
	];
	for (const { from, to, out, own } of arcs) {
		const first = position.length / 3;
		for (let k = 0; k <= PIECES; k++)
			for (const side of [-1, 1]) {
				position.push(...from.toArray());
				aTo.push(...to.toArray());
				aOut.push(...out.toArray());
				aWhere.push(k / PIECES, side, own);
				if (k === PIECES || side > 0) continue;
				const a = first + k * 2;
				index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
			}
	}
	const geometry = new BufferGeometry();
	for (const [name, values] of Object.entries({ position, aTo, aOut, aWhere }))
		geometry.setAttribute(
			name,
			new BufferAttribute(new Float32Array(values), 3),
		);
	geometry.setIndex(index);

	const uniforms = {
		uTime: { value: 0 },
		uAmount: { value: 0 },
		uSize: { value: size },
	};
	const lines = new Mesh(
		geometry,
		new ShaderMaterial({
			...over,
			uniforms,
			vertexShader: arcVertex,
			fragmentShader: arcFragment,
		}),
	);
	const halo = new Mesh(
		new PlaneGeometry(1, 1),
		new ShaderMaterial({
			...over,
			uniforms,
			vertexShader: haloVertex,
			fragmentShader: haloFragment,
		}),
	);
	halo.position.copy(middle);
	const object = new Group().add(halo, lines);
	for (const it of [halo, lines]) it.frustumCulled = false;
	return {
		object,
		set(seconds: number, amount: number) {
			uniforms.uTime.value = seconds;
			uniforms.uAmount.value = amount;
		},
		dispose() {
			for (const { geometry, material } of [halo, lines]) {
				geometry.dispose();
				material.dispose();
			}
		},
	};
}

/**
 * Lightning that plays about a thing, from one place of it to another and out into the air, in the light of it. To be
 * drawn after the thing, where that stands; it is told from the seconds alone. `chance`: numbers from 0 to 1 that it is
 * drawn from.
 */
export function createArcs(
	thing: Object3D,
	{ many = 16, chance }: { many?: number; chance: () => number },
) {
	const corners = cornersOf(thing);
	const middle = new Vector3();
	for (const corner of corners) middle.add(corner);
	middle.divideScalar(Math.max(1, corners.length));
	const size = Math.max(
		1e-3,
		...corners.map((corner) => corner.distanceTo(middle)),
	);
	const any = () => corners[Math.floor(chance() * corners.length)] ?? middle;
	const arcs = Array.from({ length: many }, (_, i): Arc => {
		const from = any(),
			own = chance();
		const out = from
			.clone()
			.sub(middle)
			.add(
				new Vector3(
					chance() - 0.5,
					chance() - 0.5,
					chance() - 0.5,
				).multiplyScalar(size * 0.6),
			)
			.normalize();
		const wanted = size * (0.5 + 0.9 * chance());
		const to =
			i % FREE === 0
				? from.clone().addScaledVector(out, 0.75 * size)
				: Array.from({ length: TRIED }, any).toSorted(
						(a, b) =>
							Math.abs(a.distanceTo(from) - wanted) -
							Math.abs(b.distanceTo(from) - wanted),
					)[0]!;
		out.multiplyScalar(size * (0.16 + 0.24 * chance()));
		return { from, to, out, own };
	});
	return drawnArcs(arcs, { middle, size });
}
