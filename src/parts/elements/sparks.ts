/**
 * Bits that are torn off where metal grinds on metal, and glow as they fly: white at first, then as embers. They come in
 * bursts, one after the other, and never all at once: nothing of it flashes.
 */
import {
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	PlaneGeometry,
	ShaderMaterial,
	Vector3,
} from "three";
import { visionNoise } from "../vision/patterns";
import { over } from "./arcs";

/** Seconds that one is seen for at the most, and how fast it falls, in metres a second for each second. */
const [LASTS, FALLS] = [0.62, 7.5];
/** Of its speed, how much is left of it when it has hopped off what it fell on. */
const HOPS = 0.34;

const vertex = /* glsl */ `
attribute vec4 aOwn;
uniform float uTime;
uniform float uAmount;
uniform vec3 uFrom;
uniform vec3 uWay;
uniform float uFast;
uniform float uDown;
varying vec2 vOn;
varying float vAge;
varying float vMuch;
${visionNoise}
vec3 thrown(vec3 goes, float t) {
	// (The air holds up what is so light; it falls as if there were none.)
	vec3 p = uFrom + goes * (1.0 - exp(-2.2 * t)) / 2.2;
	float down = uFrom.y - uDown;
	float hits = sqrt(goes.y * goes.y + 2.0 * ${FALLS.toFixed(1)} * down);
	float lands = (goes.y + hits) / ${FALLS.toFixed(1)};
	float after = max(t - lands, 0.0);
	p.y = t < lands
		? uFrom.y + goes.y * t - ${(FALLS / 2).toFixed(2)} * t * t
		: uDown + max(0.0, ${HOPS} * hits * after - ${(FALLS / 2).toFixed(2)} * after * after);
	return p;
}
void main() {
	float turn = uTime / ${LASTS} + aOwn.x;
	float times = floor(turn);
	float t = (turn - times) * ${LASTS};
	vec3 luck = vec3(vHash(vec2(times, aOwn.y * 191.0)), vHash(vec2(times + 0.5, aOwn.z * 173.0)), vHash(vec2(times + 0.25, aOwn.w * 157.0)));
	vAge = t / (${LASTS} * (0.45 + 0.55 * luck.x));
	// More of them at one time than at another.
	float left = (times - aOwn.x) * ${LASTS};
	float burst = smoothstep(0.30, 0.62, vNoise(vec3(left * 3.1, uFrom.x * 40.0, 2.0)));
	vMuch = step(0.0, left) * step(luck.y, 0.25 + 0.75 * burst) * uAmount * (1.0 - smoothstep(0.62, 1.0, vAge));
	vec3 aside = vec3(aOwn.y, aOwn.z, aOwn.w) - 0.5;
	vec3 goes = uFast * (0.35 + 0.65 * luck.z) * (uWay + 1.15 * aside + vec3(0.0, 0.0, 0.10));
	vec4 seen = modelViewMatrix * vec4(thrown(goes, t), 1.0);
	// It is drawn out along its way, as an eye sees what is fast, and is never thinner than can be seen.
	vec2 way = seen.xy - (modelViewMatrix * vec4(thrown(goes, max(t - 0.022, 0.0)), 1.0)).xy;
	float far = length(way);
	way = far > 1e-5 ? way / far : vec2(1.0, 0.0);
	float wide = max(0.0018, 0.0011 * -seen.z) * (0.75 + 0.6 * luck.x) * step(0.002, vMuch);
	vOn = position.xy;
	seen.xy += way * position.x * (wide + 0.8 * far) - way * 0.8 * far + vec2(-way.y, way.x) * position.y * wide;
	gl_Position = projectionMatrix * seen;
}
`;
const fragment = /* glsl */ `
varying vec2 vOn;
varying float vAge;
varying float vMuch;
void main() {
	// Its head is before it, and what it leaves behind it narrows and goes.
	float head = 0.5 + 0.5 * vOn.x;
	float much = smoothstep(1.0, 0.35, abs(vOn.y) / mix(0.2, 1.0, head)) * smoothstep(1.0, 0.75, vOn.x) * smoothstep(0.0, 0.8, head) * vMuch;
	if (much < 0.01) discard;
	vec3 colour = mix(vec3(1.0, 0.97, 0.90), vec3(0.93, 0.62, 0.33), smoothstep(0.03, 0.30, vAge));
	colour = mix(colour, vec3(0.62, 0.33, 0.24), smoothstep(0.45, 1.0, vAge));
	gl_FragColor = vec4(colour * much, 0.92 * much);
}
`;

/**
 * Sparks thrown from a place along a way, for as long as it is asked. They fall on what is flat at `down`, and hop there
 * once. `fast`: metres a second at the most. `chance`: numbers from 0 to 1 that they are drawn from.
 */
export function createSparks({
	from,
	way,
	down,
	fast,
	many,
	chance,
}: {
	from: Vector3;
	way: Vector3;
	down: number;
	fast: number;
	many: number;
	chance: () => number;
}) {
	const geometry = new InstancedBufferGeometry();
	const plane = new PlaneGeometry(2, 2);
	geometry.setAttribute("position", plane.getAttribute("position"));
	geometry.setIndex(plane.getIndex());
	geometry.setAttribute(
		"aOwn",
		new InstancedBufferAttribute(
			Float32Array.from({ length: many * 4 }, chance),
			4,
		),
	);
	geometry.instanceCount = many;
	const uniforms = {
		uTime: { value: 0 },
		uAmount: { value: 0 },
		uFrom: { value: from },
		uWay: { value: way },
		uFast: { value: fast },
		uDown: { value: down },
	};
	const material = new ShaderMaterial({
		...over,
		uniforms,
		vertexShader: vertex,
		fragmentShader: fragment,
	});
	const object = new Mesh(geometry, material);
	object.frustumCulled = false;
	return {
		object,
		/** By the seconds since the first of them flew, and how many of them there are, 0 to 1. */
		set(seconds: number, amount: number) {
			uniforms.uTime.value = seconds;
			uniforms.uAmount.value = amount;
		},
		dispose() {
			geometry.dispose();
			material.dispose();
		},
	};
}
