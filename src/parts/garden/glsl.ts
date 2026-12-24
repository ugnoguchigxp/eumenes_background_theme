import { cobblesGlsl, litterGlsl, mossGlsl } from "../woodland/floor";
import { bounceGlsl } from "../crags/glsl";
import { rainedGlsl } from "../works/glsl";
import { fallenGlsl } from "./fallen-glsl";
import { court, rake, veranda } from "./kinds";
import { patterns } from "./raking";
import { modelGlsl } from "./model-glsl";
import { SUNK } from "./models";

const f = (n: number) => n.toFixed(4);

/** `aAt`: `right`, up and `away` in the court's own axes (./kinds.ts). */
export const courtVertex = /* glsl */ `
attribute vec3 aAt;
varying vec2 vAt;
varying vec3 vWorld;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vAt = aAt.xz;
	vWorld = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** Of a pixel's width in furrows: a wave of one furrow is seen less by this much of its square, finer ones the more. */
const FADES = 3.3;

/**
 * Raked sand, its light looked up in the table of ./furrows.ts. Needs `common` and `landLight`; `uCourt`: `right` and
 * `away` over the land, x and z of each.
 */
const sandGlsl = /* glsl */ `
uniform sampler2D uIslands;
uniform highp sampler2DArray uFurrows;
uniform vec4 uCourt;
/**
 * How much of the sun, and of the sky, falls on what one sees of the furrows there, for what falls on level sand.
 * \`apart\`: metres from ridge to ridge; \`phase\`: furrows from the first one; \`way\`: how that changes over the court, a furrow's width long; \`into\`: the way
 * one looks; \`dx\`, \`dy\`: what a pixel covers of the court; \`calm\`: 0 to 1, how far something has levelled them;
 * \`level\`: the same as it is on the whole, from ridge to ridge.
 */
