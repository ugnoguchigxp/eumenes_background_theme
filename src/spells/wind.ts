import {
	DoubleSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	PlaneGeometry,
} from "three";
import { nowGlsl } from "./kit/glsl";
import { spell } from "./kit/spell";
import { along, geometryOf, order, round, standing } from "./kit/tools";
import { plans } from "./plans";

/** Strands of the wind, and into how many pieces each is cut. */
const STRANDS = 16;
const PIECES = 40;
const LEAVES = 80;

/** Where a strand of it is: round the hand, then along its way, then round whoever it comes to, and up. */
const strand = /* glsl */ `
${nowGlsl}
vec3 strandAt(float t, vec3 own) {
	vec3 up = vec3(0.0, 1.0, 0.0);
	if (uAfter > 0.0) {
		float s = uAfter * 1.7 - t * 0.75 - own.y * 0.6;
		float turn = 6.283 * own.x + s * 6.5;
		float high = clamp(s * 1.25 + (own.z - 0.5) * 0.5, 0.0, 3.0);
		float r = 0.34 + 0.20 * high + 0.10 * own.z;
		return uFoot + uSize * vec3(cos(turn) * r, high + 0.10 * sin(turn), sin(turn) * r);
	}
	vec3 side = normalize(vec3(-uWay.z, 0.0, uWay.x) + vec3(1e-5, 0.0, 0.0));
	float goes = smoothstep(0.0, 0.3, uFly);
	float turn = 6.283 * own.x + uSecond * 9.0 - t * mix(3.4, 5.5, goes);
	float r = mix(0.10 + 0.26 * own.y, 0.09 + 0.17 * own.y, goes) * (0.4 + 0.6 * smoothstep(0.0, 0.8, uGather));
	vec3 rest = (vec3(cos(turn), 0.0, sin(turn)) * 1.2 * r) + up * (own.z - 0.5) * 0.5;
	vec3 gone = (up * cos(turn) + side * sin(turn)) * r * (1.0 - 0.5 * t) - uWay * (t * 1.1 * goes + 0.2 * (own.z - 0.5));
	return uAt + uSize * mix(rest, gone, goes);
}
`;

const whirl = /* glsl */ `
#define DUST (vec3(0.26, 0.26, 0.245) * (0.45 + uSky))
vec4 there(vec3 p) {
	if (uAfter > 0.0) {
		vec3 q = (p - uFoot) / uSize;
		vec2 middle = 0.07 * vec2(sin(q.y * 2.3 + uSecond * 3.0), cos(q.y * 1.9 + uSecond * 2.4)) * q.y;
		float r = length(q.xz - middle), ring = 0.30 + 0.17 * q.y + 0.35 * exp(-q.y * 5.0);
		if (abs(r - ring) > 0.22 && (q.y > 0.6 || r > 1.2)) return vec4(0.0);
		float turn = atan(q.z - middle.y, q.x - middle.x);
		float bands = 0.5 + 0.5 * sin(turn * 3.0 + q.y * 7.0 - uSecond * 12.0 + 1.5 * vNoise(q * 3.0));
		float n = vFbm(vec3(cos(turn - uSecond * 4.0) * 2.0, q.y * 3.0 - uSecond, sin(turn - uSecond * 4.0) * 2.0) * 1.8);
		float climbs = 2.6 * smoothstep(0.0, 0.6, uAfter);
		float much = 6.0 * exp(-pow(abs(r - ring) / 0.085, 2.0)) * (0.12 + 0.88 * smoothstep(0.35, 0.95, bands)) * smoothstep(0.25, 0.65, n) * smoothstep(climbs, climbs - 0.6, q.y);
		much += 2.4 * exp(-max(q.y, 0.0) * 7.0) * smoothstep(1.2, 0.4, r) * smoothstep(0.35, 0.7, n);
		much *= leftOf(1.1, 1.85);
		return vec4(DUST * much, much * 0.6);
	}
	vec3 q = (p - uAt) / uSize;
	vec3 side = normalize(vec3(-uWay.z, 0.0, uWay.x) + vec3(1e-5, 0.0, 0.0));
	float goes = smoothstep(0.0, 0.3, uFly), on = dot(q, uWay), behind = max(-on, 0.0);
	float r = mix(length(q.xz), length(q - uWay * on), goes);
	float ring = mix(0.13 + 0.18 * (q.y + 0.3), 0.2 * (1.0 - 0.6 * min(behind, 1.0)), goes);
	if (abs(r - ring) > 0.14) return vec4(0.0);
	float turn = mix(atan(q.z, q.x), atan(q.y, dot(q, side)), goes);
	float bands = 0.5 + 0.5 * sin(turn * 2.0 - mix(q.y, on, goes) * 11.0 - uSecond * 13.0);
	float much = exp(-pow(abs(r - ring) / 0.05, 2.0)) * smoothstep(0.3, 0.95, bands);
	much *= mix(smoothstep(0.42, 0.2, abs(q.y)), smoothstep(1.0, 0.0, behind) * smoothstep(0.18, 0.0, on), goes);
	much *= smoothstep(0.1, 0.9, uGather) * 5.0;
	return vec4(DUST * much, much * 0.6);
}
`;

