import { scale, smooth, type V } from "../algorithms/vector";
import { boxFragment } from "./kit/glsl";
import { spell } from "./kit/spell";
import { along, order, round } from "./kit/tools";
import { plans } from "./plans";

/** Water as one surface that runs together: how far it is from a place, and what is seen in it and through it. */
const fragment = /* glsl */ `
${boxFragment}
float together(float a, float b, float soft) {
	float h = max(soft - abs(a - b), 0.0) / soft;
	return min(a, b) - h * h * soft * 0.25;
}
/** How far a place is from the water; all in sizes of the spell. */
float off(vec3 p) {
	float wobble = 0.022 * sin(p.x * 17.0 + uSecond * 7.0) * sin(p.y * 15.0 - uSecond * 6.0) * sin(p.z * 16.0 + uSecond * 5.0);
	float o;
	if (uAfter <= 0.0) {
		vec3 q = p - uAt / uSize;
		o = length(q) - 0.21 * smoothstep(0.0, 0.9, uGather);
		for (int i = 0; i < 6; i++) {
			// Drops that run together to it, and that it leaves behind on its way.
			float k = float(i), turn = k * 2.4 + uSecond * (2.0 + 0.3 * k);
			float out_ = mix(0.5, 0.12, smoothstep(0.0, 1.0, uGather)) + 0.03 * sin(uSecond * 3.0 + k);
			vec3 c = out_ * vec3(cos(turn), sin(turn * 1.3 + k), sin(turn)) * (1.0 - uFly);
			c -= uFly * (uWay * (0.16 + 0.15 * k) + vec3(0.0, 0.03 * sin(k * 3.0 + uSecond * 9.0), 0.0));
			float wide = mix(0.05, 0.11 - 0.014 * k, min(uFly * 4.0, 1.0)) * smoothstep(0.0, 0.3, uGather);
			o = together(o, length(q - c) - wide, 0.12);
		}
		return o + wobble;
	}
	// It breaks on what it meets, and falls: tongues that are drawn out along the way they go.
	vec3 q = p - uTo / uSize;
	float t = uAfter;
	o = 10.0;
	if (t < 0.9) for (int i = 0; i < 12; i++) {
		float k = float(i), turn = k * 2.399;
		vec3 v = vec3(cos(turn) * (0.7 + 0.8 * vHash(vec2(k, 1.0))), 0.8 + 1.5 * vHash(vec2(k, 3.0)), sin(turn) * 0.9) + uWay * 0.5;
		vec3 e = q - v * t + vec3(0.0, 4.9 * t * t, 0.0);
		vec3 along = normalize(v - vec3(0.0, 9.8 * t, 0.0));
		float reach = 0.16 * min(t * 5.0, 1.0);
		e -= along * clamp(dot(e, along), -reach, reach);
		o = together(o, length(e) - (0.17 - 0.005 * k) * exp(-t * 1.7), 0.10);
	}
	return o + wobble * 0.6;
}
void main() {
	vec3 way = normalize(vPlace - cameraPosition);
	vec2 part = inBox(way) / uSize;
	vec3 eye = cameraPosition / uSize;
	float far = part.x, o = 1.0;
	for (int i = 0; i < 56; i++) {
		o = off(eye + way * far);
		if (o < 0.002 || far > part.y) break;
		far += o * 0.8;
	}
	if (far > part.y || o > 0.01) discard;
	vec3 p = eye + way * far;
	vec2 e = vec2(0.004, 0.0);
	vec3 n = normalize(vec3(off(p + e.xyy) - off(p - e.xyy), off(p + e.yxy) - off(p - e.yxy), off(p + e.yyx) - off(p - e.yyx)));
	vec3 bent = refract(way, n, 0.75);
	float deep = 0.0;
	for (int i = 0; i < 10; i++) {
		if (off(p + bent * (deep + 0.02)) > 0.0) break;
		deep += 0.03;
	}
	float mirrors = 0.03 + 0.97 * pow(1.0 - max(dot(-way, n), 0.0), 4.0);
	vec3 back = reflect(way, n);
	vec3 seen = mix(uSky * 0.6, uSky * 2.1, smoothstep(-0.3, 0.8, back.y));
	float glint = pow(max(dot(back, normalize(vec3(-0.3, 0.8, -0.5))), 0.0), 60.0);
	float cover = clamp(0.28 + deep * 1.6, 0.0, 0.62);
	vec3 shown = uSky * vec3(0.76, 0.96, 1.02) * cover * (1.0 - mirrors) + seen * mirrors + 0.9 * glint;
	// Light gathers at the far side of a drop.
	shown += uSky * 1.1 * pow(max(-n.y, 0.0), 3.0) * (1.0 - mirrors);
	gl_FragDepth = deepAt(p * uSize);
	gl_FragColor = vec4(min(shown, 1.0), clamp(cover * (1.0 - mirrors) + mirrors * 0.8 + glint, 0.0, 1.0));
}
`;

export const water = spell(plans.water, (tools) => {
	const { asked, size, foot, to, way, sky } = tools;
	tools.boxed(
		fragment,
		({ gather, fly, after, at }) => {
			if (after > 0.9) return;
			if (after > 0)
				return [
					[to[0] - 1.4 * size, foot[1], to[2] - 1.4 * size],
					[to[0] + 1.4 * size, to[1] + 0.9 * size, to[2] + 1.4 * size],
				];
			if (gather <= 0) return;
			return fly > 0
				? along(at, way, 0.4 * size, size)
				: round(at, 0.72 * size);
		},
		order.cloud,
	);
	tools.bits({
		many: Math.round(360 * asked.splash),
		since: ({ after }) => after,
		from: to,
		aside: 2.7 * size,
		up: 3.4 * size,
		falls: 9.8,
		wide: 0.022,
		lasts: 1.5,
		colour: scale([sky[0] * 1.2, sky[1] * 1.27, sky[2] * 1.28], 1) as V,
		glows: 0.35,
	});
	// The pool that it lies in, dark where the ground is wet and bright where the sky is seen in it.
	tools.stain(
		[0.02, 0.026, 0.03],
		1.5 * size,
		({ after }) => ({
			much: 0.55 * smooth(0.25, 0.7, after) * (1 - smooth(1.6, 2.2, after)),
			wide: 1.25 * size * smooth(0.2, 0.9, after),
		}),
		"much = smoothstep(wide, wide * 0.75, length(on) + 0.5 * (vFbm(vec3(on * 3.0, 2.0)) - 0.5));",
	);
	tools.stain(
		scale([sky[0], sky[1] * 1.12, sky[2] * 1.16], 1) as V,
		1.2 * size,
		({ after }) => ({
			much: 0.62 * smooth(0.35, 0.8, after) * (1 - smooth(1.6, 2.2, after)),
			wide: 0.95 * size * smooth(0.3, 1, after),
		}),
		/* glsl */ `float edge = length(on) + 0.35 * (vFbm(vec3(on * 2.6, 5.0)) - 0.5);
	much = smoothstep(wide, wide - 0.03, edge) * (0.62 + 0.38 * smoothstep(0.35, 0.7, vNoise(vec3(on * vec2(3.0, 9.0), uSecond * 1.4))));
	much += 0.5 * smoothstep(0.05, 0.0, abs(edge - wide + 0.05));`,
	);
});
