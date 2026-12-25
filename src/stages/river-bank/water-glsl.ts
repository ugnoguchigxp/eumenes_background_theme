/** The river's face: which way it goes, what it throws back, and what is seen through it. */
import { rainRings } from "../../parts/waters/rain-rings";

const ripples = /* glsl */ `
${rainRings}
/** One layer of ripples, longer across the stream than along it, \`size\` metres from one to the next. */
float rippled(vec2 p, vec2 way, float size) {
	vec2 q = vec2(dot(p, way), dot(p, vec2(-way.y, way.x)) * 0.62) / size;
	return noise2(q) + 0.5 * noise2(q * 2.1 + 7.3);
}
vec2 leanOf(vec2 p, vec2 way, float size) {
	float e = size * 0.22;
	float here = rippled(p, way, size);
	return vec2(rippled(p + vec2(e, 0.0), way, size) - here, rippled(p + vec2(0.0, e), way, size) - here) / e * size;
}
/**
 * How the face leans at \`p\`, the water going \`flow\` metres a second there. The ripples go along with it; as it is not
 * as fast everywhere they would be drawn out without end, so there are two sets, each made anew while only the other shows.
 */
vec2 leaning(vec2 p, vec2 flow, float px) {
	const float LASTS = 3.2;
	float speed = length(flow);
	vec2 way = flow / max(speed, 1e-3);
	// (Not all over at the same time.)
	float t = uClock / LASTS + noise2(p * 0.35);
	vec2 lean = vec2(0.0);
	vec2 seen = 1.0 - smoothstep(vec2(0.12, 0.03), vec2(0.5, 0.12), vec2(px));
	for (int k = 0; k < 2; k++) {
		float at = t + 0.5 * float(k);
		float age = fract(at);
		vec2 from = p - flow * (age - 0.5) * LASTS + 13.7 * mod(floor(at), 64.0) + 5.3 * float(k);
		float much = 1.0 - abs(2.0 * age - 1.0);
		if (seen.x > 0.0) lean += much * seen.x * 0.026 * leanOf(from, way, 0.62);
		if (seen.y > 0.0) lean += much * seen.y * 0.014 * leanOf(from * 1.03, way, 0.17);
	}
	// Smooth where it hardly goes, broken up where it is quick.
	lean *= mix(0.22, 1.0, smoothstep(0.05, 0.5, speed)) * (0.7 + 0.6 * noise2(p * 0.23 + 3.0));
	return lean;
}
/** How much of the light is thrown back by it, and does not go in, along a ray that rises by \`up\`. */
float thrownBack(float up) { return 0.02 + 0.98 * pow(1.0 - clamp(up, 0.0, 1.0), 5.0); }
/** What is left of each colour of what lies \`deep\` under it. */
vec3 clearTo(float deep, float up) { return exp(-deep * vec3(1.25, 0.8, 0.92) / sqrt(1.0 - (1.0 - up * up) / 1.77)); }
`;

export const waterVertex = /* glsl */ `
/** How deep it is, how fast it goes along x and z, and whether it is of the river far off. */
attribute vec4 aWater;
varying vec3 vWorld;
varying vec4 vWater;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vWater = aWater;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const waterFragment = (light: string) => /* glsl */ `
${light}
${ripples}
/** The bank and all on it as the water shows it, where that is in this picture, and how far that one goes to its sides. */
uniform sampler2D uMirror;
uniform mat4 uMirrored;
uniform vec2 uMirrorReach;
/** The ground near by: from where to where, along x and z. */
uniform vec4 uNearBy;
varying vec3 vWorld;
varying vec4 vWater;
void main() {
	if (vWater.w > 0.5 && all(greaterThan(vWorld.xz, uNearBy.xy)) && all(lessThan(vWorld.xz, uNearBy.zw))) discard;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec2 lean = leaning(vWorld.xz, vWater.yz, px) + rained(vWorld.xz, px);
	vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
	float up = max(dot(n, view), 0.02);
	vec3 back = reflect(-view, n);
	back.y = abs(back.y);
	vec4 clip = uMirrored * vec4(vWorld, 1.0);
	vec2 uv = clip.xy / clip.w;
	vec2 ahead = -normalize(view.xz + 1e-5);
	uv += uMirrorReach * vec2(dot(lean, vec2(-ahead.y, ahead.x)), -dot(lean, ahead));
	// Further off what it shows is drawn out up and down, by all the ripples in a pixel.
	float drawn = uMirrorReach.y * 0.011 * smoothstep(0.015, 0.16, px);
	vec4 seen = vec4(0.0);
	for (int k = 0; k < 4; k++)
		seen += 0.25 * texture2D(uMirror, clamp(uv + vec2(0.0, drawn * (float(k) - 1.5)), 0.002, 0.998));
	seen.rgb /= max(seen.a, 1e-3);
	vec3 mirrored = mix(skyAt(back), seen.rgb, seen.a);
	float shade = uShadowStrength * shadowAt(vWorld, vec3(0.0, 1.0, 0.0));
	mirrored += uSunColour * uGlint * (1.0 - shade) * (1.0 - seen.a) * 5.0 * pow(max(dot(back, uSunDir), 0.0), 700.0);
	float share = thrownBack(up);
	float deep = max(vWater.x, 0.0);
	vec3 through = clearTo(deep, up);
	vec3 murk = vec3(0.2, 0.27, 0.23) * (uSkyAmbient + uSunColour * uSunStrength * max(uSunDir.y, 0.0) * 0.8 * (1.0 - 0.85 * shade));
	// Over its last finger's breadth it is but wet ground.
	float edge = smoothstep(0.0, 0.03, vWater.x);
	vec3 own = mirrored * share + murk * (1.0 - share) * (1.0 - through);
	// Where it laps at the shingle there is a thread of light on it.
	float laps = smoothstep(0.0, 0.008, vWater.x) * smoothstep(0.03, 0.012, vWater.x + 0.012 * (noise2(vWorld.xz * 5.0 + uClock * 0.35) - 0.5));
	own += 0.12 * laps * (uSkyAmbient + 0.5 * uSunColour * uSunStrength * (1.0 - shade)) * (1.0 - smoothstep(9.0, 20.0, dist));
	float covers = 1.0 - (1.0 - share) * dot(through, vec3(0.3, 0.5, 0.2));
	gl_FragColor = vec4(mix(own, fogged(own / max(covers, 1e-3), dist, view) * covers, smoothstep(20.0, 40.0, dist)), covers) * edge;
}
`;