export const wind = spell(plans.wind, (tools) => {
	const { asked, size, foot, way, chance } = tools;
	const [position, side, index] = [[], [], []] as number[][] as [
		number[],
		number[],
		number[],
	];
	const own: number[] = [];
	for (let k = 0; k < STRANDS; k++) {
		const three = [chance(), chance(), chance()];
		for (let i = 0; i <= PIECES; i++)
			for (const s of [-1, 1]) {
				position.push(i / PIECES, 0, 0);
				side.push(s);
				own.push(...three);
			}
		for (let i = 0; i < PIECES; i++) {
			const a = (k * (PIECES + 1) + i) * 2;
			index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
		}
	}
	const seen = ({ gather }: { gather: number }) => gather > 0;
	tools.mesh(
		geometryOf(position, index, { aSide: [1, side], aOwn: [3, own] }),
		{
			vertex: /* glsl */ `
attribute float aSide;
attribute vec3 aOwn;
varying vec3 vOn;
${strand}
void main() {
	float t = position.x;
	vec4 here = viewMatrix * vec4(strandAt(t, aOwn), 1.0);
	vec2 way = (viewMatrix * vec4(strandAt(t + 0.02, aOwn), 1.0)).xy - here.xy;
	float begun = smoothstep(0.0, 0.15, uAfter * 1.7 - t * 0.75 - aOwn.y * 0.6);
	float much = uAfter > 0.0 ? smoothstep(0.0, 0.12, uAfter) * leftOf(1.1, 1.8) * begun : smoothstep(0.0, 0.8, uGather);
	vOn = vec3(t, aSide, much);
	here.xy += normalize(vec2(-way.y, way.x) + 1e-6) * aSide * uSize * 0.036 * sin(3.1416 * pow(t, 0.6)) * (0.5 + aOwn.z);
	gl_Position = projectionMatrix * here;
}
`,
			fragment: /* glsl */ `
varying vec3 vOn;
uniform vec3 uSky;
void main() {
	float much = 0.55 * (1.0 - vOn.y * vOn.y) * smoothstep(0.0, 0.1, vOn.x) * smoothstep(1.0, 0.4, vOn.x) * vOn.z;
	if (much < 0.005) discard;
	gl_FragColor = vec4(uSky * 1.12 * much, much);
}
`,
			at: order.bits,
			more: { side: DoubleSide },
			shown: seen,
		},
	);

	const many = Math.round(LEAVES * asked.leaves);
	if (many) {
		const leaf = new PlaneGeometry(2, 1.1, 2, 1);
		const leaves = new InstancedBufferGeometry();
		leaves.setAttribute("position", leaf.getAttribute("position"));
		leaves.setIndex(leaf.getIndex());
		const seeds = Float32Array.from({ length: many * 4 }, chance);
		leaves.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
		leaves.instanceCount = many;
		tools.mesh(leaves, {
			vertex: /* glsl */ `
attribute vec4 aSeed;
varying vec2 vOn;
varying vec2 vOwn;
${strand}
void main() {
	vec3 p = strandAt(aSeed.x * 0.9, aSeed.yzw);
	vec3 middle = uAfter > 0.0 ? vec3(uFoot.x, p.y, uFoot.z) : uAt;
	p = middle + (p - middle) * (1.0 + 0.5 * aSeed.w);
	// It turns over and over as it goes.
	float a = uSecond * (5.0 + 6.0 * aSeed.x) + aSeed.y * 40.0, b = a * 0.7 + 1.0;
	vec2 on = vec2(position.x, position.y + 0.25 * position.x * position.x) * 0.5 * (0.05 + 0.045 * aSeed.w);
	vec2 turned = vec2(on.x * cos(a) - on.y * sin(a), on.x * sin(a) + on.y * cos(a));
	p += vec3(turned.x, turned.y * cos(b), turned.y * sin(b));
	vOn = position.xy / vec2(1.0, 0.55);
	vOwn = vec2(aSeed.w, uAfter > 0.0 ? leftOf(1.2, 1.85) : smoothstep(0.1, 0.8, uGather));
	gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,
			fragment: /* glsl */ `
varying vec2 vOn;
varying vec2 vOwn;
uniform vec3 uSky;
void main() {
	if (abs(vOn.y) > 1.0 - vOn.x * vOn.x || vOwn.y < 0.02) discard;
	vec3 colour = mix(vec3(0.42, 0.46, 0.30), vec3(0.55, 0.44, 0.27), step(0.6, vOwn.x)) * (0.35 + uSky);
	gl_FragColor = vec4(colour, 1.0) * vOwn.y;
}
`,
			at: order.bits,
			more: { side: DoubleSide },
			shown: seen,
		});
	}
	tools.cloud(whirl, 40, ({ gather, fly, after, at }) => {
		if (after > 0) return standing(foot, 1.3 * size, 2.7 * size);
		if (gather <= 0) return;
		return fly > 0 ? along(at, way, 0.42 * size, size) : round(at, 0.5 * size);
	});
});
