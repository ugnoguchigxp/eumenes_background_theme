import { common, groundNoise, landLight } from "../../parts/climate/glsl";
import { masonryGlsl } from "../../parts/masonry/glsl";
import { shadowGlsl, type ShadowMap } from "../../parts/sun-shadows";
import type { Stuff } from "./load";

/** So many metres of masonry are a vault's places on it from one end to the other (scripts/mont/pack.ts). */
const REACH = "64.0";
/** What is bent: its places are written down with it, along its courses and across them. */
const bent: readonly string[] = ["vault", "boards"];

/** The island from above its rock to its foot, a texel to 12 cm. */
export const islandShadowMap: ShadowMap = {
	size: 3072,
	half: 190,
	away: 420,
	far: 900,
	soft: 0.22,
	lift: 0.12,
	bias: 0.25,
};
/** Metres above the survey's nought: so high stands what water is left in the bay at low tide. */
export const WATER = 2;

export const islandVertex = (stuff: Stuff, inside: boolean) => /* glsl */ `
/** The file (scripts/mont/glb.ts) writes them in seven bits, and where the stones lie in twelve. */
const float LIGHT = 255.0 / 127.0;
const float STONES = 65535.0 / 4095.0;
attribute vec4 color;
varying vec3 vAt;
varying vec3 vN;
/** How much of the sky's light comes there, and of the lamps', the root of it; and which house it is of. */
varying float vHeld;
varying float vLamps;
varying float vLot;
${bent.includes(stuff) && inside ? "varying vec2 vBent;" : ""}
void main() {
	${bent.includes(stuff) && inside ? `vBent = (uv * STONES - 0.5) * ${REACH};` : ""}
	vec4 at = modelMatrix * vec4(position, 1.0);
	vAt = at.xyz;
	vN = normalize(normal);
	vec3 light = color.rgb * LIGHT;
	vHeld = light.r;
	vLot = light.g;
	vLamps = light.b;
	gl_Position = projectionMatrix * viewMatrix * at;
}
`;
/** The level sand from the net's edge out to the sky's, or the sea over the bay. */
export const levelVertex = (sea: boolean) => /* glsl */ `
uniform float uTide;
varying vec3 vAt;
varying vec3 vN;
varying float vHeld;
varying float vLamps;
varying float vLot;
void main() {
	vAt = ${sea ? "vec3(position.x, uTide, position.z)" : "position"};
	vN = vec3(0.0, 1.0, 0.0);
	vHeld = 1.0;
	vLamps = 0.0;
	vLot = 0.0;
	gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

/** Stone, wood or whatever: `p` is the place on the wall or the ground, `n` where it looks, `px` metres to a picture element. */
const looks = {
	land: /* glsl */ `
	float big = fbm2(p * 0.05 + 3.0);
	float mid = fbm2(p * 0.4);
	float slope = 1.0 - n.y;
	float off = length(vAt.xz - vec2(-25.0, 5.0));
	float rocky = smoothstep(7.0, 8.2, vAt.y + (mid - 0.5) * 1.2) * smoothstep(190.0, 170.0, off);
	// What the last tide left: the lower the sand, the wetter, and in the channels water.
	vec3 sand = vec3(0.0);
	vec3 ground = vec3(0.0);
	look.level = 1.0;
	if (rocky < 1.0 && trodden < 1.0) {
	sand = mix(vec3(0.415, 0.39, 0.345), vec3(0.365, 0.352, 0.322), smoothstep(0.35, 0.7, big));
	float wet = smoothstep(0.42, 0.62, fbm2(p * vec2(0.012, 0.02) + 2.0) + (4.4 - vAt.y) * 0.11);
	// (And where the sea stands, which ./tide.ts says: far off it cannot be told from the sand by how high it lies.)
	float over = vAt.y - (mid - 0.5) * 0.3;
	float sea = smoothstep(0.12, -0.12, over - uTide);
	wet = max(wet, smoothstep(0.7, 0.1, over - uTide));
	float water = max(sea, smoothstep(0.12, -0.12, over - ${WATER.toFixed(1)}) * smoothstep(1400.0, 1200.0, off));
	float ripple = distinct(0.55, px);
	if (ripple > 0.0) ripple *= smoothstep(0.35, 0.6, fbm2(p * 0.04 + 17.0));
	if (ripple > 0.0) ripple *= sin(dot(p, vec2(10.4, 4.6)) + noise2(p * 0.31) * 9.0 + noise2(p * 1.7) * 2.0);
	sand *= mix(1.0, 0.6, wet) * (1.0 + 0.045 * ripple) * (0.95 + 0.1 * mid);
	sand = mix(sand, mix(vec3(0.17, 0.18, 0.165), SILT, sea), water);
	// The meadows that the highest tides alone come to, and the mainland behind them.
	float edge = (fbm2(p * 0.006 + 9.0) - 0.5) * 500.0 + (mid - 0.5) * 12.0;
	float marsh = mix(
		smoothstep(5.3, 5.9, vAt.y + (mid - 0.5) * 0.7) * smoothstep(215.0, 270.0, off),
		smoothstep(650.0, 950.0, vAt.z + edge),
		smoothstep(1050.0, 1250.0, max(abs(vAt.x), abs(vAt.z)))
	);
	if (marsh > 0.0) {
	vec3 meadow = mix(vec3(0.25, 0.265, 0.17), vec3(0.345, 0.33, 0.225), fbm2(p * 0.021 + 5.0));
	meadow = mix(meadow, vec3(0.29, 0.245, 0.2), 0.5 * smoothstep(0.5, 0.75, big)) * (0.9 + 0.2 * mix(0.5, mid, distinct(2.5, px)));
	sand = mix(sand, meadow, marsh * (1.0 - sea));
	}
	look.shine = (1.0 - rocky) * (1.0 - trodden) * max(0.6 * wet * (1.0 - marsh), max(sea, water * (1.0 - marsh)));
	}
	if (rocky > 0.0 && trodden < 1.0) {
	Rock stone = rockAt(vAt, n, px);
	vec3 rock = mix(vec3(0.245, 0.24, 0.225), vec3(0.42, 0.405, 0.375), stone.pale);
	rock = mix(rock, vec3(0.4, 0.385, 0.3), 0.45 * smoothstep(0.55, 0.75, fbm2(vec2(p.x + p.y, vAt.y) * 0.35 + 9.0)));
	float tufts = distinct(0.33, px);
	vec3 grass = mix(vec3(0.23, 0.25, 0.165), vec3(0.31, 0.305, 0.215), mid) * (0.85 + 0.3 * (tufts > 0.0 ? mix(0.5, noise2(p * 3.0), tufts) : 0.5));
	// (Where the rock stands out nothing grows; in its hollows something always does.)
	float bare = smoothstep(0.17, 0.36, slope + (stone.stands - 0.5) * 0.3 + (mid - 0.5) * 0.12);
	ground = mix(grass, rock, bare);
	look.relief = rocky * (1.0 - bare) * noise2(p * 7.0) * 0.03 * distinct(0.14, px);
	n = normalize(n + stone.tilt * rocky * bare * (1.0 - trodden));
	}
	look.colour = mix(sand, ground, rocky);
	if (trodden > 0.0) {
		Masonry setts = paving(p, vec2(0.16, 0.13), px);
		look.colour = mix(look.colour, setts.colour, trodden);
		look.relief = mix(look.relief, setts.relief, trodden);
	}
