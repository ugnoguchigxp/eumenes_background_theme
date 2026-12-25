import {
	DoubleSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	PlaneGeometry,
} from "three";
import { add, mix, scale, smooth, type V } from "../algorithms/vector";
import { nowGlsl } from "./kit/glsl";
import { spell } from "./kit/spell";
import { along, geometryOf, order, round } from "./kit/tools";
import { plans } from "./plans";

/** Bands of light that wind up round whoever it comes to, and into how many pieces each is cut; and the motes with them. */
const BANDS = 9;
const PIECES = 44;
const MOTES = 150;
/** Seconds after the landing: whoever it is is hidden, all of it has drawn together, and it has opened again. */
const HIDES = plans.change.changes ?? 0;
const SMALL = HIDES + 0.6;
const OPENS = SMALL + 0.5;

/** How much light comes of each tone: at its edges, and where it is brightest. */
const tones: Record<"rose" | "gold", readonly [V, V]> = {
	rose: [
		[1.05, 0.4, 0.5],
		[2.3, 1.45, 1.25],
	],
	gold: [
		[1.05, 0.66, 0.26],
		[2.3, 1.8, 0.95],
	],
};
const f = (v: V) => `vec3(${v.map((n) => n.toFixed(3)).join(", ")})`;
const g = (n: number) => n.toFixed(3);

const shared = /* glsl */ `
${nowGlsl}
/** How far whoever it is is wrapped in, and how far all of it has then drawn together where what comes of them lies. */
float wrapped() { return smoothstep(0.0, ${g(HIDES * 0.92)}, uAfter); }
float together() { return smoothstep(${g(HIDES)}, ${g(SMALL)}, uAfter); }
/** It is as a bud is: how high all of it is then, and how far out it goes at each part of that, for the usual size. */
float budHigh(float opened) { return mix(2.25, 0.34 + 0.3 * opened, together()); }
float budWide(float high, float opened) {
	return (mix(0.62, 0.17, together()) + 0.2 * opened) * pow(max(sin(3.1416 * pow(clamp(high, 0.0, 1.0), 0.72)), 0.0), 0.62) + 0.02;
}
`;

/** Where a band is: round the hand, then behind it as it flies, then round whoever it comes to, from the feet up. */
const band = /* glsl */ `
${shared}
/** Which part of the bud's height it has come to so far along. */
float highOf(float t, vec3 own) { return uAfter * 1.15 - t * 0.5 - own.y * 0.6; }
vec3 bandAt(float t, vec3 own) {
	float turn = 6.283 * own.x + uSecond * 5.0;
	if (uAfter > 0.0) {
		float high = highOf(t, own), r = budWide(high, 0.0) * (1.03 + 0.16 * own.z) + 0.02;
		turn = 6.283 * own.x + high * 9.0;
		return mix(uFoot, uInto, together()) + uSize * vec3(cos(turn) * r, clamp(high, 0.0, 1.0) * budHigh(0.0), sin(turn) * r);
	}
	float goes = smoothstep(0.0, 0.3, uFly);
	vec3 side = normalize(vec3(-uWay.z, 0.0, uWay.x) + vec3(1e-5, 0.0, 0.0));
	turn -= t * 3.6;
	float r = (0.06 + 0.13 * own.y) * (0.3 + 0.7 * smoothstep(0.0, 0.8, uGather));
	vec3 rest = vec3(cos(turn), 1.4 * (own.z - 0.5), sin(turn)) * r;
	vec3 gone = (vec3(0.0, 1.0, 0.0) * cos(turn) + side * sin(turn)) * r * (1.0 - 0.5 * t) - uWay * t * 0.8 * goes;
	return uAt + uSize * mix(rest, gone, goes);
}
/** How much of it is seen so far along: nothing before it has come there, nor at the bud's top, nor once that has opened. */
float bandMuch(float t, vec3 own) {
	if (uAfter <= 0.0) return smoothstep(0.0, 0.8, uGather);
	float high = highOf(t, own);
	return smoothstep(0.0, 0.1, high) * smoothstep(0.93, 0.75, high) * leftOf(${g(SMALL - 0.1)}, ${g(OPENS)});
}
`;

