import { common, groundNoise, landLight } from "../../parts/climate/glsl";
import { mapped, noiseMapGlsl } from "../../parts/climate/noise-map";
import { weatheringGlsl } from "../../parts/crags/glsl";
import { meadowGround } from "../../parts/grass/glsl";
import { shadowGlsl, type ShadowMap } from "../../parts/sun-shadows";
import { canopyGlsl } from "../../parts/woodland/canopy";
import { cobblesGlsl, litterGlsl, mossGlsl } from "../../parts/woodland/floor";

/** The shadows of all that stands about the stone, the trees on the bank too: a texel to 2.1 cm. */
export const shadowMap: ShadowMap = {
	size: 2560,
	half: 27,
	away: 95,
	far: 195,
	soft: 0.05,
	lift: 0.03,
	bias: 0.02,
};
/** Metres from the path's middle to where its trodden edge ends and the meadow begins. */
export const VERGE = 0.7;
/** So many metres out each tree is there by itself; beyond, the hills show a wood from afar. */
export const WOODS = 165;

/** The light, the haze and the shadows, for what is lit by itself (../../parts). */
export const lighting = `${common}\n${groundNoise}\n${shadowGlsl(shadowMap)}\n${landLight}`;
/** For plants, too small for one to see how soft a shadow on them is. */
export const lightingPlants = `${common}\n${groundNoise}\n${shadowGlsl(shadowMap, 5)}\n${landLight}`;
/** The same as `lighting` with where the scene's origin lies: at 0. */
const placed = `uniform vec2 uBase;\n${lighting}`;
/** How rock here has weathered, with so much moss on it: dark and wet as far up as the water splashes. */
export const weathered = (moss: number) => /* glsl */ `
${placed}
#define lit litDry
${weatheringGlsl({ moss, turf: 0, tide: 0 })}
#undef lit
Rock splashed(Rock rock, vec3 world) {
	rock.colour *= mix(vec3(0.5, 0.51, 0.47), vec3(1.0), smoothstep(0.015, 0.075, world.y + 0.05 * (noise2(world.xz * 4.0) - 0.5) + 0.02 * (noise2(world.xz * 19.0) - 0.5)));
	return rock;
}
vec3 lit(Rock rock, vec3 world) { return litDry(splashed(rock, world), world); }
vec3 lit(Rock rock, vec3 world, vec3 grown) { return litDry(splashed(rock, world), world, grown); }
`;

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

/** The shingle along the water and on the river's bed, wet at its edge; and the sand and silt between. */
const shingle = /* glsl */ `
vec3 shingleAt(vec2 p, float covers, float dry, out vec2 tilt) {
	vec2 there;
	vec4 c = strewnStones(p, 0.19, covers, 61.0, there);
	vec2 there2;
	vec4 fine = strewnStones(p + 7.0, 0.075, covers, 83.0, there2);
	vec3 stone = mix(vec3(0.42, 0.415, 0.4), vec3(0.6, 0.57, 0.52), c.y) * c.x;
	stone = mix(stone, stone * vec3(1.06, 0.97, 0.87), step(0.7, fract(c.y * 7.3)));
	vec3 grit = mix(vec3(0.4, 0.38, 0.34), vec3(0.56, 0.53, 0.47), fine.y) * mix(0.8, fine.x, max(there2.x, there2.y));
	// Laid by the water in bands: here the larger ones, there hardly more than sand.
	float bands = smoothstep(0.3, 0.62, fbm2(vec2(dry * 1.3, p.x * 0.35) + 3.0));
	vec3 sand = vec3(0.52, 0.48, 0.41) * (0.86 + 0.22 * noise2(p * 23.0));
	vec3 between = mix(sand, grit, 0.35 + 0.65 * bands);
	float lies = max(there.x, there.y) * mix(0.25, 1.0, bands);
	tilt = mix(fine.zw * 0.4 * bands, c.zw * 0.7, lies);
	vec3 colour = mix(between, stone, lies);
	// Under the water it is brown with what grows on it.
	float under = smoothstep(0.0, -0.9, dry);
	colour = mix(colour, colour * vec3(0.72, 0.7, 0.52), under);
	// (It lies wet as far as the water laps.)
	return colour * mix(0.56, 1.0, smoothstep(0.02, 0.4, dry + 0.25 * (noise2(p * 2.6) - 0.5)));
}
`;
/** The earth of the path, trodden hard, with the grit that the rain has washed out of it. */
const trodden = /* glsl */ `
vec3 troddenAt(vec2 p, float covers, out vec2 tilt) {
	vec2 there;
	vec4 c = strewnStones(p + 31.0, 0.06, covers, 17.0, there);
	vec3 earth = mix(vec3(0.43, 0.385, 0.315), vec3(0.55, 0.5, 0.42), fbm2(p * 1.7)) * (0.86 + 0.2 * noise2(p * 13.0) + 0.1 * noise2(p * 47.0) * (1.0 - smoothstep(0.004, 0.03, covers)));
	float grit = max(there.x, there.y) * smoothstep(0.42, 0.66, fbm2(p * 2.3 + 5.0));
	tilt = c.zw * 0.4 * grit;
	return mix(earth, vec3(0.56, 0.54, 0.49) * c.x, 0.8 * grit);
}
`;
/** Light that the ripples gather on the bed. */
const caustics = /* glsl */ `
float gathered(vec2 p) {
	vec2 q = p * 3.1 - vec2(uClock * 0.42, 0.0);
	q += 0.5 * vec2(noise2(q * 0.8 + uClock * 0.21), noise2(q * 0.8 + 9.0 - uClock * 0.17));
	float a = abs(noise2(q) - 0.5);
	float b = abs(noise2(q * 1.7 + vec2(4.0, uClock * 0.3)) - 0.5);
	return smoothstep(0.13, 0.0, a) * 0.6 + smoothstep(0.12, 0.0, b) * 0.4;
}
`;

