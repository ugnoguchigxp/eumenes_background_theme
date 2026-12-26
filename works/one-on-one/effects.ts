/** What a blow throws up: dust where feet and bodies come down, sweat off a face, and lines that all go to where the kick lands. */
import {
	AddEquation,
	CustomBlending,
	Group,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	type IUniform,
	Mesh,
	OneFactor,
	OneMinusSrcAlphaFactor,
	PlaneGeometry,
	ShaderMaterial,
	Vector3,
} from "three";
import { randomOf } from "../../src/algorithms/random";
import { visionNoise } from "../../src/parts/vision/patterns";
import { BLOWS, type exchange } from "./exchange";
import type { V } from "../../film/fighting/body";
import { scrapes } from "./scrapes";

type Fight = ReturnType<typeof exchange>;
/** One bit of dust or sweat: from where and how fast it goes, from which second and for how long, and how wide it is. */
type Bit = {
	from: Vector3;
	goes: Vector3;
	at: number;
	lasts: number;
	wide: number;
};

const over = {
	blending: CustomBlending,
	blendEquation: AddEquation,
	blendSrc: OneFactor,
	blendDst: OneMinusSrcAlphaFactor,
	transparent: true,
	depthWrite: false,
} as const;
/** The colours of the dust, as they are seen, in the sun and on its other side; and of sweat. */
const colours = {
	lit: [0.86, 0.7, 0.54],
	dark: [0.66, 0.49, 0.38],
	wet: [0.95, 0.95, 0.92],
} as const;
const vec = (v: readonly number[]) =>
	`vec3(${v.map((n) => n.toFixed(3)).join(", ")})`;

function dustOf(fight: Fight, seed: number): Bit[] {
	const chance = randomOf(seed, 5);
	const bits: Bit[] = [];
	for (const { at, from, goes, much } of scrapes(fight.tracks)) {
		const strong = Math.min(1, much / 0.45);
		const many = Math.round(3 + 6 * strong);
		for (let i = 0; i < many; i++) {
			const round = 2 * Math.PI * ((i + chance()) / many);
			const fast = (0.25 + 0.5 * chance()) * (0.5 + strong);
			bits.push({
				from: new Vector3(
					Math.cos(round) * 0.05,
					0.02,
					Math.sin(round) * 0.05,
				).add(from),
				goes: new Vector3(
					Math.cos(round) * fast,
					0.1 + 0.25 * chance(),
					Math.sin(round) * fast,
				).addScaledVector(goes, 1.4),
				at: at - 0.03 * chance(),
				lasts: 0.45 + 0.4 * chance(),
				wide: (0.05 + 0.06 * chance()) * (0.7 + 0.6 * strong),
			});
		}
	}
	// The whole length of him comes down: it goes out from under him to both sides.
	const { bones, root } = fight.at(BLOWS.floor + 0.04).bo;
	const [low, high] = ["hips", "head"].map((it) =>
		bones.at(it).applyMatrix4(root).setY(0),
	) as [Vector3, Vector3];
	const along = high.clone().sub(low);
	const aside = new Vector3(-along.z, 0, along.x).normalize();
	for (let i = 0; i < 30; i++) {
		const side = i % 2 ? 1 : -1;
		const place = -0.25 + 1.35 * chance();
		const fast = 0.9 + 1.7 * chance();
		bits.push({
			from: low
				.clone()
				.addScaledVector(along, place)
				.addScaledVector(aside, side * 0.22)
				.setY(0.03),
			goes: aside
				.clone()
				.multiplyScalar(side * fast)
				.addScaledVector(along, (place - 0.4) * 1.3)
				.setY(0.05 + 0.3 * chance()),
			at: BLOWS.floor - 0.04 + 0.05 * chance() + 0.05 * Math.max(0, place),
			lasts: 0.5 + 0.7 * chance(),
			wide: 0.06 + 0.07 * chance(),
		});
	}
	return bits;
}

