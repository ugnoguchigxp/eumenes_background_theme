import { smooth } from "../algorithms/vector";
import { spell } from "./kit/spell";
import { along, standing } from "./kit/tools";
import { plans } from "./plans";

const shadows = (bands: number) => /* glsl */ `
const vec3 TONE = vec3(0.30, 0.25, 0.36);
vec4 there(vec3 p) {
	if (uAfter > 0.0) {
		vec3 q = (p - uFoot) / uSize;
		float high = q.y, r = length(q.xz);
		float ring = 0.62 - 0.07 * high + 0.07 * sin(high * 5.0 - uSecond * 3.0);
		if (abs(r - ring) > 0.26 && high > 0.3) return vec4(0.0);
		float turn = atan(q.z, q.x);
		// Bands that wind up from the ground.
		float band = 0.5 + 0.5 * sin(turn * 4.0 + high * 4.2 - uSecond * 4.0 + 0.9 * sin(high * 3.1 + uSecond * 1.7) + 0.7 * sin(turn * 2.0 - uSecond));
		float wall = exp(-pow(abs(r - ring) / 0.10, 2.0)) * smoothstep(${(0.85 - 0.5 * bands).toFixed(3)}, 0.95, band);
		if (wall < 0.004 && (high > 0.3 || r > 1.4)) return vec4(0.0);
		float n = vFbm(vec3(q.x, q.y - uSecond * 0.9, q.z) * 4.0);
		float climbs = 2.3 * smoothstep(0.0, 0.7, uAfter);
		wall *= smoothstep(climbs, climbs - 0.7, high) * smoothstep(0.25, 0.6, n);
		float pool = exp(-high * high / 0.012) * smoothstep(1.35, 0.5, r / max(0.05, smoothstep(0.0, 0.35, uAfter))) * smoothstep(0.2, 0.6, n);
		return leftOf(1.3, 2.05) * vec4(TONE * wall * 0.9, wall * 26.0 + pool * 22.0);
	}
	vec3 q = (p - uAt) / uSize;
	float r = length(q) / (0.2 * smoothstep(0.0, 0.95, uGather) + 1e-4);
	float on = dot(q, uWay);
	if (r > 3.4 && on > 0.0) return vec4(0.0);
	float goes = smoothstep(0.0, 0.25, uFly);
	// It draws in what is round it, in arms that wind inwards.
	float turn = atan(q.y, on);
	float arms = 0.5 + 0.5 * sin(turn * 3.0 + 5.5 * log(r + 0.2) + uSecond * 5.0);
	float level = exp(-pow(abs(dot(q, normalize(vec3(-uWay.z, 1e-4, uWay.x)))) / (0.055 + 0.03 * r), 2.0));
	float wisp = arms * arms * level * smoothstep(3.4, 1.1, r) * smoothstep(0.9, 1.15, r);
	if (wisp > 0.003) wisp *= vFbm(q * 9.0 + uSecond);
	float behind = max(-on, 0.0);
	float trail = goes * smoothstep(1.3, 0.1, behind) * step(0.02, behind) * exp(-pow(length(q - uWay * on) / (0.12 * (1.0 - 0.5 * min(behind, 1.4))), 2.0));
	if (trail > 0.003) trail *= smoothstep(0.35, 0.7, vFbm(q * 5.0 + uWay * uSecond * 7.0));
	float thick = smoothstep(1.03, 0.93, r) * 60.0 + wisp * 11.0 * (1.0 - 0.6 * goes) + trail * 14.0;
	return vec4(TONE * (exp(-pow(abs(r - 1.06) / 0.075, 2.0)) * 5.5 + wisp + trail * 0.35), thick);
}
`;

export const dark = spell(plans.dark, (tools) => {
	const { asked, size, foot, to, way } = tools;
	tools.cloud(shadows(asked.bands), 30, ({ gather, fly, after, at }) => {
		if (after > 0) return standing(foot, 1.45 * size, 2.4 * size);
		return gather > 0
			? along(at, way, 0.6 * size, 1.2 * Math.min(1, 4 * fly) * size)
			: undefined;
	});
	tools.gives(({ gather, after, at }) => ({
		at: after > 0 ? to : at,
		colour: [0, 0, 0],
		dark:
			after > 0
				? 0.8 * (1 - smooth(1.2, 2.05, after))
				: 0.5 * smooth(0, 0.9, gather),
	}));
});
