import { add, scale, smooth, type V } from "../algorithms/vector";
import { spell } from "./kit/spell";
import { standing, round } from "./kit/tools";
import { plans } from "./plans";

const tones: Record<"warm" | "cool", V> = {
	warm: [1, 0.9, 0.7],
	cool: [0.8, 0.89, 1],
};
const f = (v: V) => `vec3(${v.map((n) => n.toFixed(3)).join(", ")})`;

const shaft = (tone: V) => /* glsl */ `
const vec3 TONE = ${f(tone)};
vec4 there(vec3 p) {
	vec3 light = vec3(0.0);
	float ball = length(p - uAt) / uSize;
	float held = smoothstep(0.0, 0.9, uGather) * leftOf(0.0, 0.12);
	light += TONE * held * 0.022 / (ball * ball + 0.004) * smoothstep(0.6, 0.3, ball);
	if (uAfter <= 0.0) return vec4(light, 0.0);
	vec3 q = (p - uFoot) / uSize;
	float r = length(q.xz), left = leftOf(1.4, 2.15);
	float wide = 0.62 * smoothstep(0.0, 0.22, uAfter);
	if (r > wide) return vec4(light, 0.0);
	// Rays that stand in it, and slowly go round.
	float turn = atan(q.z, q.x);
	float rays = 0.35 + 0.65 * smoothstep(0.35, 0.75, vNoise(vec3(cos(turn) * 2.6 + uSecond * 0.35, sin(turn) * 2.6, 3.0)));
	float beam = smoothstep(wide, wide * 0.25, r) * rays * smoothstep(3.4, 1.6, q.y) * left;
	light += TONE * beam * (0.85 + exp(-q.y * 2.4));
	// (It keeps a little of what is behind it back: before a bright wall it would not be seen.)
	return vec4(light, beam * 0.6);
}
`;

export const light = spell(plans.light, (tools) => {
	const { asked, size, foot, to } = tools;
	const tone = tones[asked.tone];
	tools.cloud(
		shaft(tone),
		36,
		({ gather, after, at }) => {
			if (after > 0) return standing(foot, 0.62 * size, 3.4 * size);
			return gather > 0 ? round(at, 0.6 * size) : undefined;
		},
		0.62,
	);
	// (Its ring lies on the ground, and not in the shaft: what is behind somebody would else take all of that with it.)
	tools.stain(
		tone,
		1.7 * size,
		({ after }) => ({
			much: 0.8 * smooth(0, 0.08, after) * (1 - smooth(0.4, 1, after)),
			wide: 1.5 * size * (1 - Math.exp(-3 * after)),
		}),
		"much = exp(-pow(abs(length(on) - wide) / (0.06 * uSize), 2.0));",
	);
	tools.bits({
		many: 60,
		since: ({ after }) => after,
		from: add(foot, [0, 0.6 * size, 0]),
		spread: 0.5 * size,
		aside: 0.75 * size,
		up: 1.1 * size,
		// (They rise.)
		falls: -0.5,
		wide: 0.013,
		lasts: 2,
		colour: tone,
		glows: 1,
	});
	tools.gives(({ gather, after, at }) => {
		const much =
			after > 0
				? 0.5 * smooth(0, 0.3, after) * (1 - smooth(1.4, 2.15, after))
				: 0.25 * smooth(0, 0.9, gather);
		return {
			at: after > 0 ? [to[0], foot[1] + 1.9 * size, to[2]] : at,
			colour: scale(tone, much * size),
			// (All round it seems darker to the eye.)
			dark: 0.7 * much,
		};
	});
});