/** So many drops off a face that is hit, and how fast the fastest goes. */
const wets = [
	{ at: BLOWS.counter, by: "left_hand", many: 20, fast: 3.8 },
	{ at: BLOWS.hook, by: "left_hand", many: 30, fast: 4.6 },
	{ at: BLOWS.kick, by: "right_foot", many: 44, fast: 5.6 },
] as const;
/** Where a hand or a foot of Ash's hits Bo's face, and which way that flings what is on it: as the blow goes, and as his head does after it. */
function lands(fight: Fight, at: number, by: string) {
	const where = (who: "ash" | "bo", bone: string, second: number) => {
		const { bones, root } = fight.at(second)[who];
		return bones.at(bone).applyMatrix4(root);
	};
	const goes = (who: "ash" | "bo", bone: string, from: number, to: number) =>
		where(who, bone, to)
			.sub(where(who, bone, from))
			.normalize();
	const face = where("bo", "head", at).add(new Vector3(0, 0.06, 0));
	return {
		at: where("ash", by, at).lerp(face, 0.6),
		way: goes("ash", by, at - 0.012, at)
			.addScaledVector(goes("bo", "head", at + 0.02, at + 0.14).setY(0), 1.6)
			.normalize(),
	};
}
function sprayOf(fight: Fight, seed: number): Bit[] {
	const chance = randomOf(seed, 9);
	const about = () => 2 * chance() - 1;
	return wets.flatMap(({ at, by, many, fast }) => {
		const { at: place, way } = lands(fight, at, by);
		return Array.from({ length: many }, () => {
			const goes = new Vector3(about(), about() + 0.25, about())
				.multiplyScalar(0.6)
				.add(way)
				.normalize();
			return {
				from: place.clone().addScaledVector(goes, 0.07),
				goes: goes.multiplyScalar(fast * (0.4 + 0.6 * chance() ** 1.5)),
				at: at + 0.004 * chance(),
				lasts: 0.18 + 0.2 * chance(),
				wide: 0.0045 + 0.01 * chance() ** 2,
			};
		});
	});
}

