import type { V } from "../../algorithms/vector";

/** The light of a cloud of which so much shows where one does not see through it (`vExposed` is the other way round). */
const shownAs = (v: number) => -Math.log(1 - Math.min(0.98, v) ** 1.35);

/** What lies low over the ground where a spell has landed: dust that is stirred up, or cold mist. `colour`: as it is seen. */
export const lowGlsl = (
	colour: V,
	thick: number,
	/** How high it goes, for a spell of the usual size. */
	high: number,
	/** Seconds after the landing from which it goes, and when it has gone. */
	goes: readonly [number, number],
) => /* glsl */ `
vec4 there(vec3 p) {
	vec3 q = (p - uFoot) / uSize;
	float wide = 0.4 + 1.1 * (1.0 - exp(-uAfter * 2.2));
	float r = length(q.xz);
	if (r > wide) return vec4(0.0);
	float n = vFbm(vec3(q.x, q.y * 1.6, q.z) * 2.6 - vec3(uAfter * 0.3, 0.0, 0.0));
	float much = smoothstep(wide, wide * 0.3, r) * pow(clamp(1.0 - q.y / ${high.toFixed(2)}, 0.0, 1.0), 3.0) * smoothstep(0.3, 0.7, n);
	much *= smoothstep(0.0, 0.25, uAfter) * leftOf(${goes.map((n) => n.toFixed(2)).join(", ")});
	return vec4(vec3(${colour.map((n) => (thick * shownAs(n)).toFixed(3)).join(", ")}) * much, much * ${thick.toFixed(2)});
}
`;
/** How much before where most of it is it is drawn: somebody's feet are in it. */
export const LOW = 0.3;