`,
	// The tide over the sands, shallow and full of what it carries: hardly a wave comes so far in.
	sea: /* glsl */ `
	float waves = distinct(1.0, px);
	vec2 ripples = waves <= 0.0 ? vec2(0.0) : vec2(
		noise2(p * vec2(0.9, 1.7) + uClock * vec2(0.5, 0.3)) + 0.5 * noise2(p * 3.1 - uClock * vec2(0.7, -0.4)),
		noise2(p * vec2(1.6, 0.8) - uClock * vec2(0.2, 0.5) + 30.0) + 0.5 * noise2(p * 2.7 + uClock * vec2(0.3, 0.8) + 50.0)
	) - 0.75;
	n = normalize(vec3(ripples.x * 0.09 * waves, 1.0, ripples.y * 0.09 * waves));
	look.colour = SILT;
	look.shine = 1.0;
`,
	abbey: /* glsl */ `
	Masonry stone = aged(ashlar(p, vec2(0.95, 0.42), 0.014, px), p, 1.0 - abs(n.y), px);
	look.colour = stone.colour * mended;
	look.relief = stone.relief;
`,
	rubble: /* glsl */ `
	Masonry stone = aged(rubble(p, px), p, 1.0 - abs(n.y), px);
	look.colour = stone.colour * mix(vec3(0.87, 0.84, 0.79), vec3(1.06, 1.04, 1.0), own) * mended;
	look.relief = stone.relief;
