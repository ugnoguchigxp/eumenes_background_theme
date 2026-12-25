import { add, scale, smooth } from "../algorithms/vector";
import { spell } from "./kit/spell";
import { along, round } from "./kit/tools";
import { plans } from "./plans";

/** How far the fire goes round where it has burst, for a spell of the usual size. */
const burst = (after: number) => 0.75 * (1 - Math.exp(-after * 5)) + 0.16;
const risen = (after: number) => 0.42 * after * after + 0.1 * after;

/**
 * Flames without a history: how hot it is at a place follows from the second alone, unlike the Flame vision's, which are
 * carried on from picture to picture (../parts/vision/fire.ts). Their colour is the same, that of glowing soot.
 */
const flames = (smoke: number) => /* glsl */ `
vec4 there(vec3 p) {
	if (uAfter > 0.0) {
		vec3 q = (p - uTo) / uSize;
		float grown = 0.75 * (1.0 - exp(-uAfter * 5.0)) + 0.16;
		q.y -= 0.42 * uAfter * uAfter + 0.1 * uAfter;
		float r = length(q * vec3(1.0, 0.9, 1.0)) / grown;
		if (r > 1.5) return vec4(0.0);
		vec3 w = q * 4.2 / (0.4 + grown) - vec3(0.0, uAfter * 1.6, 0.0);
		float full = 1.0 - r * r * 0.9 + (vFbm(w * 1.6 + 3.0) - 0.8) * 1.7;
		// (Nothing more would be seen of it there, whatever the finer grain is.)
		if (full < -1.02) return vec4(0.0);
		full += 0.65 * vNoise(w * 4.1 + 9.0);
		// (Smoke has no such fine grain as flames: only what is even of that is left.)
		float fine = leftOf(0.4, 0.75);
		full += 0.37 * (fine > 0.0 ? mix(0.5, vNoise(w * 9.0 + 5.0), fine) : 0.5);
		float heat = clamp(full * 1.35 - 0.15 - uAfter * 1.05, 0.0, 1.0);
		float smoke = ${smoke.toFixed(3)} * clamp(full * 1.5, 0.0, 1.0) * smoothstep(0.15, 0.6, uAfter) * leftOf(0.9, 1.75);
		vec3 light = vSoot(heat) * smoothstep(0.1, 0.4, heat) * 5.5 + vec3(0.088, 0.08, 0.08) * smoke;
		return vec4(light, smoothstep(0.2, 0.7, heat) * 6.0 + smoke * 4.4);
	}
	vec3 q = (p - uAt) / uSize;
	float grown = 0.17 * smoothstep(0.0, 0.9, uGather) + 1e-4;
	// In the hand its flames rise; as it flies they lie behind it.
	float goes = smoothstep(0.0, 0.25, uFly);
	float along = dot(q, uWay);
	float tail = clamp(mix(max(q.y, 0.0), max(-along, 0.0), goes) / mix(0.42, 1.15, goes), 0.0, 1.0);
	vec3 across = mix(vec3(q.x, 0.0, q.z), q - uWay * along, goes);
	vec3 stream = q * 6.5 + mix(vec3(0.0, -uSecond * 4.5, 0.0), uWay * uSecond * 11.0, goes);
	float wide = mix(length(q) / grown, length(across) / (grown * (1.0 - 0.75 * tail)), smoothstep(0.0, 0.25, tail));
	if (wide > 2.6) return vec4(0.0);
	float n = vFbm(stream) + 0.5 * vFbm(stream * 2.7 + 11.0) - 0.75;
	float heat = clamp(1.18 - 0.62 * wide * wide - 0.95 * tail + n * (0.55 + 1.5 * tail + 0.5 * wide), 0.0, 1.0);
	return vec4(vSoot(heat) * smoothstep(0.12, 0.4, heat) * 7.0, smoothstep(0.25, 0.7, heat) * 9.0);
}
`;

export const fire = spell(plans.fire, (tools) => {
	const { asked, size, to, way } = tools;
	tools.cloud(
		flames(asked.smoke),
		32,
		({ gather, fly, after, at }) => {
			if (after > 0)
				return round(
					add(to, [0, risen(after) * size, 0]),
					1.5 * burst(after) * size,
					1.6 * burst(after) * size,
				);
			if (gather <= 0) return;
			// (With its tail behind it.)
			return fly > 0
				? along(at, way, 0.36 * size, 1.2 * size)
				: round(at, 0.34 * size, 0.66 * size);
		},
		0.3,
	);
	tools.bits({
		many: 70,
		since: ({ after }) => after,
		from: to,
		aside: 3.2 * size,
		up: 3 * size,
		falls: 5,
		wide: 0.016,
		lasts: 1.3,
		colour: [1, 0.62, 0.26],
		glows: 1,
	});
	tools.stain(
		[0.03, 0.026, 0.024],
		size,
		({ after }) => ({
			much: 0.7 * smooth(0.1, 0.5, after) * (1 - smooth(1.2, 1.8, after)),
			wide: 0.75 * size,
		}),
		"much = smoothstep(wide, wide * 0.2, length(on) + 0.35 * (vFbm(vec3(on * 5.0, 1.0)) - 0.5));",
	);
	tools.gives(({ second, gather, after, at }) => {
		const flickers =
			1 + 0.05 * Math.sin(second * 23) + 0.03 * Math.sin(second * 37 + 1);
		const much =
			after > 0
				? 1.5 * Math.exp(-after * 2.6) + 0.35 * (1 - smooth(0.6, 1.5, after))
				: 0.5 * smooth(0, 0.9, gather);
		return {
			at: after > 0 ? add(to, [0, 0.1, 0]) : at,
			colour: scale([1, 0.62, 0.34], much * flickers * size),
			dark: 0,
		};
	});
});