/** How far snow covers the ground at `p` that is `h` up and faces `up`: none lies where the water laps, `dry` metres from it. */
const lies = /* glsl */ `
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

/** `far`: the hills, whose woods are seen as a roof of crowns. */
export const groundFragment = (far: boolean) => /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
/** Metres from the path's middle and from the nearer shore (less than 0 in the water), and how thick the woods are. */
varying vec3 vInfo;
/** Where the grass is counted from (./index.ts). */
uniform vec2 uMeadow;
${placed}
${meadowGround(VERGE)}
/** The turf's patches, which its blades have too (../../parts/grass/shaders.ts). */
float patchesAt(vec2 p) {
	return fbm2(p / 35.0);
}
${noiseMapGlsl}
${mapped(`
${lies}
${far ? canopyGlsl : `${litterGlsl}\n${mossGlsl}\n${cobblesGlsl}\n${shingle}\n${trodden}\n${caustics}`}
${far ? farMain : nearMain}`)}`;

const nearMain = /* glsl */ `
void main() {
	vec3 n = normalize(vNormal);
	vec3 toEye = cameraPosition - vWorld;
	float distance = length(toEye);
	vec3 view = toEye / distance;
	vec2 p = vWorld.xz;
	float mu = max(dot(view, n), 0.0);
	float covers = 0.0007 * distance / max(mu, 0.03);
	float rough = fbm2(p / 0.7);
	float path = vInfo.x;
	float dry = vInfo.y;
	vec2 tilt = vec2(0.0);
	float shore = 1.0 - smoothstep(0.9, 2.0, dry + 1.5 * (rough - 0.5));
	float worn = (1.0 - smoothstep(0.24, 0.52, path + 0.34 * (rough - 0.5))) * smoothstep(0.9, 1.8, dry);
	float wooded = smoothstep(0.25, 0.7, vInfo.z + 0.5 * (rough - 0.5));
	vec3 colour = vec3(0.0);
	if (shore < 1.0) {
		float pixel = max(fwidth(p.x), fwidth(p.y));
		Turf turf = meadowGround(p, patchesAt(p), noise2(p / 1.3), pixel, wooded, mu, 9.0, length(p - uMeadow));
		colour = mix(turf.colour, grassFloor(turf.colour, p, covers), matSeen(covers));
		if (wooded > 0.0) {
			Litter lying = forestFloor(p, covers);
			float moss = smoothstep(0.5, 0.7, 0.7 * fbm2(p / 2.4 + 4.0) + 0.3 * fbm2(p * 2.6));
			colour = mix(colour, mix(lying.colour, mossColour(p, covers), 0.75 * moss), 0.85 * wooded);
			tilt = lying.tilt * wooded * (1.0 - moss);
		}
		if (worn > 0.0) {
			vec2 own;
			colour = mix(colour, troddenAt(p, covers, own), worn);
			tilt = mix(tilt, own, worn);
		}
	}
	if (shore > 0.0) {
		vec2 own;
		colour = mix(colour, shingleAt(p, covers, dry, own), shore);
		tilt = mix(tilt, own, shore);
	}
	// (Along the path it is trodden down.)
	float snowy = snowyAt(p, vWorld.y, normalize(vNormal).y, dry) * (1.0 - 0.6 * worn * smoothstep(0.35, 0.6, rough));
	colour = mix(colour * (1.0 - 0.3 * uWet), snowColour, snowy);
	n = normalize(n + vec3(tilt.x, 0.0, tilt.y) * (1.0 - 0.8 * snowy));
	float shade = shadowAt(vWorld, normalize(vNormal));
	vec3 light = litWith(n, shade);
	if (dry < 0.0) light += uSunColour * uSunStrength * (0.62 * gathered(p) - 0.16) * smoothstep(0.0, -0.25, dry) * smoothstep(-5.0, -1.0, dry) * (1.0 - shade * uShadowStrength) * smoothstep(0.1, 0.6, uSunDir.y);
	colour *= light;
	if (uWet > 0.0) colour = wetted(colour, p, normalize(vNormal), view, snowy, max(worn, 0.5 * shore));
	gl_FragColor = vec4(fogged(colour, distance, view), 1.0);
}
`;

const farMain = /* glsl */ `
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
	// (In the river's own bed far up.)
	colour = mix(colour, vec3(0.3, 0.3, 0.25), smoothstep(0.6, -0.4, vInfo.y));
	// (On a wood's roof it lies in the crowns, and between them one sees the dark.)
	float snowy = snowyAt(p, vWorld.y, normalize(vNormal).y, vInfo.y);
	colour = mix(colour * (1.0 - 0.26 * uWet), snowColour, snowy * mix(1.0, 0.62, wooded));
	colour *= litWith(n, 0.0);
	gl_FragColor = vec4(fogged(colour, distance, view), 1.0);
}
`;