`,
	// Lime over rubble; the older houses show their timber.
	plaster: /* glsl */ `
	vec3 c = mix(vec3(0.6, 0.575, 0.52), vec3(0.555, 0.53, 0.465), own) * (0.93 + 0.12 * fbm2(p * 0.7));
	vec2 q = vec2(fract(p.x / 0.62) * 0.62, fract(p.y / 2.75) * 2.75);
	float beam = max(step(q.x, 0.14), step(q.y, 0.2)) * step(0.45, own) * step(abs(n.y), 0.5);
	look.colour = mix(c, vec3(0.25, 0.21, 0.17), mix(0.28 * step(0.45, own), beam, distinct(0.6, px)));
	look.relief = beam * 0.02 * distinct(0.6, px);
`,
	slate: /* glsl */ `
	Masonry roof = aged(roofing(roofAt(n), 0.0, px), p, 0.3, px);
	look.colour = roof.colour * (0.94 + 0.14 * own);
	look.relief = roof.relief;
	look.shine = 0.1;
`,
	shingle: /* glsl */ `
	Masonry roof = aged(roofing(roofAt(n), 1.0, px), p, 0.3, px);
	look.colour = mix(roof.colour, roof.colour.ggg * vec3(1.02, 1.0, 0.95), 0.6 * own) * (0.9 + 0.2 * own);
	look.relief = roof.relief;
`,
	lead: /* glsl */ `
	float run = fbm2(vec2(p.x * 1.6, p.y * 0.4));
	look.colour = mix(vec3(0.34, 0.365, 0.355), vec3(0.265, 0.285, 0.28), run);
	look.shine = 0.08;
`,
	// Panes in the dark of a room; by night some of the village's are lit.
	opening: /* glsl */ `
	float lit = step(0.62, hash(vec3(floor(p / 1.3), floor(own * 97.0)))) * step(vAt.y, 38.0) * (INSIDE ? 0.0 : 1.0);
	float bars = max(smoothstep(0.43, 0.47, abs(fract(p.x / 0.42) - 0.5)), smoothstep(0.44, 0.475, abs(fract(p.y / 0.5) - 0.5)));
	look.colour = mix(vec3(0.036, 0.04, 0.044), vec3(0.2, 0.19, 0.17), 0.5 * bars * distinct(0.3, px));
	look.glow = vec3(1.0, 0.66, 0.34) * 0.58 * lit * uLit * mix(0.12, 1.0, uNight) * (1.0 - 0.8 * bars * distinct(0.3, px));
	look.shine = 0.35;
`,
	paved: /* glsl */ `
	Masonry stone = paving(p, vec2(0.8, 0.55), px);
	look.colour = stone.colour;
	look.relief = stone.relief;