/** One square for each bit, that knows all of it. */
function squares(bits: readonly Bit[], flown: (second: number) => number) {
	const flat = new PlaneGeometry(2, 2);
	const made = new InstancedBufferGeometry();
	made.index = flat.index;
	made.setAttribute("position", flat.getAttribute("position"));
	made.instanceCount = bits.length;
	const each = (
		name: string,
		size: number,
		of: (bit: Bit, i: number) => readonly number[],
	) =>
		made.setAttribute(
			name,
			new InstancedBufferAttribute(Float32Array.from(bits.flatMap(of)), size),
		);
	each("aFrom", 3, ({ from }) => from.toArray());
	each("aGoes", 3, ({ goes }) => goes.toArray());
	each("aTimes", 4, ({ at, lasts, wide }, i) => [flown(at), lasts, wide, i]);
	return made;
}
const bitVertex = /* glsl */ `
attribute vec3 aFrom;
attribute vec3 aGoes;
attribute vec4 aTimes;
uniform float uSecond;
varying vec2 vCorner;
varying float vAge;
varying float vOwn;
varying float vHigh;
const vec4 nowhere = vec4(0.0, 0.0, 2.0, 1.0);
`;
const dustVertex = /* glsl */ `
${bitVertex}
void main() {
	float since = uSecond - aTimes.x;
	vAge = since / aTimes.y;
	vCorner = position.xy;
	vOwn = aTimes.w;
	if (vAge <= 0.0 || vAge >= 1.0) { gl_Position = nowhere; return; }
	float slows = (1.0 - exp(-4.5 * since)) / 4.5;
	float wide = aTimes.z * (0.45 + 1.5 * (1.0 - exp(-3.5 * since)));
	vec3 at = aFrom + aGoes * slows;
	at.y += 0.35 * wide;
	vec4 seen = viewMatrix * vec4(at, 1.0);
	seen.xy += position.xy * wide;
	// (How high over the ground this corner is: it is to end there softly.)
	vHigh = at.y + position.y * wide * viewMatrix[1][1];
	gl_Position = projectionMatrix * seen;
}
`;
/** A clump with a sunny and a dark side, that is eaten up from within as it gets old. */
const dustFragment = /* glsl */ `
varying vec2 vCorner;
varying float vAge;
varying float vOwn;
varying float vHigh;
${visionNoise}
void main() {
	float lumps = vFbm(vec3(vCorner * 1.7, vOwn * 3.7 + vAge * 0.8));
	float inside = 1.0 - length(vCorner) - 1.15 * (0.6 - lumps) - 0.55 * vAge * vAge;
	float much = smoothstep(0.0, 0.22, inside) * smoothstep(0.0, 0.05, vHigh);
	much *= 0.72 * smoothstep(0.0, 0.08, vAge) * (1.0 - smoothstep(0.35, 1.0, vAge));
	if (much < 0.004) discard;
	float sunny = smoothstep(-0.12, 0.12, dot(vCorner, vec2(-0.45, 0.6)) + 1.1 * (lumps - 0.5));
	gl_FragColor = vec4(mix(${vec(colours.dark)}, ${vec(colours.lit)}, sunny) * much, much);
}
`;
/** A drop is as long as the way that it goes in a moment. */
const wetVertex = /* glsl */ `
${bitVertex}
vec3 placeAt(float since) {
	return aFrom + aGoes * (1.0 - exp(-2.2 * since)) / 2.2 - vec3(0.0, 4.9 * since * since, 0.0);
}
void main() {
	float since = uSecond - aTimes.x;
	vAge = since / aTimes.y;
	vCorner = position.xy;
	vOwn = aTimes.w;
	vHigh = 1.0;
	if (vAge <= 0.0 || vAge >= 1.0) { gl_Position = nowhere; return; }
	vec4 head = viewMatrix * vec4(placeAt(since), 1.0);
	vec4 tail = viewMatrix * vec4(placeAt(max(0.0, since - 0.014)), 1.0);
	vec2 way = head.xy - tail.xy;
	float far = length(way);
	way = far > 0.0001 ? way / far : vec2(0.0, 1.0);
	float wide = aTimes.z * (1.0 - 0.6 * vAge);
	vec4 seen = mix(tail, head, 0.5 + 0.5 * position.y);
	seen.xy += way * position.y * wide + vec2(way.y, -way.x) * position.x * wide;
	gl_Position = projectionMatrix * seen;
}
`;
const wetFragment = /* glsl */ `
varying vec2 vCorner;
varying float vAge;
void main() {
	// Round before, and thin behind.
	float thin = mix(0.25, 1.0, smoothstep(-1.0, 0.6, vCorner.y));
	float edge = length(vec2(vCorner.x / thin, max(0.0, vCorner.y - 0.4) / 0.6));
	float much = 0.9 * (1.0 - smoothstep(0.7, 1.0, edge)) * (1.0 - smoothstep(0.7, 1.0, vAge));
	if (much < 0.01) discard;
	gl_FragColor = vec4(${vec(colours.wet)} * much, much);
}
`;