const veil = (edge: V, bright: V) => /* glsl */ `
const vec3 EDGE = ${f(edge)};
const vec3 BRIGHT = ${f(bright)};
${shared.replace(nowGlsl, "")}
vec4 there(vec3 p) {
	vec3 light = vec3(0.0);
	float ball = length(p - uAt) / uSize;
	float held = smoothstep(0.0, 0.9, uGather) * leftOf(0.0, 0.15);
	light += EDGE * held * 0.02 / (ball * ball + 0.004) * smoothstep(0.5, 0.2, ball);
	if (uAfter <= 0.0) return vec4(light, 0.0);
	// A ring that runs out over the ground as it lands.
	vec3 low = (p - uFoot) / uSize;
	float out_ = 1.25 * (1.0 - exp(-uAfter * 3.0));
	light += EDGE * exp(-pow(abs(length(low.xz) - out_) / 0.05, 2.0)) * exp(-low.y * 14.0) * 5.0 * leftOf(0.4, 1.0);
	// What wraps them in is woven from the feet up, like a bud; once they are hidden it draws together, and then opens.
	float small = together(), open_ = smoothstep(${g(SMALL)}, ${g(OPENS)}, uAfter);
	vec3 middle = mix(uFoot, uInto, small);
	vec3 q = (p - middle) / uSize;
	float high = q.y / budHigh(open_);
	if (high < 0.0 || high > 1.0) return vec4(light, 0.0);
	float r = length(q.xz) / budWide(high, open_), turn = atan(q.z, q.x);
	float winds = turn - uSecond * 5.0 + high * 7.0;
	float front = mix(-0.35, 1.4, max(wrapped(), small)) + 0.13 * sin(turn * 2.0 - uSecond * 5.0);
	float here = smoothstep(front, front - 0.22, high) * mix(0.15, 1.0, wrapped()) * (1.0 - open_);
	float weave = pow(0.5 + 0.5 * sin(winds * 2.0 + 1.3 * vNoise(vec3(cos(turn), high * 3.0, sin(turn)) * 2.0)), 5.0);
	float fine = pow(0.5 + 0.5 * sin(winds * 5.0 - high * 9.0), 3.0);
	float thick = 22.0 * smoothstep(1.0, 0.62, r) * here * mix(0.3 + 0.7 * weave, 1.0, smoothstep(0.5, 1.0, wrapped()));
	// (Round it the air shines a little too.)
	light += EDGE * here * 0.5 * exp(-2.6 * max(r - 0.8, 0.0)) * smoothstep(2.4, 1.0, r);
	return vec4(light + thick * mix(EDGE, BRIGHT, min(1.0, weave + 0.35 * fine + 0.25 * small)), thick);
}
`;