`,
	garden: /* glsl */ `
	look.colour = mix(vec3(0.235, 0.28, 0.16), vec3(0.3, 0.32, 0.2), fbm2(p * 0.8)) * (0.9 + 0.2 * mix(0.5, noise2(p * 5.0), distinct(0.2, px)));
`,
	gold: /* glsl */ `
	look.colour = vec3(0.74, 0.58, 0.3);
	look.shine = 0.45;
`,
	// Oak laid across the way, gone grey.
	timber: /* glsl */ `
	float board = own > 0.5 ? 1.0 : floor(p.x / 0.14);
	// (Six millimetres between two boards: where that is less than a picture element, it is so much less dark.)
	float off = min(fract(p.x / 0.14), 1.0 - fract(p.x / 0.14)) * 0.14;
	float gap = own > 0.5 ? 0.0 : (1.0 - smoothstep(0.0, 0.003 + px, off)) * min(1.0, 0.006 / (px + 0.003)) * distinct(0.14, px);
	vec3 c = mix(vec3(0.42, 0.395, 0.355), vec3(0.355, 0.325, 0.285), mix(0.5, hash(vec3(board, 1.5, 2.0)), distinct(0.28, px)));
	c *= 1.0 + 0.2 * (noise2(vec2(p.x * 90.0, p.y * 3.0)) - 0.5) * distinct(0.011, px);
	look.colour = c * (1.0 - 0.55 * gap) * (0.94 + 0.12 * fbm2(p * 0.6));
	look.relief = -0.006 * gap;
`,
	asphalt: /* glsl */ `
	look.colour = vec3(0.35, 0.342, 0.325) * (0.94 + 0.12 * fbm2(p * 0.5)) * (1.0 + 0.3 * (noise2(p * 60.0) - 0.5) * distinct(0.02, px));
`,
	steel: /* glsl */ `
	look.colour = vec3(0.16, 0.165, 0.17);
	look.shine = 0.12;
`,
	// Small granite, worn round: the street.
	setts: /* glsl */ `
	Masonry stone = paving(p, vec2(0.17, 0.12), px);
	look.colour = stone.colour * vec3(0.92, 0.91, 0.9);
	look.relief = stone.relief;
	look.shine = 0.06;
`,
	// Doors, beams and shop fronts: oak gone dark, or painted as each house has it.
	wood: /* glsl */ `
	float grain = noise2(p * vec2(38.0, 3.0)) * distinct(0.03, px);
	vec3 oak = mix(vec3(0.19, 0.155, 0.12), vec3(0.265, 0.22, 0.17), fract(own * 7.0));
	vec3 paint = mix(mix(vec3(0.22, 0.27, 0.27), vec3(0.31, 0.19, 0.165), step(0.4, fract(own * 13.0))), vec3(0.27, 0.29, 0.22), step(0.75, fract(own * 13.0)));
	look.colour = mix(oak, paint, INSIDE ? 0.0 : step(0.55, fract(own * 3.0))) * (0.86 + 0.28 * grain);
	look.shine = 0.05;
`,
	lamp: /* glsl */ `
	look.colour = vec3(0.5, 0.48, 0.42);
	look.glow = vec3(1.0, 0.72, 0.42) * 1.7 * (INSIDE ? mix(0.7, 1.0, uNight) : uLit * mix(0.1, 1.0, uNight));
	look.shine = 0.2;
`,
	// Small panes in lead: they let the day in, and nothing of what is outside is seen through them.
	glass: /* glsl */ `
	vec2 q = vec2(p.x + p.y * 0.62, p.x - p.y * 0.62) / 0.15;
	vec2 cell = floor(q);
	vec2 off = abs(fract(q) - 0.5);
	float leads = smoothstep(0.44, 0.48, max(off.x, off.y)) * distinct(0.13, px);
	float tone = mix(0.5, hash(vec3(cell, 3.0)), distinct(0.26, px));
	float bars = smoothstep(0.478, 0.49, abs(fract(p.y / 0.62) - 0.5)) * distinct(0.3, px);
	vec3 pane = mix(vec3(0.8, 0.84, 0.82), vec3(0.93, 0.88, 0.76), tone) * (0.72 + 0.28 * hash(vec3(cell, 9.0)));
	look.colour = vec3(0.02);
	look.glow = pane * (uSkyAmbient * 1.3 + uSunColour * uSunStrength * 0.2) * (1.0 - 0.9 * max(leads, bars)) * (1.0 - 0.4 * uNight);
