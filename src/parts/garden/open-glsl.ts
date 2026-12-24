import { bounceGlsl } from "../crags/glsl";
import { rockNoiseGlsl } from "../rocks/glsl";
import { cobblesGlsl } from "../woodland/floor";

/** Shrubs under the shears (./hedges.ts): their leaves in so many skins over the twigs, each a little further out. */
export const leaves = { layers: 5, high: 0.075 } as const;
const f = (n: number) => n.toFixed(4);

export const clippedVertex = /* glsl */ `
attribute vec3 aAt;
varying vec3 vAt;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vTip;
void main() {
	vTip = 1.0 - float(gl_InstanceID) / ${f(leaves.layers)};
	vec4 world = modelMatrix * vec4(position + normal * vTip * ${f(leaves.high)}, 1.0);
	vAt = aAt;
	vWorld = world.xyz;
	vNormal = normal;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const clippedFragment = (light: string) => /* glsl */ `
${light}
${rockNoiseGlsl}
${bounceGlsl}
varying vec3 vAt;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vTip;
/** Which shrub it is: 0 to 1. */
uniform float uSort;
void main() {
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec2 seen = 1.0 - smoothstep(vec2(0.018, 0.008), vec2(0.06, 0.024), vec2(px));
	vec4 sprays = rockNoise(vAt * 13.0);
	vec4 single = rockNoise(vAt * 34.0 + 7.0);
	float tufts = 0.5 + 0.42 * sprays.x * seen.x + 0.36 * single.x * seen.y;
	float least = mix(0.18, 0.74, vTip) * (1.0 - 0.7 * uCover);
	float cover = vTip > 0.01 ? clamp((tufts - least) / max(fwidth(tufts), 1e-4) + 0.5, 0.0, 1.0) : 1.0;
	if (cover < 0.1) discard;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 lies = normalize(vNormal);
	vec3 n = normalize(lies + 0.5 * (sprays.yzw * seen.x + single.yzw * seen.y) * (1.0 - 0.6 * uCover));
	float broad = rockNoise(vAt * 0.9 + 3.0).x;
	vec3 dark = mix(vec3(0.085, 0.125, 0.055), vec3(0.1, 0.13, 0.05), uSort);
	vec3 pale = mix(vec3(0.21, 0.27, 0.115), vec3(0.27, 0.3, 0.12), uSort);
	float age = clamp(0.42 + 0.35 * broad + 0.35 * sprays.x * seen.x + 0.3 * single.x * seen.y, 0.0, 1.0);
	vec3 colour = mix(dark, pale, age);
	// New leaves come red on some, and go green.
	colour = mix(colour, vec3(0.25, 0.17, 0.1), 0.24 * smoothstep(0.5, 1.0, age + 0.12 * broad) * step(0.5, uSort));
	// Between the leaves it is dark, and darkest at the foot.
	float deep = clamp(0.35 + 0.65 * vTip + 0.5 * (tufts - 0.5), 0.0, 1.15);
	colour *= mix(mix(0.32, 1.12, deep), 1.0, 0.8 * uCover) * mix(0.62, 1.0, smoothstep(0.0, 0.5, vAt.y));
	float shade = shadowAt(vWorld, lies);
	vec3 lit = litWith(n, shade) + 0.6 * bounced(n);
	// (With the sun behind them the outermost ones shine.)
	lit += uSunColour * uSunStrength * 0.22 * vTip * pow(max(dot(-view, uSunDir), 0.0), 3.0) * (1.0 - shade * uShadowStrength);
	gl_FragColor = vec4(fogged(weathered(colour * lit, normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.35 * uCover)), view, lit, 0.9), dist, view), cover);
}
`;

/** Sand heaped up and patted smooth. */
export const heapVertex = /* glsl */ `
attribute vec3 aAt;
varying vec3 vAt;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vAt = aAt;
	vWorld = world.xyz;
	vNormal = normal;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const heapFragment = (light: string) => /* glsl */ `
${light}
${rockNoiseGlsl}
${bounceGlsl}
varying vec3 vAt;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 lies = normalize(vNormal);
	float grains = 1.0 - smoothstep(0.002, 0.012, px);
	vec4 pats = rockNoise(vAt * 3.1);
	vec3 colour = vec3(0.62, 0.61, 0.585) * (1.0 + 0.05 * pats.x + grains * (0.2 * rockNoise(vAt * 210.0).x + 0.12 * rockNoise(vAt * 95.0).x));
	colour *= mix(vec3(1.0), vec3(0.8, 0.785, 0.75), uWet);
	vec3 n = normalize(lies + 0.03 * pats.yzw + 0.05 * grains * rockNoise(vAt * 95.0).yzw);
	vec3 lit = litWith(n, shadowAt(vWorld, lies)) + 0.8 * bounced(n);
	lit *= mix(0.78, 1.0, smoothstep(0.0, 0.18, vAt.y));
	gl_FragColor = vec4(fogged(weathered(colour * lit, n, view, lit, 0.96), dist, view), 1.0);
}
`;