/** Lines from the edges of the picture to a place on the stage: behind whoever stands so far off, and before all else. */
const linesVertex = /* glsl */ `
uniform vec3 uInto;
uniform float uFar;
varying vec2 vFrom;
varying float vOver;
void main() {
	vec4 into = projectionMatrix * viewMatrix * vec4(uInto, 1.0);
	vec4 deep = projectionMatrix * vec4(0.0, 0.0, -uFar, 1.0);
	vFrom = (position.xy - into.xy / into.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
	// (Over the ground before them it is not to be seen: it ends softly there.)
	vec4 ground = viewMatrix * vec4(uInto.x, 0.0, uInto.z, 1.0);
	ground = projectionMatrix * vec4(ground.xyz * uFar / -ground.z, 1.0);
	vOver = position.y - ground.y / ground.w;
	gl_Position = vec4(position.xy, deep.z / deep.w, 1.0);
}
`;
const linesFragment = /* glsl */ `
varying vec2 vFrom;
varying float vOver;
uniform float uLines;
uniform float uDim;
uniform float uDrawn;
uniform float uPixel;
${visionNoise}
/** How much of a line there is, of so many all round. */
float lines(float many, float own) {
	float r = length(vFrom);
	float round = (atan(vFrom.y, vFrom.x) / 6.2831853 + 0.5) * many;
	float id = floor(round);
	vec2 key = vec2(id + 0.5, own + uDrawn * 7.0);
	float from = mix(0.5, 1.25, vHash(key));
	float wide = mix(0.05, 0.34, pow(vHash(key + 31.0), 2.0)) * smoothstep(from, from + 1.1, r);
	float soft = many * uPixel / (6.2831853 * max(r, 0.05));
	return step(0.35, vHash(key + 77.0)) * (1.0 - smoothstep(wide - soft, wide + soft, abs(fract(round) - 0.5))) * step(from, r);
}
void main() {
	float soft = smoothstep(0.05, 0.7, vOver);
	float white = uLines * 0.8 * soft * max(lines(74.0, 1.0), lines(131.0, 2.0));
	float dim = uDim * soft * smoothstep(0.1, 1.5, length(vFrom));
	float much = white + dim * (1.0 - white);
	if (much < 0.004) discard;
	gl_FragColor = vec4(vec3(0.97, 0.95, 0.9) * white + vec3(0.09, 0.07, 0.1) * dim * (1.0 - white), much);
}
`;

export type Strikes = {
	/** How much there is of the lines, and how far all that is behind the two goes dark, 0 to 1. */
	lines: number;
	dim: number;
	/** Which drawing of the lines it is. */
	drawn: number;
};
/**
 * `flown`: at which second of the dust and the sweat it is a second of the fight; they go on a little while the two stand
 * still. `high`: how many pixels the picture is high.
 */
export function effectsOf(
	fight: Fight,
	flown: (second: number) => number,
	seed: number,
	high: number,
) {
	const object = new Group();
	const uSecond = { value: 0 };
	const shown = {
		uLines: { value: 0 },
		uDim: { value: 0 },
		uDrawn: { value: 0 },
	};
	const into = lands(fight, BLOWS.kick, "right_foot").at;
	const uFar = { value: 1 };
	function add(
		geometry: InstancedBufferGeometry | PlaneGeometry,
		uniforms: Record<string, IUniform>,
		vertexShader: string,
		fragmentShader: string,
		renderOrder: number,
	) {
		const material = new ShaderMaterial({
			uniforms,
			vertexShader,
			fragmentShader,
			...over,
		});
		const mesh = new Mesh(geometry, material);
		mesh.frustumCulled = false;
		mesh.renderOrder = renderOrder;
		object.add(mesh);
		return mesh;
	}
	const behind = add(
		new PlaneGeometry(2, 2),
		{ ...shown, uFar, uInto: { value: into }, uPixel: { value: 2 / high } },
		linesVertex,
		linesFragment,
		30,
	);
	add(
		squares(dustOf(fight, seed), flown),
		{ uSecond },
		dustVertex,
		dustFragment,
		31,
	);
	add(
		squares(sprayOf(fight, seed), flown),
		{ uSecond },
		wetVertex,
		wetFragment,
		32,
	);
	return {
		object,
		/** `second`: of the dust and the sweat. */
		set(second: number, eye: V, { lines, dim, drawn }: Strikes) {
			uSecond.value = second;
			shown.uLines.value = lines;
			shown.uDim.value = dim;
			shown.uDrawn.value = drawn;
			uFar.value = into.distanceTo(new Vector3(...eye)) + 0.9;
			behind.visible = lines > 0 || dim > 0;
		},
		dispose() {
			for (const mesh of object.children as Mesh<
				PlaneGeometry,
				ShaderMaterial
			>[]) {
				mesh.geometry.dispose();
				mesh.material.dispose();
			}
		},
	};
}