`,
	// Narrow boards along a round ceiling, laid close.
	boards: /* glsl */ `
	float board = floor(p.y / 0.19);
	float off = min(fract(p.y / 0.19), 1.0 - fract(p.y / 0.19)) * 0.19;
	float gap = (1.0 - smoothstep(0.0, 0.004 + px, off)) * min(1.0, 0.012 / (px + 0.006));
	vec3 c = mix(vec3(0.33, 0.265, 0.19), vec3(0.415, 0.34, 0.25), mix(0.5, hash(vec3(board, floor(p.x / 3.1 + board * 0.37), 2.0)), distinct(0.38, px)));
	c *= 1.0 + 0.16 * (noise2(vec2(p.x * 2.6, p.y * 60.0)) - 0.5) * distinct(0.02, px);
	look.colour = c * (1.0 - 0.6 * gap);
	look.relief = -0.006 * gap;
`,
	// The webs in small stones, and the ribs in long ones.
	vault: /* glsl */ `
	bool rib = own > 0.9;
	Masonry stone = ashlar(rib ? vec2(0.0, p.y) : p, rib ? vec2(0.0, 0.46) : vec2(0.42, 0.2), rib ? 0.007 : 0.012, px);
	stone = aged(stone, p, 0.35, px);
	look.colour = stone.colour * mended * (rib ? 1.03 : 1.0);
	look.relief = stone.relief * 0.8;
`,
	// Columns, a drum on a drum, and their capitals.
	shaft: /* glsl */ `
	Masonry stone = ashlar(vec2(0.0, vAt.y), vec2(0.0, 0.62), 0.005, px);
	look.colour = stone.colour * mended * (0.96 + 0.08 * fbm2(vAt.xz * 9.0 + vAt.y * 5.0));
	look.relief = stone.relief * 0.6;
