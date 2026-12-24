/**
 * The inside of an arch, drawn on a box as large as its opening that is turned inside out
 * (./shape-glsl.ts): so it is there from before it, from in it, and as one goes in. Needs `stonework`
 * and `inArch`, and of the box `vAt`, `vSize` and `vWorld`.
 */
export const vaulting = /* glsl */ `
/** The eye's place in the box. */
varying vec3 vEye;
/** Where one who looks there meets the stone: metres in from the mouth one looks into, and up along the wall and on round the arch. */
vec2 laidAt;
/** What share of the way from the eye to the box that is. */
float share;
/** Out of the stone, and from that mouth to the other, in the world. */
vec3 inwards;
vec3 onwards;
/** How much of the sun comes in there through the mouths. */
float sunIn;
/** Finds all these; false where one looks out through the other mouth, or on the ground. */
bool inVault() {
	vec3 ray = vAt - vEye;
	float w = vSize.x * 0.5;
	float spring = vSize.y - w;
	float way = ray.z < 0.0 ? -1.0 : 1.0;
	float deep = max(abs(ray.z), 1e-3 * length(ray));
	vec2 slope = ray.xy / deep;
	// (How far the eye is in already; before the mouth it is less than nought.)
	float past = vSize.z * 0.5 + way * vEye.z;
	laidAt = inArch(vEye.xy - slope * past, slope, w, spring);
	if (laidAt.x < max(past, 0.0) || laidAt.x > vSize.z || laidAt.y < 0.0) return false;
	share = (laidAt.x - past) / deep;
	vec3 at = vEye + ray * share;
	vec2 out_ = at.y < spring ? vec2(-sign(at.x), 0.0) : -normalize(vec2(at.x, at.y - spring));
	// How the box is turned in the world: as the same look is in both.
	vec3 rd = vWorld - cameraPosition;
	vec2 turn = vec2(dot(ray.xz, rd.xz), ray.x * rd.z - ray.z * rd.x) / max(dot(ray.xz, ray.xz), 1e-9);
	inwards = vec3(out_.x * turn.x, out_.y, out_.x * turn.y);
	onwards = way * vec3(-turn.y, 0.0, turn.x);
	vec3 sun = vec3(dot(uSunDir.xz, turn), uSunDir.y, uSunDir.z * turn.x - uSunDir.x * turn.y);
	float to = (vSize.z * 0.5 - sign(sun.z) * at.z) / max(abs(sun.z), 1e-3);
	sunIn = smoothstep(0.04, -0.04, opening(at.xy + sun.xy * to, w, -9.0, spring, true));
	return true;
}
`;
