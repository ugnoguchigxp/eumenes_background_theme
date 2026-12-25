/** The land far off under the open sky, its woods seen as a roof of crowns; and what the ground near by shares with it. */
import { mapped, noiseMapGlsl } from "../parts/climate/noise-map";
import { meadowGround } from "../parts/grass/glsl";
import { canopyGlsl } from "../parts/woodland/canopy";
import { lighting } from "./open-light";

/** The light, with where the scene's origin lies: at 0. */
export const placed = `uniform vec2 uBase;\n${lighting}`;

/** `aInfo`: metres from the path's edge or its middle, metres from the shore (less than 0 in the water), and how thick the woods are. */
export const groundVertex = /* glsl */ `
attribute vec3 aInfo;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vInfo;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vNormal = normal;
	vInfo = aInfo;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** The turf's patches, which its blades have too (../parts/grass/shaders.ts). */
export const patches = /* glsl */ `
float patchesAt(vec2 p) {
	return fbm2(p / 35.0);
}
`;
/** How far snow covers the ground at `p` that is `h` up and faces `up`: none lies where the water laps, `dry` metres from it. */
export const lies = /* glsl */ `
float snowyAt(vec2 p, float h, float up, float dry) {
	return snowAt(patchesAt(p), h) * smoothstep(0.35, 0.75, up + 0.1) * smoothstep(0.12, 0.55, dry + 0.5 * (noise2(p * 2.1) - 0.5));
}
/** The sky in wet ground, in puddles where it is trodden. */
vec3 wetted(vec3 colour, vec2 p, vec3 n, vec3 view, float snowy, float trodden) {
	float puddle = trodden * smoothstep(0.5, 0.62, fbm2(p * 1.1 + 2.0));
	float sheen = uWet * (1.0 - snowy) * pow(1.0 - max(dot(view, n), 0.0), 3.0) * (0.12 + 0.75 * puddle);
	return mix(colour, skyAt(reflect(-view, mix(n, vec3(0.0, 1.0, 0.0), puddle))) * 0.8, sheen);
}
`;

/** `verge`: metres from a path to where the meadow begins. `more`: what else there is of the land, over \`colour\` and \`n\`, at \`p\`. */
export const hillsFragment = (verge: number, more: string) => /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vInfo;
${placed}
${meadowGround(verge)}
${patches}
${noiseMapGlsl}
${mapped(`
${lies}
${canopyGlsl}
void main() {
	vec3 n = normalize(vNormal);
	vec3 toEye = cameraPosition - vWorld;
	float distance = length(toEye);
	vec3 view = toEye / distance;
	vec2 p = vWorld.xz;
	float mu = max(dot(view, n), 0.0);
	float rough = fbm2(p / 7.0);
	float wooded = smoothstep(0.35, 0.6, vInfo.z + 0.3 * (rough - 0.5));
	float pixel = max(fwidth(p.x), fwidth(p.y));
	Turf turf = meadowGround(p, patchesAt(p), noise2(p / 1.3), pixel, 0.0, mu, 9.0, distance);
	vec3 colour = turf.colour;
	if (wooded > 0.0) {
		Canopy crown = canopyAt(p, view.xz, mu, 0.0008 * distance, 0.0);
		// Cedars in their plantations, and the fresh green of the others between them.
		float broad = smoothstep(0.42, 0.6, fbm2((p + crown.middle) / 90.0) + 0.35 * (crown.own - 0.5) * crown.told);
		vec3 leaves = broadleaf(floor(crown.own * 97.0)) * vec3(0.82, 0.86, 0.68);
		// (Here and there a wild cherry is out.)
		leaves = mix(leaves, vec3(0.66, 0.57, 0.6), uBlossom * step(0.965, crown.own) * crown.told);
		vec3 roof = mix(uEvergreen * vec3(0.68, 0.84, 0.64), leaves, broad) * (1.0 + 0.4 * (crown.own - 0.5) * crown.told);
		roof *= mix(0.62, mix(0.2, 1.06, smoothstep(0.05, 1.0, crown.open)), crown.told) * (0.8 + 0.4 * fbm2(p / 60.0));
		colour = mix(colour, roof, wooded);
		n = normalize(mix(n, normalize(crown.n.xzy + 0.7 * (n - vec3(0.0, 1.0, 0.0))), wooded * crown.told));
	}
${more}
	// (On a wood's roof it lies in the crowns, and between them one sees the dark.)
	float snowy = snowyAt(p, vWorld.y, normalize(vNormal).y, vInfo.y);
	colour = mix(colour * (1.0 - 0.26 * uWet), snowColour, snowy * mix(1.0, 0.62, wooded));
	colour *= litWith(n, 0.0);
	gl_FragColor = vec4(fogged(colour, distance, view), 1.0);
}
`)}`;