/** A brook or a pond by a court (./rim.ts). */
export const besideVertex = /* glsl */ `
attribute vec3 aAt;
attribute float aDeep;
varying vec2 vAt;
varying vec3 vWorld;
varying float vDeep;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vAt = aAt.xz;
	vWorld = world.xyz;
	vDeep = aDeep;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const besideFragment = (light: string) => /* glsl */ `
${light}
${cobblesGlsl}
uniform vec4 uCourt;
/** Metres a second that it runs. */
uniform float uRuns;
varying vec2 vAt;
varying vec3 vWorld;
varying float vDeep;
/** How high its ripples are there, drawn out the way it runs. */
float ripples(vec2 p) {
	float runs = min(abs(uRuns), 1.0);
	vec2 q = vec2((p.x - uRuns * uClock) * mix(1.0, 0.55, runs), p.y);
	float slow = noise2(q * 1.5 + uClock * vec2(0.04, 0.05));
	float quick = noise2(q * 4.3 - uClock * vec2(0.1, -0.07));
	return slow + 0.4 * quick + runs * 0.5 * noise2(q * vec2(3.0, 8.0));
}
void main() {
	if (vDeep < -0.98) discard;
	const vec3 level = vec3(0.0, 1.0, 0.0);
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	float shade = shadowAt(vWorld, level);
	vec3 all = litWith(level, shade);
	float deep = max(vDeep, 0.0);
	float covers = smoothstep(-0.05, 0.05, vDeep);
	float e = max(0.04, px);
	float here = ripples(vAt);
	vec2 lean = vec2(ripples(vAt + vec2(e, 0.0)), ripples(vAt + vec2(0.0, e))) - here;
	lean *= mix(0.007, 0.03, min(abs(uRuns) * 1.6, 1.0)) / e * (1.0 - smoothstep(0.05, 0.3, px));
	vec3 n = normalize(level - vec3(lean.x * uCourt.x + lean.y * uCourt.z, 0.0, lean.x * uCourt.y + lean.y * uCourt.w));
	float up = max(dot(n, view), 0.02);
	float through = exp(-deep * 2.6 / sqrt(1.0 - (1.0 - up * up) / 1.77));
	// Pebbles at its edge and on its bed, those that are wet darker.
	vec3 seen = vec3(0.0);
	if (through > 0.03 || covers < 1.0) {
		vec2 lies;
		vec4 stone = strewnStones(vAt, 0.11, px, 5.0, lies);
		vec3 pebbles = mix(vec3(0.17, 0.155, 0.125), mix(vec3(0.34, 0.345, 0.35), vec3(0.5, 0.48, 0.44), stone.y) * stone.x, max(lies.x, lies.y));
		pebbles *= mix(1.0, 0.62, max(uWet, smoothstep(-0.22, -0.02, vDeep)));
		seen = weathered(pebbles * all, level, view, all, 0.96 * (1.0 - covers));
	}
	vec3 back = reflect(-view, n);
	back.y = abs(back.y);
	// It throws back the wood behind it: trunks and crowns, and the sky between them and over them.
	// (By the way one looks: so they stand upright in it, and go by as one walks.)
	float across = dot(back.xz, uCourt.xy) / max(length(back.xz), 1e-3) * 9.0 + dot(cameraPosition.xz, uCourt.xy) * 0.4;
	float wood = 0.62 * smoothstep(0.42, 0.62, noise2(vec2(across, back.y * 5.0))) + 0.38 * smoothstep(0.35, 0.6, noise2(vec2(across * 3.1, back.y * 13.0 + 4.0)));
	wood *= 1.0 - smoothstep(0.24, 0.42, back.y);
	vec3 trees = mix(vec3(0.075, 0.1, 0.05), vec3(0.45, 0.47, 0.49), 0.7 * uCover) * all;
	vec3 mirrored = mix(skyAt(back), trees, wood);
	mirrored += uSunColour * uGlint * 5.0 * pow(max(dot(back, uSunDir), 0.0), 500.0) * (1.0 - shade * uShadowStrength);
	float thrown = 0.02 + 0.98 * pow(1.0 - up, 5.0);
	vec3 own = seen * through + vec3(0.115, 0.14, 0.095) * all * (1.0 - through);
	own = mix(own, mirrored, thrown);
	// Where it runs over stones by its banks it is white.
	float froth = min(abs(uRuns) * 1.5, 1.0) * smoothstep(0.4, 0.05, deep) * smoothstep(0.95, 1.2, here) * (1.0 - smoothstep(0.04, 0.2, px));
	own = mix(own, vec3(0.7) * all, 0.7 * froth);
	gl_FragColor = vec4(fogged(mix(seen, own, covers), dist, view), 1.0);
}
`;