vec2 furrowed(float apart, float phase, vec2 way, vec3 into, vec2 dx, vec2 dy, float calm, out vec2 level) {
	vec2 over = vec2(dot(into.xz, uCourt.xy), dot(into.xz, uCourt.zw));
	float along = dot(over, way);
	// One looks from ridge to ridge the way they are counted, or they are counted the other way.
	float side = along < 0.0 ? -1.0 : 1.0;
	float look = max(-into.y, 0.0) / max(abs(along), 1e-4);
	float sun = side * dot(vec2(dot(uSunDir.xz, uCourt.xy), dot(uSunDir.xz, uCourt.zw)), way) / max(uSunDir.y, 0.015);
	vec2 at = vec2(0.5 + 0.5 * sun / (1.5 + abs(sun)), look / (0.5 + look));
	vec4 mean = textureLod(uFurrows, vec3(at, 0.0), 0.0);
	vec4 cosines = textureLod(uFurrows, vec3(at, 1.0), 0.0);
	vec4 sines = textureLod(uFurrows, vec3(at, 2.0), 0.0);
	vec4 finest = textureLod(uFurrows, vec3(at, 3.0), 0.0);
	vec2 wide = vec2(dot(way, dx), dot(way, dy)) / apart;
	const vec4 waves = vec4(1.0, 2.0, 3.0, 4.0);
	float fades = ${f(FADES)} * dot(wide, wide);
	vec4 seen = exp(-fades * waves * waves) * (1.0 - calm);
	vec2 last = exp(-fades * vec2(25.0, 36.0)) * (1.0 - calm);
	float turn = 6.2831853 * phase * side;
	vec4 turns = turn * waves;
	vec2 lastTurns = turn * vec2(5.0, 6.0);
	level = mix(mean.xy, vec2(1.0), calm);
	return level + vec2(
		dot(seen, cosines * cos(turns) + sines * sin(turns)) + dot(last, finest.xy * cos(lastTurns) + finest.zw * sin(lastTurns)),
		seen.x * (mean.z * cos(turn) + mean.w * sin(turn))
	);
}
`;

/** How a court's sand is raked (./raking.ts). */
const rakingGlsl = /* glsl */ `
/** Its pattern, metres from line to line, and its bands. */
uniform vec4 uRake;
uniform vec4 uSwell;
/** Where its waves begin, a scale's round or a square, and the rings, in metres. */
uniform vec4 uDrawn;
float swellAt(vec2 at) {
	return uSwell.x * sin(at.x * uSwell.y + uDrawn.x + 0.9 * sin(at.y * 0.42)) + uSwell.z * sin(at.x * uSwell.w + at.y * 0.6 + uDrawn.y);
}
/** Lines there: metres from the first of them, square to them all, and which way that grows, and how fast. */
struct Drawn { float far; vec2 way; };
Drawn aboutIt(vec2 off) {
	float far = max(length(off), 1e-3);
	return Drawn(far - uDrawn.z, off / far);
}
/** \`edge\`: metres to where others begin, which are \`next\`. */
Drawn drawnTo(vec2 at, out Drawn next, out float edge) {
	edge = 1e3;
	next = Drawn(0.0, vec2(0.0, 1.0));
	if (uRake.x == ${f(patterns.scales)}) {
		// Rounds behind rounds, each row half a round further off and set between the one before: the nearest hides the others.
		float wide = uDrawn.z;
		float row = ceil((at.y - wide) / (0.5 * wide)) - 1.0;
		Drawn own = next;
		bool found = false;
		bool behind = false;
		for (int k = 0; k < 6; k++) {
			float set = 0.5 * mod(row, 2.0);
			Drawn one = aboutIt(at - vec2((floor(at.x / (2.0 * wide) - set + 0.5) + set) * 2.0 * wide, row * 0.5 * wide));
			row += 1.0;
			if (one.far < 0.0) {
				if (found) {
					next = one;
					break;
				}
				own = one;
				found = true;
				// (Past its own rim lies the next one behind it.)
				behind = -one.far < edge;
				if (!behind) break;
				edge = -one.far;
			} else if (!found && one.far < edge) {
				edge = one.far;
				next = one;
			}
		}
		return own;
	}
	if (uRake.x == ${f(patterns.checks)}) {
		vec2 square = floor(at / uDrawn.z);
		vec2 off = at - square * uDrawn.z;
		vec2 rim = min(off, uDrawn.z - off);
		edge = min(rim.x, rim.y);
		// (One beside it, on whichever side: its lines go on from there.)
		vec2 beside = rim.x < rim.y ? vec2(off.x < rim.x + 1e-4 ? uDrawn.z : 0.0, off.y) : vec2(off.x, off.y < rim.y + 1e-4 ? uDrawn.z : 0.0);
		if (mod(square.x + square.y, 2.0) < 0.5) {
			next = Drawn(beside.x, vec2(1.0, 0.0));
			return Drawn(off.y, vec2(0.0, 1.0));
		}
		next = Drawn(beside.y, vec2(0.0, 1.0));
		return Drawn(off.x, vec2(1.0, 0.0));
	}
	const float e = 0.01;
	float swell = swellAt(at);
	return Drawn(at.y + swell, vec2(0.0, 1.0) + (vec2(swellAt(at + vec2(e, 0.0)), swellAt(at + vec2(0.0, e))) - swell) / e);
}
`;
const [NEAR, FAR] = court.sand;
/** In the `shade` the sky's light is blue: so much of that is made up for by what the sunlit walls and sand throw back. */
const warmed = (name: string, by: number) =>
	`mix(${name}, dot(${name}, vec3(0.3, 0.59, 0.11)) * vec3(1.02, 1.0, 0.97), ${f(by)} * shade)`;
/** Where the sky is not all `open`, light comes down through the leaves too: green, and from no one side. */
export const throughLeaves = (open: string) =>
	`vec3(0.94, 1.0, 0.7) * uSunColour * (uSunStrength * smoothstep(0.02, 0.25, uSunDir.y) * 0.6 * (1.0 - ${open}))`;
/** `light`: `common`, `groundNoise`, `shadowGlsl` and `landLight`. */
export const groundFragment = (light: string) => /* glsl */ `
${light}
${mossGlsl}
${cobblesGlsl}
${sandGlsl}
${rakingGlsl}
uniform float uSorts;
varying vec2 vAt;
varying vec3 vWorld;
void main() {
	const vec3 up = vec3(0.0, 1.0, 0.0);
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec2 dx = dFdx(vAt);
	vec2 dy = dFdy(vAt);
	float px = max(length(dx), length(dy));
	float shade = shadowAt(vWorld, up);
	vec2 at = (vAt - vec2(${f(-court.side)}, ${f(NEAR)})) / vec2(${f(2 * court.side)}, ${f(FAR - NEAR)});
	vec3 seen;
	// (Where all of a court is moss no sand shows at its edges.)
	bool raked = uSorts < 0.5 && all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0)));
	if (raked) {
		vec4 island = textureLod(uIslands, at, 0.0);
		float calm = 0.88 * uCover;
		// One draw of the rake after another: none quite as deep and as straight as the one before, whose last line it follows.
		Drawn beside;
		float meets;
		Drawn here = drawnTo(vAt - vec2(0.0, ${f(NEAR)}), beside, meets);
		float drawn = here.far;
		float close = length(here.way);
		vec2 way = here.way / close;
		float row = drawn / uRake.y;
		float draw = floor(row / ${f(rake.teeth)});
		float next = smoothstep(0.5, 1.0, row / ${f(rake.teeth)} - draw);
		float hand = mix(noise2(vec2(vAt.x * 0.45 + draw * 17.3, draw * 5.1)), noise2(vec2(vAt.x * 0.45 + (draw + 1.0) * 17.3, (draw + 1.0) * 5.1)), next) - 0.5;
		// Between two raked bands one is smoothed with a board, whose edges leave a little bank.
		float bank = 0.0;
		if (uRake.w > 0.0) {
			float across = fract(drawn / uRake.z);
			float in_ = min(across, uRake.w - across) * uRake.z;
			float soft = max(0.02, px);
			calm = max(calm, smoothstep(-soft, soft, in_));
			bank = (1.0 - smoothstep(0.0, 0.05 + px, abs(in_))) * (1.0 - smoothstep(0.03, 0.12, px)) * (1.0 - uCover);
		}
		vec2 level;
		vec2 rows = furrowed(uRake.y, row + 0.3 * hand, way, -view, dx * close, dy * close, calm, level);
		rows *= 1.0 - 0.16 * bank;
		if (meets < 0.5 * px) {
			// Where two lots of lines meet within a pixel it shows some of both.
			vec2 other;
			vec2 others = furrowed(uRake.y, beside.far / uRake.y, beside.way, -view, dx, dy, calm, other);
			float own = 0.5 + meets / px;
			rows = mix(others, rows, own);
			level = mix(other, level, own);
		}
		rows *= 1.0 + 0.09 * hand * (1.0 - calm) * (1.0 - smoothstep(0.1, 0.4, px));
		float edge = uDrawn.w - island.x;
		if (edge > -2.0 * px) {
			vec2 ringsLevel;
			vec2 rings = furrowed(uRake.y, island.x / uRake.y, normalize(island.yz + vec2(1e-5, 0.0)), -view, dx, dy, calm, ringsLevel);
			float ring = clamp(edge / px + 0.5, 0.0, 1.0);
			rows = mix(rows, rings, ring);
			level = mix(level, ringsLevel, ring);
		}
		float grains = 1.0 - smoothstep(0.002, 0.012, px);
		vec3 colour = vec3(0.61, 0.602, 0.578) * (0.95 + 0.1 * fbm2(vAt * 0.7));
		colour *= 1.0 + grains * (0.44 * (noise2(vAt * 310.0) - 0.5) + 0.3 * (noise2(vAt * 137.0) - 0.5)) + 0.16 * (noise2(vAt * 52.0) - 0.5) * (1.0 - smoothstep(0.008, 0.03, px));
		// (By night one's eye is for the lanterns: it is but pale.)
		colour *= 1.0 - 0.34 * uNight;
		// Wet, it goes darker than most things do, and yellower, and its troughs hold the water.
		colour *= mix(vec3(1.0), vec3(0.8, 0.785, 0.75), uWet);
		vec3 straight = uSunColour * (sunFacing(up) * uSunStrength * (1.0 - 0.92 * shade * uShadowStrength));
		vec3 rest = litWith(up, shade) - straight;
		rest = ${warmed("rest", 0.5)};
		// Beside the moss it lies in the lee of the bank.
		rest *= mix(0.7, 1.0, smoothstep(0.99, 1.1, island.w));
		/** The picture's finish presses what is bright together (../post.ts), by so much here: at noon the furrows would be lost in it. */
		vec3 even = colour * (rest * level.y + straight * level.x);
		float bright = max(max(even.r, max(even.g, even.b)) * 3.0 - 0.76, 0.0);
		float press = clamp(bright * bright, 1.0, 2.15);
		// (No furrow is so deep that the sky's light does not get in: none is black.)
		float deeper = press + 0.7 * uWet;
		// (In the shade light comes from all of the sky: there they show but softly.)
		vec3 light = rest * max(mix(level.y, rows.y, deeper * mix(0.9, 0.62, shade)), 0.45 * level.y) + straight * max(mix(level.x, rows.x, deeper), 0.0);
		seen = weathered(colour * light, up, view, light, 0.96);
	} else {
		// Round the sand, and under the eaves, where the rain falls, a channel is laid with stones; the rest is trodden earth.
		float aside = abs(vAt.x);
		float channel = step(${f(court.drain[0])}, vAt.y) * step(vAt.y, ${f(court.drain[1])}) * step(aside, ${f(court.wide / 2)});
		channel = max(channel, step(${f(court.drain[1])}, vAt.y) * step(vAt.y, ${f(court.deep)}) * step(aside, ${f(court.wide / 2)}));
		vec2 lies;
		vec4 stone = vec4(0.0);
		float there = 0.0;
		float under = 0.0;
		if (channel > 0.0) {
			// Two lots of them, the one in the gaps of the other.
			stone = strewnStones(vAt, 0.085, px, 3.0, lies);
			there = max(lies.x, lies.y);
			vec2 liesToo;
			vec4 others = strewnStones(vAt * 1.37 + 3.1, 0.085, px * 1.37, 11.0, liesToo);
			float too = max(liesToo.x, liesToo.y);
			under = too * (1.0 - there);
			stone = mix(others * vec4(0.72, 1.0, 1.0, 1.0), stone, there);
			there = max(there, too);
		}
		vec3 earth = mix(vec3(0.33, 0.29, 0.23), vec3(0.42, 0.37, 0.3), fbm2(vAt * 1.9)) * mix(1.0, 0.62, channel);
		vec3 colour = mix(earth, mix(vec3(0.3, 0.31, 0.32), vec3(0.45, 0.44, 0.42), stone.y) * stone.x, there);
		vec2 lean = stone.zw * there * mix(0.95, 0.5, under);
		vec3 n = normalize(up + vec3(lean.x * uCourt.x + lean.y * uCourt.z, 0.0, lean.x * uCourt.y + lean.y * uCourt.w));
		// Little light finds its way in under the boards.
		float open = mix(smoothstep(-0.2, 0.3, vAt.y), 1.0, smoothstep(-0.1, 0.4, aside - ${f(court.wide / 2 + veranda.past)}));
		vec3 light = litWith(n, max(shade, 1.0 - open)) * mix(0.12, 1.0, open);
		seen = weathered(colour * light, n, view, light, 0.9 * open);
	}
	gl_FragColor = vec4(fogged(seen, dist, view), 1.0);
}
`;

/**
 * Moss in a low bank: the ground between its tufts, and over that `layers` skins, each a little further out and with
 * fewer tufts that reach it. So its edge and its back are ragged, and one looks in between the tufts.
 */
export const moss = { layers: 6, high: 0.024 } as const;
/** How thick what the trees let fall lies there, 0 to 1. */
const LEAVES = 0.34;
/** Moss soaks up the rain, and does not shine as wet stone does: so far it looks as if it always faced one. */
const SOAKS = 0.72;
const tuftsGlsl = /* glsl */ `
/** How far its tufts, single ones, and cushions of them are told apart where a pixel covers \`px\` metres. */
vec3 tuftsSeen(float px) { return 1.0 - smoothstep(vec3(0.012, 0.004, 0.022), vec3(0.04, 0.013, 0.075), vec3(px)); }
/** How high the tufts are at p, 0 to 1. What is finer than the picture is but its mean. */
float tuftsAt(vec2 p, vec3 seen) {
	return 0.5 + seen.x * 0.62 * (noise2(p * 31.0) - 0.5) + seen.y * 0.5 * (noise2(p * 88.0 + 9.0) - 0.5) + seen.z * 0.3 * (noise2(p * 9.0 + 3.0) - 0.5);
}
/**
 * What is narrower than a pixel is long there is gone: seen aslant, a lawn of cushions would be all streaks from side to
 * side. So it is one soft cloth from a few steps off, lighter and darker by whole drifts.
 */
