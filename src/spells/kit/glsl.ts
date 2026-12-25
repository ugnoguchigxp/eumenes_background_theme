/** What the shaders of all spells share. */
import { fireColour } from "../../parts/vision/fire";
import { visionNoise } from "../../parts/vision/patterns";

/** How far a spell is, and where: the same values for all that is drawn of it. */
export const nowGlsl = /* glsl */ `
/** Seconds since it began. */
uniform float uSecond;
/** How far it has gathered and flown, 0 to 1; and how many seconds ago it landed. */
uniform float uGather;
uniform float uFly;
uniform float uAfter;
/** Where it is; where it lands, and the way there; the ground under that; and where what comes of it lies. */
uniform vec3 uAt;
uniform vec3 uTo;
uniform vec3 uWay;
uniform vec3 uFoot;
uniform vec3 uInto;
uniform vec3 uSky;
uniform float uSize;
/** What is left of it: 1 until so many seconds after it landed, and 0 at so many. */
float leftOf(float from, float to) {
	return 1.0 - smoothstep(from, to, uAfter);
}
`;
/**
 * How deep in the picture a place is: what is made up in a box is hidden by what stands before it, and hides what is
 * behind. The projection comes from the corners, for a fragment is not told of it.
 */
const deepVertex = /* glsl */ `
varying vec2 vDeep;
void sayDeep() {
	vDeep = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
}
`;
const deepFragment = /* glsl */ `
varying vec2 vDeep;
float deepAt(vec3 p) {
	float z = (viewMatrix * vec4(p, 1.0)).z;
	return clamp((vDeep.x * z + vDeep.y) / -z * 0.5 + 0.5, 0.0, 1.0);
}
`;
export const boxVertex = /* glsl */ `
varying vec3 vPlace;
${deepVertex}
void main() {
	sayDeep();
	vec4 at = modelMatrix * vec4(position, 1.0);
	vPlace = at.xyz;
	gl_Position = projectionMatrix * viewMatrix * at;
}
`;
/** The part of a line of sight that lies in the box. */
export const boxFragment = /* glsl */ `
varying vec3 vPlace;
uniform vec3 uLow;
uniform vec3 uHigh;
${visionNoise}
${deepFragment}
${nowGlsl}
vec2 inBox(vec3 way) {
	vec3 a = (uLow - cameraPosition) / way, b = (uHigh - cameraPosition) / way;
	vec3 low = min(a, b), high = max(a, b);
	return vec2(max(max(low.x, max(low.y, low.z)), 0.0), min(high.x, min(high.y, high.z)));
}
`;

/**
 * What has no surface, such as flames and dust: the box is gone through in so many steps, and all that is met is summed up.
 * \`body\` has \`vec4 there(vec3 p)\`: the light that comes from a place, and how thick it is there, for a way as long as
 * the spell is large. It is taken to be where most of it is;
 * once it has landed so much `before` that, for somebody stands in the middle of it, and part of them would be seen as if
 * before it.
 */
export const cloudFragment = (
	body: string,
	steps: number,
	before = 0,
) => /* glsl */ `
${boxFragment}
${fireColour}
${body}
void main() {
	vec3 way = normalize(vPlace - cameraPosition);
	vec2 part = inBox(way);
	if (part.y <= part.x) discard;
	float on = (part.y - part.x) / ${steps.toFixed(1)};
	// (Each line begins a little elsewhere: else the steps would show as sheets.)
	float far = part.x + on * vHash(gl_FragCoord.xy);
	float each = on / uSize;
	vec3 light = vec3(0.0);
	float open = 1.0, deep = 0.0, sum = 0.0;
	for (int i = 0; i < ${steps}; i++) {
		vec4 here = there(cameraPosition + way * far);
		float through = exp(-here.a * each);
		light += open * here.rgb * each;
		float weight = open * (1.0 - through + dot(here.rgb, vec3(0.3)) * each);
		deep += weight * far;
		sum += weight;
		open *= through;
		if (open < 0.02) break;
		far += on;
	}
	if (sum < 0.002) discard;
	vec3 shown = vExposed(light);
	float lies = deep / sum - (uAfter > 0.0 ? ${before.toFixed(2)} * uSize : 0.0);
	gl_FragDepth = deepAt(cameraPosition + way * max(lies, 0.1));
	// What gives light covers a little of what is behind it: by day it would else be washed out.
	float cover = max(1.0 - open, 0.65 * max(shown.r, max(shown.g, shown.b)));
	gl_FragColor = vec4(shown, cover);
}
`;

/** Has what lies on the ground come before it by a hair, at the same place of the picture. */
export const onGround = /* glsl */ `
vec4 onGround(vec3 p) {
	vec4 seen = viewMatrix * vec4(p, 1.0);
	seen.xyz *= 1.0 - 0.03 / max(length(seen.xyz), 0.1);
	return projectionMatrix * seen;
}
`;
export { visionNoise };