export const change = spell(plans.change, (tools) => {
	const { asked, size, foot, into, way, chance } = tools;
	const [edge, bright] = tones[asked.tone];
	const [position, side, own, index] = [[], [], [], []] as number[][] as [
		number[],
		number[],
		number[],
		number[],
	];
	for (let k = 0; k < BANDS; k++) {
		const three = [(k + 0.6 * chance()) / BANDS, chance(), chance()];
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
	const seen = ({ gather, after }: { gather: number; after: number }) =>
		gather > 0 && after < OPENS;
	const uTone = { value: add(scale(edge, 0.55), [0.35, 0.3, 0.28]) };
	tools.mesh(
		geometryOf(position, index, { aSide: [1, side], aOwn: [3, own] }),
		{
			uniforms: { uTone },
			vertex: /* glsl */ `
attribute float aSide;
attribute vec3 aOwn;
varying vec3 vOn;
${band}
void main() {
	float t = position.x;
	vec4 here = viewMatrix * vec4(bandAt(t, aOwn), 1.0);
	vec2 way = (viewMatrix * vec4(bandAt(t + 0.02, aOwn), 1.0)).xy - here.xy;
	vOn = vec3(t, aSide, bandMuch(t, aOwn));
	float wide = 0.034 * mix(0.45, 1.0, step(0.0001, uAfter)) * (1.0 - 0.6 * together());
	here.xy += normalize(vec2(-way.y, way.x) + 1e-6) * aSide * uSize * wide * sin(3.1416 * pow(t, 0.55)) * (0.5 + aOwn.z);
	gl_Position = projectionMatrix * here;
}
`,
			fragment: /* glsl */ `
varying vec3 vOn;
uniform vec3 uTone;
void main() {
	float much = (1.0 - vOn.y * vOn.y) * smoothstep(0.0, 0.1, vOn.x) * smoothstep(1.0, 0.3, vOn.x) * vOn.z;
	if (much < 0.005) discard;
	gl_FragColor = vec4(min(uTone * 1.15, vec3(1.0)) * much, 0.45 * much);
}
`,
			at: order.bits,
			more: { side: DoubleSide },
			shown: seen,
		},
	);

	const mote = new PlaneGeometry(2, 2);
	const motes = new InstancedBufferGeometry();
	motes.setAttribute("position", mote.getAttribute("position"));
	motes.setIndex(mote.getIndex());
	const seeds = Float32Array.from({ length: MOTES * 4 }, chance);
	motes.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
	motes.instanceCount = MOTES;
	tools.mesh(motes, {
		uniforms: { uTone },
		vertex: /* glsl */ `
attribute vec4 aSeed;
varying vec2 vOn;
varying float vMuch;
${band}
void main() {
	float t = aSeed.x * 0.95;
	vec3 p = bandAt(t, aSeed.yzw);
	vec3 middle = uAfter > 0.0 ? mix(vec3(uFoot.x, p.y, uFoot.z), uInto, together()) : uAt;
	p = middle + (p - middle) * (0.95 + 0.55 * aSeed.w);
	// Each of them glimmers slowly, and at a time of its own.
	float glimmer = 0.6 + 0.4 * sin(uSecond * (3.0 + 3.0 * aSeed.z) + 40.0 * aSeed.w);
	vMuch = bandMuch(t, aSeed.yzw) * glimmer;
	vOn = position.xy;
	vec4 here = viewMatrix * vec4(p, 1.0);
	here.xy += position.xy * uSize * (0.009 + 0.02 * aSeed.w * aSeed.w);
	gl_Position = projectionMatrix * here;
}
`,
		fragment: /* glsl */ `
varying vec2 vOn;
varying float vMuch;
uniform vec3 uTone;
void main() {
	// (A small star of four rays.)
	vec2 a = abs(vOn);
	float much = smoothstep(1.0, 0.0, length(vOn)) * 0.5 + smoothstep(0.75, 0.0, sqrt(a.x) + sqrt(a.y) - 0.25);
	much = min(much, 1.0) * vMuch;
	if (much < 0.01) discard;
	gl_FragColor = vec4(min(uTone * 1.5 + 0.12, vec3(1.0)) * much, 0.3 * much);
}
`,
		at: order.bits,
		shown: seen,
	});

	tools.cloud(
		veil(edge, bright),
		44,
		({ gather, fly, after, at }) => {
			if (after > 0) {
				if (after > OPENS) return;
				const [a, b] = [foot, into];
				return [
					[
						Math.min(a[0], b[0]) - 1.3 * size,
						Math.min(a[1], b[1]),
						Math.min(a[2], b[2]) - 1.3 * size,
					],
					[
						Math.max(a[0], b[0]) + 1.3 * size,
						Math.max(a[1], b[1]) + 2.3 * size,
						Math.max(a[2], b[2]) + 1.3 * size,
					],
				];
			}
			if (gather <= 0) return;
			return fly > 0
				? along(at, way, 0.5 * size, 0.5 * size)
				: round(at, 0.5 * size);
		},
		0.45,
	);
	// It opens, and what is left of it rises and is gone.
	tools.bits({
		many: 90,
		since: ({ after }) => after - SMALL,
		from: add(into, [0, 0.12 * size, 0]),
		spread: 0.07 * size,
		aside: 0.8 * size,
		up: 1.05 * size,
		falls: 0.35,
		wide: 0.024,
		lasts: 1.1,
		colour: [0, 1, 2].map((i) => Math.min(1, 0.6 * edge[i]! + 0.35)) as never,
		glows: 1,
	});
	tools.gives(({ gather, after, at }) => {
		const together = smooth(HIDES, SMALL, after);
		const much =
			after > 0
				? 0.5 *
					smooth(0, HIDES, after) *
					(1 - 0.45 * together) *
					(1 - smooth(SMALL, OPENS + 0.3, after))
				: 0.2 * smooth(0, 0.9, gather);
		const body = add(foot, [0, 0.9 * size, 0]);
		const thing = add(into, [0, 0.25 * size, 0]);
		return {
			at:
				after > 0
					? ([0, 1, 2].map((i) =>
							mix(body[i]!, thing[i]!, together),
						) as never as V)
					: at,
			colour: scale(edge, much * size),
			dark: 0.5 * much,
		};
	});
});