vec3 openMoss(vec2 p, float px) {
	vec3 told = 1.0 - smoothstep(vec3(0.006, 0.022, 0.09), vec3(0.03, 0.09, 0.3), vec3(px));
	float broad = 0.6 * noise2(p * 0.19 + 3.0) + 0.4 * noise2(p * 0.47 + 8.0) - 0.5;
	float tone = 0.4 + 0.62 * broad + 0.34 * told.z * (noise2(p * 1.3 + 5.0) - 0.5);
	tone += 0.55 * told.y * (0.6 * noise2(p * 6.3) + 0.4 * noise2(p * 14.0) - 0.5);
	tone += 0.55 * told.x * (0.6 * noise2(p * 38.0) + 0.4 * noise2(p * 91.0) - 0.5);
	vec3 colour = mix(vec3(0.17, 0.225, 0.085), vec3(0.385, 0.43, 0.165), clamp(tone, 0.0, 1.0));
	// (In the open it is duller than on a wood's floor.)
	colour = mix(vec3(dot(colour, vec3(0.3, 0.6, 0.1))), colour, 0.76);
	// Here and there it has gone dry.
	return mix(colour, vec3(0.36, 0.33, 0.2), 0.34 * smoothstep(0.5, 0.8, noise2(p * 0.55 + 20.0) + 0.25 * told.z * (noise2(p * 3.7) - 0.5)));
}
`;
export const bankVertex = /* glsl */ `
attribute vec3 aAt;
attribute vec4 aFloor;
varying float vOpen;
varying vec2 vAt;
varying float vUp;
varying vec3 vWorld;
varying vec3 vNormal;
/** 0 the ground, 1 the longest tufts' tips. */
varying float vTip;
void main() {
	// (From without inwards: what is hidden is not drawn.)
	vTip = 1.0 - float(gl_InstanceID) / ${f(moss.layers)};
	vec4 world = modelMatrix * vec4(position + normal * vTip * ${f(moss.high)}, 1.0);
	vAt = aAt.xz;
	vUp = aAt.y;
	vWorld = world.xyz;
	vNormal = normal;
	vOpen = aFloor.w;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const bankFragment = (light: string) => /* glsl */ `
${light}
${mossGlsl}
varying vec2 vAt;
varying float vUp;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vTip;
varying float vOpen;
uniform vec4 uCourt;
uniform sampler2D uIslands;
/** How much of it is of other sorts: 0 none, 1 where moss is all there is. */
uniform float uSorts;
${tuftsGlsl}
${fallenGlsl}
void main() {
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec3 seen = tuftsSeen(px);
	float tufts = tuftsAt(vAt, seen);
	// (Under snow one lot of tufts is as good as the other.)
	float least = mix(0.22, 0.8, vTip) * (1.0 - 0.8 * uCover);
	float cover = vTip > 0.01 ? clamp((tufts - least) / max(fwidth(tufts), 1e-4) + 0.5, 0.0, 1.0) : 1.0;
	if (cover < 0.1 && vTip < 0.99) discard;
	// (What has fallen lies on the longest tufts' tips: near by it hides what is between those.)
	vec4 leaf = fallen(vAt, px, ${f(LEAVES)} * step(uSorts, 0.99));
	if (vTip > 0.99) cover = max(cover, smoothstep(0.6, 1.0, leaf.a));
	if (cover < 0.1) discard;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 n = normalize(vNormal);
	vec3 colour = openMoss(vAt, px);
	if (uSorts > 0.0) {
		// Hair moss, tall and deep green, in broad drifts; and pale cushions of white moss, some alone and some together.
		float drift = fbm2(vAt * 0.42 + 11.0) + 0.16 * (noise2(vAt * 2.7) - 0.5) + 0.12 * (noise2(vAt * 7.9) - 0.5);
		float cushions = noise2(vAt * 1.4 + 31.0) * 0.6 + noise2(vAt * 3.6 + 5.0) * 0.4;
		// (Further off they are no more than a tone: seen aslant they would lie there in stripes.)
		float sorts = uSorts * mix(0.35, 1.0, 1.0 - smoothstep(0.012, 0.06, px));
		colour = mix(colour, colour * vec3(0.6, 0.74, 0.62), sorts * smoothstep(0.46, 0.6, drift));
		colour = mix(colour, vec3(0.36, 0.42, 0.28) * (0.8 + 0.4 * tufts), 0.75 * sorts * smoothstep(0.52, 0.62, cushions) * smoothstep(0.56, 0.42, drift));
	}
	// Little light gets down between the tufts, and least at its foot.
	float deep = clamp(0.5 * vTip + 0.9 * (tufts - 0.2), 0.0, 1.0);
	colour *= mix(mix(0.42, 1.22, deep), 1.0, uCover);
	colour = mix(colour, leaf.rgb, leaf.a);
	const float e = 0.006;
	vec2 slope = vec2(tuftsAt(vAt + vec2(e, 0.0), seen), tuftsAt(vAt + vec2(0.0, e), seen)) - tufts;
	n = normalize(n - 1.6 * (1.0 - 0.8 * uCover) * (slope.x * vec3(uCourt.x, 0.0, uCourt.y) + slope.y * vec3(uCourt.z, 0.0, uCourt.w)));
	float open = mix(0.6, 1.0, smoothstep(0.0, 0.05, vUp + 0.5 * vTip * ${f(moss.high)}));
	// Where a stone goes into it, it is dark.
	vec2 at = (vAt - vec2(${f(-court.side)}, ${f(NEAR)})) / vec2(${f(2 * court.side)}, ${f(FAR - NEAR)});
	open *= mix(0.55 + 0.25 * uCover, 1.0, smoothstep(-0.02, 0.16, textureLod(uIslands, at, 0.0).w));
	float shade = shadowAt(vWorld, normalize(vNormal));
	vec3 straight = uSunColour * (sunFacing(n) * uSunStrength * (1.0 - 0.92 * shade * uShadowStrength));
	vec3 rest = litWith(n, shade) - straight;
	vec3 light = (straight + ${warmed("rest", 0.3)} * vOpen + ${throughLeaves("vOpen")}) * open;
	light *= 1.0 + 0.35 * pow(1.0 - max(dot(view, normalize(vNormal)), 0.0), 3.0);
	gl_FragColor = vec4(fogged(weathered(colour * light, normalize(mix(mix(n, vec3(0.0, 1.0, 0.0), 0.6 * uCover), view, ${f(SOAKS)} * uWet)), view, light, 0.9), dist, view), cover);
}
`;

/** The garden's models, put together by ./things.ts. */
export const thingVertex = /* glsl */ `
attribute vec4 aPaint;
attribute vec4 aLook;
attribute vec3 aOwn;
attribute vec4 aThing;
varying vec4 vPaint;
varying vec4 vLook;
varying vec3 vOwn;
varying vec4 vThing;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vPaint = aPaint;
	vLook = aLook;
	vOwn = aOwn;
	vThing = aThing;
	vWorld = world.xyz;
	vNormal = normal;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** Moss climbs a stone so high from the ground, and further where it lies level. */
const CLIMBS = 0.34;
export const thingFragment = (light: string) => /* glsl */ `
${light}
uniform vec2 uBase;
${rainedGlsl}
${mossGlsl}
${bounceGlsl}
varying vec4 vPaint;
varying vec4 vLook;
varying vec3 vOwn;
varying vec4 vThing;
varying vec3 vWorld;
varying vec3 vNormal;
${modelGlsl}
void main() {
	vec3 across = dFdx(vWorld);
	vec3 along = dFdy(vWorld);
	float px = max(length(across), length(along));
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 n = normalize(vNormal);
	Made made = madeOf(int(vLook.x + 0.01), fract(vLook.x + 0.01), vPaint, vOwn, n, normalize(cross(across, along)), vThing.xy, vLook.y, px);
	vec3 colour = made.colour;
	/** How high it is there over the ground. */
	float high = vThing.z - ${f(SUNK)};
	// (By the stone's own places: they stay where they are if the court is moved.)
	vec3 at = made.at;
	float patchy = rockNoise(at * 2.6 + 5.0).x;
	float lumps = rockNoise(at * 11.0 + 11.0).x;
	// It is dark where a stone goes into the ground.
	float open = made.open * mix(0.5, 1.0, smoothstep(0.0, 0.2, high));
	if (made.moss * vThing.w > 0.0) {
		float fluff = rockNoise(at * 47.0).x * (1.0 - smoothstep(0.004, 0.03, px));
		float up = made.normal.y;
		float climbs = 1.0 - smoothstep(0.0, ${f(CLIMBS)}, high - 0.16 * max(up, 0.0) + 0.12 * patchy);
		float mossy = made.moss * vThing.w * smoothstep(0.35, 0.75, climbs * (0.75 + 0.35 * up) + 0.13 * smoothstep(0.4, 0.95, up) * (0.5 + patchy) + 0.2 * lumps + 0.12 * fluff);
		// (What has long lain in the shade is green on top, too.)
		mossy = max(mossy, clamp(vThing.w - 1.0, 0.0, 1.0) * smoothstep(0.28, 0.62, 0.55 * up + 0.5 * patchy + 0.2 * lumps + 0.12 * fluff));
		mossy = min(mossy, 0.85) * (1.0 - uCover);
		// (As on the ground: duller in the open, and dark between its tufts.)
		vec3 green = mix(mossDark, mossPale, clamp(0.12 + 0.3 * lumps + 0.25 * fluff + 0.1 * up, 0.0, 0.6));
		green = mix(vec3(dot(green, vec3(0.3, 0.6, 0.1))), green, 0.76) * mix(0.62, 1.05, clamp(0.5 + 0.5 * lumps + 0.4 * fluff, 0.0, 1.0));
		colour = mix(colour, green, mossy);
	}
	// Wet, a stone goes dark, and shines where one looks along it.
	colour *= 1.0 - 0.2 * uWet;
	vec3 lit = (litWith(made.normal, shadowAt(vWorld, n)) + bounced(made.normal)) * mix(0.3, 1.05, open);
	// Snow holds on in the hollows of a face that is none too steep, and drifts against its foot.
	vec3 lies = normalize(made.normal + vec3(0.0, uCover * (0.3 + 0.25 * lumps + 0.35 * patchy) * smoothstep(-0.05, 0.4, n.y), 0.0));
	vec3 seen = weathered(colour * lit, lies, view, lit, 0.8);
	float drift = uCover * vThing.w * (1.0 - smoothstep(0.05, 0.13, high + 0.05 * patchy + 0.03 * lumps));
	seen = mix(seen, vec3(0.88, 0.89, 0.92) * lit, 0.85 * drift);
	// By night a flame burns behind a pane of openwork.
	seen += made.glow * uNight * vec3(0.98, 0.66, 0.34);
	seen += lit * (made.gloss * 0.25 + 0.2 * uWet) * pow(1.0 - max(dot(view, made.normal), 0.0), 3.0);
	// (What grows no moss is no stone, or stands dry.)
	if (made.moss * vThing.w > 0.0) seen = rained(seen, vWorld.xz + uBase, n, view, px);
	gl_FragColor = vec4(fogged(seen, dist, view), 1.0);
}
`;

/**
 * The ground between the halls and beside a path: moss, and where that is thin what falls from the trees; and what is
 * strewn or trodden there (`Floor` in ./banks.ts).
 */
export const landVertex = /* glsl */ `
uniform vec2 uBase;
attribute vec4 aFloor;
varying vec3 vWorld;
varying vec2 vPlace;
varying vec3 vNormal;
varying vec4 vFloor;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vPlace = world.xz + uBase;
	vNormal = normal;
	vFloor = aFloor;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
/** A river's pebbles, a thumb to a fist across. */
const PEBBLE = 0.062;
export const landFragment = (light: string) => /* glsl */ `
${light}
${mossGlsl}
${litterGlsl}
${cobblesGlsl}
${tuftsGlsl}
${fallenGlsl}
varying vec3 vWorld;
varying vec2 vPlace;
varying vec3 vNormal;
varying vec4 vFloor;
/** The bamboo's leaves, fallen: narrow, pale as straw, lying all ways over one another on dark soil. */
Litter strawFloor(vec2 p, float px) {
	vec3 colour = mix(vec3(0.24, 0.195, 0.14), vec3(0.32, 0.265, 0.19), fbm2(p * 2.7));
	vec2 tilt = vec2(0.0);
	float seen = 1.0 - smoothstep(0.008, 0.045, px);
	vec3 mean = mix(vec3(0.46, 0.39, 0.275), vec3(0.59, 0.515, 0.38), fbm2(p * 0.9)) * (0.84 + 0.3 * noise2(p * 7.0) * (1.0 - smoothstep(0.05, 0.2, px)));
	colour = mix(mean, colour, seen);
	if (seen > 0.0)
		for (int layer = 0; layer < 4; layer++) {
			const float size = 0.11;
			vec2 q = p / size + float(layer) * vec2(0.37, 0.61);
			vec2 from = floor(q - 0.5);
			for (int i = 0; i < 4; i++) {
				vec2 id = from + vec2(i % 2, i / 2);
				vec3 key = vec3(id, 31.0 + float(layer) * 17.0);
				float turn = 6.2832 * hash(key + 1.3);
				vec2 at = (q - id - 0.5 - 0.5 * (vec2(hash(key + 3.1), hash(key + 5.7)) - 0.5)) * size;
				at = vec2(at.x * cos(turn) + at.y * sin(turn), at.y * cos(turn) - at.x * sin(turn));
				float v = at.y / size + 0.5;
				if (v <= 0.0 || v >= 1.0) continue;
				float within = 0.0092 * pow(v, 0.4) * (1.0 - v) * 1.9 - abs(at.x);
				float cover = clamp(within / max(px, 0.0006) + 0.5, 0.0, 1.0) * seen;
				if (cover <= 0.0) continue;
				float tone = hash(key + 9.3);
				vec3 own = mix(vec3(0.52, 0.43, 0.29), vec3(0.72, 0.645, 0.49), tone) * (0.7 + 0.1 * float(layer));
				colour = mix(colour, own, cover);
				tilt = mix(tilt, 0.4 * (vec2(hash(key + 21.0), hash(key + 23.0)) - 0.5), cover);
			}
		}
	return Litter(colour, tilt);
}
/** Gravel laid deep: rounded, grey and pale, the lower ones dark between the upper ones; or \`white\`, and finer. */
Litter gravelFloor(vec2 p, float px, float white) {
	float finer = mix(1.0, 1.2, white);
	p *= finer;
	px *= finer;
	vec2 lies;
	vec4 stone = strewnStones(p, ${f(PEBBLE)}, px, 3.0, lies);
	vec2 liesToo;
	vec4 others = strewnStones(p * 1.31 + 3.1, ${f(PEBBLE)}, px * 1.31, 11.0, liesToo);
	float there = max(lies.x, lies.y);
	float too = max(liesToo.x, liesToo.y);
	stone = mix(others * vec4(mix(0.74, 0.9, white), 1.0, 1.0, 1.0), stone, there);
	vec3 own = mix(mix(vec3(0.56, 0.54, 0.5), vec3(0.54, 0.53, 0.505), white), mix(vec3(0.8, 0.78, 0.72), vec3(0.76, 0.75, 0.725), white), stone.y) * mix(stone.x, 1.0, 0.35 * white);
	float far = smoothstep(0.014, 0.05, px);
	// (From further off: lighter and darker by handfuls, and where feet have pushed it about.)
	vec3 mean = mix(vec3(0.64, 0.62, 0.57), vec3(0.585, 0.576, 0.55) * (0.85 + 0.25 * noise2(p * 3.3) * (1.0 - smoothstep(0.12, 0.35, px))), white) * (0.86 + 0.16 * noise2(p * 9.0) * (1.0 - smoothstep(0.05, 0.12, px)) + 0.14 * fbm2(p * 1.1));
	vec3 colour = mix(mix(mix(vec3(0.24, 0.225, 0.195), vec3(0.34, 0.33, 0.305), white), own, max(there, too)), mean, far);
	vec2 tilt = stone.zw * max(there, 0.5 * too) * (1.0 - far);
	if (white > 0.0) {
		// White, it is swept every morning: arm's length after arm's length, each stroke's lines a little askew to the last one's.
		p /= finer;
		float strokes = p.x / 0.82 + 0.12 * sin(p.y * 0.9);
		float stroke = floor(strokes);
		float lean = 0.32 * (hash(vec3(stroke, 5.0, 2.0)) - 0.5) + (mod(stroke, 2.0) < 0.5 ? 0.14 : -0.14);
		float line = 6.2832 * (p.y * lean + p.x) / 0.058;
		float told = white * (1.0 - smoothstep(0.004, 0.013, px / finer));
		tilt += told * vec2(0.34 * cos(line), 0.0);
		colour *= 1.0 - 0.13 * told * (0.5 + 0.5 * sin(line));
		// (One way they shine, and the other way they do not: so one tells the strokes from far off.)
		colour *= 1.0 + white * (1.0 - smoothstep(0.1, 0.3, px / finer)) * 0.2 * lean * smoothstep(0.0, 0.2, min(fract(strokes), 1.0 - fract(strokes)));
	}
	return Litter(colour, tilt);
}
/** Soil that feet have trodden hard, a little grit in it. */
Litter troddenFloor(vec2 p, float px) {
	float close = 1.0 - smoothstep(0.003, 0.02, px);
	vec3 colour = mix(vec3(0.3, 0.25, 0.19), vec3(0.47, 0.41, 0.325), smoothstep(0.28, 0.72, 0.6 * fbm2(p * 0.55) + 0.4 * fbm2(p * 1.7 + 7.0)));
	colour *= 0.88 + 0.24 * noise2(p * 23.0) * (1.0 - smoothstep(0.015, 0.05, px)) + 0.16 * (noise2(p * 140.0) - 0.5) * close;
	colour = mix(colour, vec3(0.53, 0.5, 0.44), 0.7 * close * smoothstep(0.8, 0.88, noise2(p * 61.0)));
	// Stones look out of it where it has been worn down, and needles have been trodden into it.
	vec2 lies;
	vec4 stone = strewnStones(p, 0.07, px, 23.0, lies);
	float out_ = max(lies.x, lies.y) * smoothstep(0.56, 0.68, noise2(p * 1.9 + 3.0)) * (1.0 - smoothstep(0.012, 0.04, px));
	colour = mix(colour, mix(vec3(0.4, 0.385, 0.36), vec3(0.58, 0.56, 0.52), stone.y) * mix(stone.x, 1.0, 0.4), 0.85 * out_);
	float needles = max(smoothstep(0.8, 0.9, noise2(vec2(p.x * 30.0 + p.y * 9.0, p.y * 130.0) + 3.0)), smoothstep(0.82, 0.9, noise2(vec2(p.x * 120.0, p.y * 26.0 - p.x * 14.0) + 11.0)));
	colour = mix(colour, vec3(0.37, 0.235, 0.14), 0.55 * needles * (1.0 - smoothstep(0.004, 0.014, px)));
	return Litter(colour, stone.zw * out_ * 0.8);
}
void main() {
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 n = normalize(vNormal);
	// Moss whose tufts are but painted on it: as light on the whole as where they stand.
	vec3 seen = tuftsSeen(px);
	float tufts = tuftsAt(vPlace, seen);
	vec3 green = openMoss(vPlace, px) * mix(mix(0.3, 1.5, tufts), 1.0, uCover);
	Litter litter = forestFloor(vPlace, px);
	// (Along gravel it is kept whole: brown there would look like a bite out of it.)
	float grown = max(smoothstep(0.3, 0.5, fbm2(vPlace * 0.16 + 7.0) + 0.22 * (noise2(vPlace * 2.3) - 0.5)), smoothstep(0.02, 0.2, vFloor.y));
	// What is strewn there ends as raggedly as it was strewn.
	float ragged = 0.5 * (noise2(vPlace * 5.3) - 0.5) + 0.35 * (noise2(vPlace * 19.0) - 0.5);
	vec3 strewn = smoothstep(vec3(0.4), vec3(0.6), vFloor.xyz + ragged * step(0.001, vFloor.xyz) * step(vFloor.xyz, vec3(0.999)));
	float bare = max(strewn.x, max(strewn.y, strewn.z));
	grown *= 1.0 - bare;
	if (strewn.x > 0.0) {
		Litter straw = strawFloor(vPlace, px);
		litter = Litter(mix(litter.colour, straw.colour, strewn.x), mix(litter.tilt, straw.tilt, strewn.x));
	}
	if (strewn.z > 0.0) {
		Litter soil = troddenFloor(vPlace, px);
		// (Leaves have blown over it.)
		float swept = strewn.z * (1.0 - 0.9 * vFloor.x * smoothstep(0.5, 0.75, fbm2(vPlace * 1.3 + 3.0)));
		if (vFloor.x > 0.0) {
			Litter straw = strawFloor(vPlace, px);
			litter = Litter(mix(straw.colour, soil.colour, swept), straw.tilt * (1.0 - swept));
		} else litter = soil;
	}
	if (strewn.y > 0.0) {
		Litter pebbles = gravelFloor(vPlace, px, smoothstep(1.2, 1.8, vFloor.y));
		litter = Litter(mix(litter.colour, pebbles.colour, strewn.y), mix(litter.tilt, pebbles.tilt, strewn.y));
	}
	vec3 colour = mix(litter.colour, green, grown);
	// (Paths and gravel are swept.)
	vec4 leaf = fallen(vPlace, px, ${f(LEAVES)} * (1.0 - 0.75 * strewn.z) * (1.0 - 0.9 * strewn.y));
	colour = mix(colour, leaf.rgb, leaf.a);
	float lumps = mix(noise2(vPlace * 1.9), 0.6, 0.8 * bare);
	float e = max(0.06, px);
	vec2 slope = 0.05 * (1.0 - bare) * (vec2(noise2((vPlace + vec2(e, 0.0)) * 1.9), noise2((vPlace + vec2(0.0, e)) * 1.9)) - noise2(vPlace * 1.9)) / e;
	const float fine = 0.006;
	slope += mix(litter.tilt, 1.4 * (vec2(tuftsAt(vPlace + vec2(fine, 0.0), seen), tuftsAt(vPlace + vec2(0.0, fine), seen)) - tufts), grown);
	n = normalize(n - vec3(slope.x, 0.0, slope.y) * (1.0 - 0.7 * uCover));
	float shade = shadowAt(vWorld, normalize(vNormal));
	vec3 straight = uSunColour * (sunFacing(n) * uSunStrength * (1.0 - 0.92 * shade * uShadowStrength));
	vec3 rest = litWith(n, shade) - straight;
	rest = ${warmed("rest", 0.7)} * vFloor.w + ${throughLeaves("vFloor.w")};
	vec3 light = (straight + rest) * mix(mix(0.9, 0.72 + 0.36 * lumps, 1.0 - smoothstep(0.03, 0.16, px)), 1.0, 0.85 * uCover);
	// (As on the tufts: lighter where one looks along it.)
	light *= 1.0 + 0.35 * (1.0 - bare * (1.0 - uCover)) * pow(1.0 - max(dot(view, normalize(vNormal)), 0.0), 3.0);
	vec3 wet = normalize(mix(n, view, ${f(SOAKS)} * uWet * max(grown, 1.0 - bare)));
	gl_FragColor = vec4(fogged(weathered(colour * light, wet, view, light, 0.9), dist, view), 1.0);
}
`;