`,
} as const satisfies Record<Stuff | "sea", string>;

/**
 * The granite where it comes to light: split into blocks, each of them lying its own way. How pale it is, how far it
 * stands out (0 to 1), and which way its face is tilted. It is looked up from the two sides that a face lies nearest
 * to, so that it is not drawn out on steep ones.
 */
const rockGlsl = /* glsl */ `
struct Rock { float pale; float stands; vec3 tilt; };
/** Blocks of about a metre by two thirds: a tone, and how the one at \`p\` is tilted along and across. */
vec3 blocksAt(vec2 p) {
	p = vec2(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34) * vec2(0.9, 1.5);
	vec2 cell = floor(p);
	vec3 sum = vec3(0.0);
	float all = 0.0;
	for (int j = -1; j <= 1; j++)
		for (int i = -1; i <= 1; i++) {
			vec2 c = cell + vec2(i, j);
			vec3 own = vec3(hash(vec3(c, 1.3)), hash(vec3(c, 2.7)), hash(vec3(c, 5.1)));
			vec2 off = p - c - 0.15 - 0.7 * own.xy;
			// (What lies nearest counts for nearly all: between two it goes over within a hand's breadth.)
			float share = exp(-14.0 * dot(off, off));
			sum += share * vec3(own.z, own.yx * 2.0 - 1.0);
			all += share;
		}
	return sum / all;
}
Rock rockAt(vec3 at, vec3 n, float px) {
	vec3 share = max(pow(abs(n), vec3(4.0)) - 0.04, 0.0);
	share /= share.x + share.y + share.z;
	float large = distinct(3.2, px);
	float small = distinct(0.8, px);
	Rock rock = Rock(0.0, 0.0, vec3(0.0));
	for (int k = 0; k < 3; k++) {
		if (share[k] <= 0.0) continue;
		vec2 p = k == 0 ? at.zy : k == 1 ? at.xz : at.xy;
		vec3 whole = large > 0.0 ? blocksAt(p * 0.42 + 3.0) * large : vec3(0.0);
		vec3 part = small > 0.0 ? blocksAt(p * 1.5) * small : vec3(0.0);
		float rough = distinct(0.12, px);
		float grain = rough > 0.0 ? (noise2(p * 9.0) - 0.5) * distinct(0.11, px) : 0.0;
		float lumps = rough > 0.0 ? (noise2(p * 8.0 + 50.0) - 0.5) * rough : 0.0;
		whole.x += 0.5 * (1.0 - large);
		part.x += 0.5 * (1.0 - small);
		vec2 tilt = 0.34 * whole.yz + 0.26 * part.yz + 0.35 * vec2(grain, lumps);
		rock.pale += share[k] * (0.5 * whole.x + 0.35 * part.x + 0.15 + 0.35 * grain);
		rock.stands += share[k] * whole.x;
		rock.tilt += share[k] * (k == 0 ? vec3(0.0, tilt.y, tilt.x) : k == 1 ? vec3(tilt.x, 0.0, tilt.y) : vec3(tilt, 0.0));
	}
	return rock;
}
`;
/** One stands in the open, on pale sand: the stone is as bright as the eye has it there. */
const EXPOSURE = "1.3";
/**
 * Pictures here are put together as they are shown, not as light is: a tenth of the light looks a third as bright, or as what
 * is outside is meant to be seen from far off, a fifth. (The file has the light's root by 2 there, and by 3 in the rooms.)
 */
export const LOOKS = { outside: 0.7, inside: 0.5 };
/** How bright a white wall is on which the lamps shine as an even sky would. */
export const LAMPS = "vec3(1.0, 0.78, 0.56)";

/** So much of what they give by night the lamps in the rooms give by day: hardly any day comes into the passages between them. */
export const BY_DAY = 0.7;

/** The bridge's boards lie across its way: metres along it and across. */
const alongTheBridge = /* glsl */ `
vec2 boards(vec3 at) { return vec2(dot(at.xz, vec2(0.58, 0.8146)), dot(at.xz, vec2(-0.8146, 0.58))); }
`;

/** What the island is made of, in the day's light: the sky's, as far as it comes there (\`vHeld\`), and the sun's, with its shadows. */
export const islandFragment = (
	stuff: keyof typeof looks,
	inside = false,
) => /* glsl */ `
#define INSIDE ${inside}
${common}
${groundNoise}
${shadowGlsl(islandShadowMap, 12)}
${landLight}
${masonryGlsl}
${stuff === "timber" ? alongTheBridge : stuff === "land" ? rockGlsl : ""}
varying vec3 vAt;
varying vec3 vN;
varying float vHeld;
varying float vLamps;
varying float vLot;
/** How many times what it is the eye, grown used to the shade, makes of the light there (./sight.ts). */
uniform float uUsed;
/** Metres above the survey's nought: so high the sea stands. */
uniform float uTide;
const vec3 SILT = vec3(0.21, 0.205, 0.175);
${bent.includes(stuff) && inside ? "varying vec2 vBent;" : ""}
/** Its colour, how far it stands out, how much of a mirror it is, whether that lies level, and its own light. */
struct Look { vec3 colour; float relief; float shine; float level; vec3 glow; };
/** Metres along a roof's eaves and up its slope. */
vec2 roofAt(vec3 n) {
	vec2 eaves = abs(n.x) > abs(n.z) ? vec2(vAt.z, 1.0) : vec2(vAt.x, 1.0);
	return vec2(eaves.x, vAt.y / max(sqrt(1.0 - n.y * n.y), 0.25));
}
/** In the shade the eye makes more of the light, but hardly more than there is in the open. */
float used(float light) {
	float much = light * uUsed;
	return min(much, 1.0 + ${inside ? 0.25 : 0.3} * (much - 1.0));
}
void main() {
	vec3 toEye = cameraPosition - vAt;
	float far = length(toEye);
	vec3 view = toEye / far;
	vec3 dx = dFdx(vAt);
	vec3 dy = dFdy(vAt);
	// (Seen aslant it is longer than wide: something between the two, or the ground would be bare from close by.)
	float px = pow(max(length(dx), length(dy)), 0.6) * pow(min(length(dx), length(dy)), 0.4);
	vec3 n = normalize(vN);
	${stuff === "land" ? "" : "if (dot(n, view) < 0.0) n = -n;"}
	// (Along x or z, whichever a wall lies nearer to: so no stone breaks where a round tower turns.)
	vec2 p = ${bent.includes(stuff) && inside ? "vBent" : stuff === "land" ? "vAt.xz" : stuff === "timber" ? "boards(vAt)" : "abs(n.y) > 0.7 ? vAt.xz : vec2(abs(n.x) > abs(n.z) ? vAt.z : vAt.x, vAt.y)"};
	float own = vLot;
	float trodden = smoothstep(0.35, 0.65, vLot);
	// Walls have been mended for nine hundred years: no two stretches are of one grey.
	float mended = 0.86 + 0.28 * fbm2(p * vec2(0.13, 0.21) + 40.0);
	Look look = Look(vec3(0.5), 0.0, 0.0, 0.0, vec3(0.0));
	${looks[stuff]}
	// (What looks away from the sun has none in its joints either.)
	float turned = smoothstep(-0.02, 0.12, dot(n, uSunDir));
	n = reliefNormal(n, dx, dy, dFdx(look.relief), dFdy(look.relief), 0.8);
	float held = used(pow(clamp(vHeld, 0.0, 1.0), ${(inside ? 3 * LOOKS.inside : 2 * LOOKS.outside).toFixed(2)}));
	float lamps = used(pow(clamp(vLamps, 0.0, 1.0), ${(inside ? 3 * LOOKS.inside : 2 * LOOKS.outside).toFixed(2)}));
	float direct = sunFacing(n) * turned * uSunStrength;
	vec3 onMap = onShadowMap(vAt);
	vec2 mapX = dFdx(onMap.xy);
	vec2 mapY = dFdy(onMap.xy);
	if (direct > 0.0) direct *= 1.0 - 0.96 * shadowThere(onMap, n, mapX, mapY) * uShadowStrength;
	vec3 light = mix(uGroundAmbient, uSkyAmbient, n.y * 0.5 + 0.5) * held
		+ uSunColour * direct
		// (What the sun throws back from one wall to the next, in a room or a narrow street.)
		+ uSunColour * (uSunStrength * held * ${inside ? "0.3" : "0.5 * (1.0 - 0.4 * vHeld)"});
	vec3 arrives = light + ${LAMPS} * (lamps * ${inside ? `mix(${BY_DAY}, 1.0, uNight)` : "uLit * uNight"});
	vec3 seen = (${inside ? "look.colour * arrives" : "weathered(look.colour * arrives, n, view, light, n.y)"} + look.glow) * ${EXPOSURE};
	if (look.shine > 0.0) {
		vec3 facing = mix(n, vec3(0.0, 1.0, 0.0), look.level);
		vec3 mirrored = reflect(-view, facing);
		mirrored.y = abs(mirrored.y) + 0.02;
		float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(view, facing), 0.0), 5.0);
		seen = mix(seen, skyAt(normalize(mirrored)) * ${inside ? "held" : "mix(1.0, held, 0.5)"}, clamp(look.shine * mix(0.25 + fresnel, fresnel, look.level), 0.0, 1.0));
	}
	gl_FragColor = vec4(${inside ? "seen" : "fogged(seen, far, view)"}, 1.0);
}
`;
