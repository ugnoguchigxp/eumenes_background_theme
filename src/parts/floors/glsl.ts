/**
 * What one sees of a floor at a place, whatever kind it is: `floorAt` reads its layers of numbers (../../algorithms/floors)
 * and says its colour, how rough it is, which way it faces, and how much water stands there. It knows of no light: whoever
 * draws a floor, a room, an open ground or a thing, lets its own fall on that. Only the layers that a floor has are written.
 *
 * All of it is in the floor's own frame: x across it, y along it, z up, metres.
 */
import {
	type Stamp,
	type Surface,
	stamps,
	TONES,
	tones,
} from "../../algorithms/floors";
import { noiseGlsl } from "../value-noise";

/** What it has: two floors with the same are drawn by the same shader. */
export type Layers = {
	laid?: "table" | "points";
	pile: boolean;
	plan: boolean;
	heights: boolean;
	water: boolean;
	glints: boolean;
};
export const layersOf = ({
	laid,
	pile,
	plan,
	heights,
	glints,
}: Surface): Layers => ({
	...(laid && { laid: laid.by === "points" ? "points" : "table" }),
	pile: Boolean(pile),
	plan: Boolean(plan),
	heights: Boolean(heights),
	water: Boolean(heights?.over),
	glints: Boolean(glints),
});

const head = /* glsl */ `
${noiseGlsl}
uniform vec3 uFloorTones[${TONES}];
/** Half of it, how round its corners are, and 1 if it is an oval. */
uniform vec4 uFloorSize;
/** Fibres: metres along and across, how much they show, and metres high; and stains, which are as long as wide. */
uniform vec4 uFloorGrain;
uniform vec4 uFloorMottle;
/** What comes again on its face: which, how often, metres high, and how much it shows. */
uniform vec4 uFloorStamp;
/** How rough it is, how much light its fluff catches, how much water it draws in, and whether it is metal. */
uniform vec4 uFloorSkin;
/** How wet it is, how worn, how much light goes through it, and how much its lots of wool differ. */
uniform vec4 uFloorLate;
/** A line along both sides: from and to. */
uniform vec2 uFloorLine;
struct Floor {
	vec3 colour;
	float rough;
	float metal;
	float sheen;
	float through;
	/** The way it faces, in its own frame. */
	vec3 n;
	/** How much of the light from all round gets there. */
	float open;
	/** Metres of water that stand over it, and how much of that one sees, 0 to 1. */
	float over;
	float stands;
	/** Metres that what one sees is below its top: within its pile. */
	float below;
	/** Metres that it stands out there, or lies in: of its pieces and its grain alone. */
	float high;
};
/** Metres that a pixel is wide there. */
float floorPixel;
/** How much is seen of what comes again after so many metres. */
float floorSeen(float pitch) { return 1.0 - smoothstep(0.22, 0.6, floorPixel / pitch); }
float floorHash(vec2 id, uint seed) { return hash2(ivec2(floor(id)), seed); }
/** Noise in four sizes, of which each is there only as far as one can see it. */
float floorNoise(vec2 p, float size, uint seed) {
	float sum = 0.0, all = 0.0, much = 1.0;
	for (int i = 0; i < 4; i++) {
		float there = floorSeen(size);
		sum += much * (there > 0.0 ? mix(0.5, noise2(p / size, seed + uint(i)), there) : 0.5);
		all += much;
		much *= 0.55;
		size *= 0.5;
	}
	return sum / all;
}
/** Metres in from its edge, less than 0 beyond it. */
float floorEdge(vec2 p) {
	if (uFloorSize.w > 0.5) return (1.0 - length(p / uFloorSize.xy)) * min(uFloorSize.x, uFloorSize.y);
	vec2 q = abs(p) - uFloorSize.xy + uFloorSize.z;
	return uFloorSize.z - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
}
`;

/** Any way of laying comes to this: which piece it is, where on it, how large that is, and how far its edge is. */
const piece = /* glsl */ `
struct Piece { vec2 id; vec2 at; vec2 size; float edge; bool turned; };
`;
/** How far it is turned, and by how much of a piece each row slides; metres that a bow is wide; metres of cloth along a mat. */
const laidHead = /* glsl */ `
${piece}
uniform vec2 uFloorUnit;
uniform vec2 uFloorFrom;
uniform vec4 uFloorLaid;
/** The joint: how wide and how deep; how far a piece falls off to it; and how far one is tilted. */
uniform vec4 uFloorJoint;
/** How much one is lighter than the next; 1: every other of the second colour, 2: each of any. */
uniform vec2 uFloorOdds;
/** Where it is once it is turned, and the bows that it is set in are drawn straight; and how far the end of a bow is. */
vec3 floorTurned(vec2 p) {
	float c = cos(uFloorLaid.x), s = sin(uFloorLaid.x);
	p = mat2(c, -s, s, c) * (p - uFloorFrom);
	if (uFloorLaid.z <= 0.0) return vec3(p, 1e3);
	float wide = uFloorLaid.z, round_ = wide * 0.78, column = floor(p.x / wide);
	float x = (fract(p.x / wide) - 0.5) * wide, up = sqrt(round_ * round_ - x * x);
	return vec3(atan(x, up) * round_ + column * 41.0 * uFloorUnit.x, p.y + up, 0.5 * wide - abs(x));
}
`;
const byTable = /* glsl */ `
uniform sampler2D uFloorTable;
/** So many cells across and rows until it comes again, and how far it slides then. */
uniform vec3 uFloorTurns;
Piece floorPiece(vec2 on) {
	vec3 bent = floorTurned(on);
	vec2 q = bent.xy / uFloorUnit;
	float row = floor(q.y);
	if (uFloorLaid.y > 0.0) q.x += floorHash(vec2(row, 3.0), 9u) * uFloorLaid.y;
	float turn = floor(row / uFloorTurns.y);
	float x = floor(q.x) - turn * uFloorTurns.z;
	vec4 there = texelFetch(uFloorTable, ivec2(x - floor(x / uFloorTurns.x) * uFloorTurns.x, row - turn * uFloorTurns.y), 0);
	Piece o;
	o.id = floor(q) - there.xy;
	o.size = there.zw * uFloorUnit;
	o.at = (q - o.id) * uFloorUnit - 0.5 * o.size;
	vec2 off = 0.5 * o.size - abs(o.at);
	o.edge = min(min(off.x, off.y), bent.z);
	o.turned = o.size.y > o.size.x;
	return o;
}
`;
/** Whatever lies nearest to one of many points: six sides if they stand in order, and broken stone if they do not. */
const byPoints = /* glsl */ `
/** How far they are off their places, and how round each piece is. */
uniform vec2 uFloorPoints;
vec2 floorPoint(vec2 id) {
	return vec2(id.x + 0.5 * mod(id.y, 2.0), id.y) + 0.5 + uFloorPoints.x * (vec2(floorHash(id, 1u), floorHash(id, 2u)) - 0.5);
}
Piece floorPiece(vec2 on) {
	vec3 bent = floorTurned(on);
	vec2 q = bent.xy / uFloorUnit, best = vec2(0.0), its = vec2(0.0);
	float near = 1e9, edge = 1e9, row = floor(q.y);
	for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
		float r = row + float(j);
		vec2 id = vec2(floor(q.x - 0.5 * mod(r, 2.0)) + float(i), r);
		vec2 to = (floorPoint(id) - q) * uFloorUnit;
		if (dot(to, to) < near) { near = dot(to, to); best = to; its = id; }
	}
	for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
		// (Those at the corners are too far away to matter.)
		if (abs(i) + abs(j) == 4) continue;
		float r = row + float(j);
		vec2 id = vec2(floor(q.x - 0.5 * mod(r, 2.0)) + float(i), r);
		if (id == its) continue;
		vec2 to = (floorPoint(id) - q) * uFloorUnit, between = to - best;
		float far = length(between);
		if (far > 1e-5) edge = min(edge, dot(0.5 * (to + best), between / far));
	}
	Piece o;
	o.id = its;
	o.at = -best;
	o.size = uFloorUnit;
	o.turned = false;
	o.edge = min(mix(edge, min(edge, 0.49 * min(uFloorUnit.x, uFloorUnit.y) - length(best)), uFloorPoints.y), bent.z);
	return o;
}
`;
const notLaid = /* glsl */ `
${piece}
Piece floorPiece(vec2 on) { return Piece(vec2(0.0), on, vec2(1e3), 1e3, false); }
`;

/** How high each stands at a place, 0 to 1; `q` goes up by 1 from one to the next. */
const stamped: Record<Stamp["as"], string> = {
	dots: `
	q.x += 0.5 * mod(floor(q.y), 2.0);
	h = 1.0 - smoothstep(0.24, 0.36, length(fract(q) - 0.5));`,
	weave: `
	vec2 w = sin(q * 3.14159265);
	h = pow(mix(abs(w.x), abs(w.y), step(0.0, w.x * w.y)), 0.6);`,
	lozenges: `
	vec2 cell = floor(q), f = fract(q) - 0.5;
	if (mod(cell.x + cell.y, 2.0) < 1.0) f = vec2(-f.y, f.x);
	h = 1.0 - smoothstep(0.7, 1.0, length(mat2(0.7071, -0.7071, 0.7071, 0.7071) * f / vec2(0.44, 0.12)));`,
	ribs: `
	float f = abs(fract(q.y) - 0.5) * 2.0;
	h = sqrt(max(0.0, 1.0 - f * f));`,
	waves: `
	h = 0.5 + 0.5 * sin(q.x * 6.2831853 + 2.2 * sin(q.y * 6.2831853));`,
	bars: `
	vec2 cell = floor(q / 10.0), f = (fract(q / 10.0) - 0.5) * 10.0;
	h = (1.0 - smoothstep(0.62, 0.86, abs(abs(abs(f.x) - 2.5) - 1.25))) * (1.0 - smoothstep(4.25, 4.5, abs(f.y)));`,
};
const stampGlsl = /* glsl */ `
float floorStamp(vec2 p) {
	int kind = int(uFloorStamp.x + 0.5);
	if (kind == 0) return 0.0;
	vec2 q = p / uFloorStamp.y;
	float h = 0.0;
${stamps.map((name, i) => `	if (kind == ${i + 1}) {${stamped[name]}\n	}`).join("\n")}
	return mix(0.4, h, floorSeen(uFloorStamp.y));
}
`;

/** The numbers of one quarter of a plan, folded over. Between two knots it is one or the other; far off, what several come to. */
const planGlsl = /* glsl */ `
uniform highp usampler2D uFloorPlan;
vec3 floorPlanned(vec2 p, vec3 plain) {
	ivec2 many = textureSize(uFloorPlan, 0);
	vec2 at = abs(p) / uFloorSize.xy * vec2(many);
	float wide = floorPixel / (uFloorSize.x / float(many.x));
	if (wide < 1.0) return uFloorTones[texelFetch(uFloorPlan, min(ivec2(at), many - 1), 0).r];
	vec3 sum = vec3(0.0);
	for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++)
		sum += uFloorTones[texelFetch(uFloorPlan, min(ivec2(abs(at + (vec2(i, j) - 1.0) * wide * 0.4)), many - 1), 0).r];
	return sum / 9.0;
}
`;
const lineGlsl = /* glsl */ `
vec3 floorPlanned(vec2 p, vec3 plain) {
	if (uFloorLine.y <= 0.0) return plain;
	float in_ = uFloorSize.x - abs(p.x), soft_ = floorPixel;
	float there = smoothstep(uFloorLine.x - soft_, uFloorLine.x + soft_, in_) * (1.0 - smoothstep(uFloorLine.y - soft_, uFloorLine.y + soft_, in_));
	return mix(plain, uFloorTones[${tones.line}], there);
}
`;

const wornGlsl = /* glsl */ `
/** Where feet go most: 0 to 1. */
float floorWorn(vec2 p) {
	if (uFloorLate.y <= 0.0) return 0.0;
	float path = noise2(p / 0.9 + 5.0, 91u) * 0.65 + noise2(p / 0.23, 92u) * 0.35;
	return uFloorLate.y * smoothstep(0.78 - 0.55 * uFloorLate.y, 1.0 - 0.5 * uFloorLate.y, path);
}
`;

/** Tufts that stand in it, found along the line of the eye (after shell texturing, but step by step and with no sheets). */
const pileGlsl = /* glsl */ `
/** Metres high, metres from tuft to tuft, how thick one is of that, and how much of it is loops. */
uniform vec4 uFloorPile;
/** Metres that they lean, how wildly, over how many metres that changes, and metres between the lines drawn on it. */
uniform vec4 uFloorLean;
/** How far a tip is off its place, metres that they hang over the edge, and metres that a tile of it is wide. */
uniform vec3 uFloorTufts;
vec2 floorLean(vec2 p) {
	vec2 way = vec2(0.25, 1.0), q = p / uFloorLean.z;
	way += uFloorLean.y * 4.0 * (vec2(noise2(q, 31u), noise2(q, 32u)) - 0.5);
	way += uFloorLean.y * (vec2(noise2(q * 3.1, 33u), noise2(q * 3.1, 34u)) - 0.5);
	if (uFloorLean.w > 0.0) way.y *= mix(1.0, step(0.5, fract(p.x / uFloorLean.w)) * 2.0 - 1.0, 0.8);
	// (Tiles are laid with each a quarter turned from the next.)
	if (uFloorTufts.z > 0.0 && mod(floor(p.x / uFloorTufts.z) + floor(p.y / uFloorTufts.z), 2.0) > 0.5) way = way.yx;
	return way * uFloorLean.x;
}
struct Tuft { vec2 id; vec2 base; vec2 off; float up; float out_; };
/** The tuft that one is inside of there, so high in the pile (0 to 1). */
bool floorTuft(vec2 p, float high, vec2 lean, out Tuft t) {
	vec2 q = (p - lean * pow(high, 1.5)) / uFloorPile.y, first = floor(q - 0.5);
	t.out_ = 9.0;
	for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
		vec2 id = first + vec2(i, j);
		vec2 at = id + 0.5 + (vec2(floorHash(id, 11u), floorHash(id, 12u)) - 0.5) * 0.45;
		if (floorEdge(at * uFloorPile.y) < 0.3 * uFloorPile.y) continue;
		float up = high / (0.76 + 0.24 * floorHash(id, 13u));
		if (up > 1.0) continue;
		vec2 off = q - at - (vec2(floorHash(id, 15u), floorHash(id, 16u)) - 0.5) * uFloorTufts.x * up * up;
		float thick = uFloorPile.z * mix(1.0 - 0.45 * up * up, sqrt(max(1.0 - pow(up, 4.0), 0.0)), uFloorPile.w);
		float far = length(off) / max(thick, 1e-3);
		if (far < 1.0 && far < t.out_) t = Tuft(id, at * uFloorPile.y, off / max(thick, 1e-3), up, far);
	}
	return t.out_ < 1.0;
}
/** (Each lot of wool was dyed by itself, and all of it has faded here more and there less.) */
vec3 floorWool(vec2 p) {
	float lot = noise2(vec2(p.y / 0.045, 1.0), 41u) * 0.6 + noise2(vec2(p.y / 0.4, 2.0), 42u) * 0.4;
	return floorPlanned(p, uFloorTones[0]) * mix(1.0, mix(0.8, 1.16, lot), uFloorLate.w) * mix(0.93, 1.07, noise2(p / 0.5, 43u));
}
bool floorAt(vec3 on, vec3 ray, out Floor f) {
	vec2 dx = dFdx(on.xy), dy = dFdy(on.xy);
	floorPixel = max(sqrt(length(dx) * length(dy)), 0.6 * max(length(dx), length(dy)));
	f.metal = 0.0;
	f.through = 0.0;
	f.high = 0.0;
	f.over = -1.0;
	f.stands = 0.0;
	f.below = 0.0;
	f.sheen = uFloorSkin.y;
	float worn = floorWorn(on.xy);
	vec2 lean = floorLean(on.xy) * (1.0 + 0.8 * worn);
	// (Far off, a tuft is what all of them come to.)
	vec3 slant = vec3(lean / uFloorPile.x * 0.26, 1.0);
	vec3 far = floorWool(on.xy) * mix(0.8, 0.66, worn);
	float near = floorSeen(uFloorPile.y * 2.2);
	f.rough = 0.95;
	f.colour = far;
	f.n = normalize(slant);
	f.open = 0.86;
	if (near <= 0.0) {
		if (floorEdge(on.xy) < -0.002) return false;
	} else {
		// Straight through a slab: a floor is level, so the way of the eye is a line in it.
		float down = max(-ray.z, 0.02), side = length(ray.xy) / down;
		int many = int(clamp(6.0 + side * uFloorPile.x / (0.42 * uFloorPile.y), 8.0, 48.0));
		vec3 step_ = ray / down * (uFloorPile.x / float(many));
		vec3 q = on + step_ * 0.6 * hash2(ivec2(gl_FragCoord.xy), 7u);
		Tuft t;
		bool hit = false;
		for (int i = 0; i < many + 2; i++) {
			if (q.z < 0.0 || floorEdge(q.xy) < -uFloorTufts.y - 0.002) break;
			if (floorTuft(q.xy, clamp(q.z / uFloorPile.x, 0.0, 1.0) * (1.0 + 0.5 * worn), lean, t)) { hit = true; break; }
			q += step_;
		}
		vec3 own;
		float open;
		if (hit) {
			open = mix(0.22, 1.0, pow(clamp(t.up, 0.0, 1.0), 0.8));
			own = floorWool(t.base) * mix(0.84, 1.14, floorHash(t.id, 14u)) * mix(0.55, 1.0, open) * mix(1.0, 0.8, worn);
			slant.xy += t.off * mix(0.55, 0.9, uFloorPile.w);
		} else {
			if (floorEdge(q.xy) < 0.001) return false;
			open = 0.3;
			own = floorWool(q.xy) * 0.22;
		}
		f.colour = mix(far, own, near);
		f.n = normalize(mix(f.n, normalize(slant), near));
		f.open = mix(f.open, open, near);
		f.below = max(uFloorPile.x - max(q.z, 0.0), 0.0) * near;
	}
	if (uFloorTufts.z > 0.0) {
		vec2 seam = abs(fract(on.xy / uFloorTufts.z + 0.5) - 0.5) * uFloorTufts.z;
		f.colour *= 1.0 - 0.3 * (1.0 - smoothstep(0.0008, 0.0016 + floorPixel, min(seam.x, seam.y))) * floorSeen(0.012);
	}
	// (Wet wool is dark, and its fluff lies flat.)
	f.colour *= mix(1.0, 0.42, uFloorLate.x);
	f.sheen *= 1.0 - 0.8 * uFloorLate.x;
	return true;
}
`;

const heightsGlsl = /* glsl */ `
/** How high it lies; metres of water over that, and metres to the nearest. */
uniform sampler2D uFloorHeights;
vec4 floorLies(vec2 p) { return texture(uFloorHeights, p / (2.0 * uFloorSize.xy) + 0.5); }
/** The way that the ground looks there, and how much of the sky is seen from its hollows. */
vec3 floorGround(vec2 p, out float open) {
	vec2 uv = p / (2.0 * uFloorSize.xy) + 0.5, e = 1.0 / vec2(textureSize(uFloorHeights, 0));
	float left = texture(uFloorHeights, uv - vec2(e.x, 0.0)).r, right = texture(uFloorHeights, uv + vec2(e.x, 0.0)).r;
	float back = texture(uFloorHeights, uv - vec2(0.0, e.y)).r, front = texture(uFloorHeights, uv + vec2(0.0, e.y)).r;
	open = clamp(1.0 + (texture(uFloorHeights, uv).r - textureLod(uFloorHeights, uv, 4.0).r) * 7.0, 0.3, 1.0);
	return vec3(vec2(left - right, back - front) / (4.0 * e * uFloorSize.xy), 1.0);
}
`;
const glintsGlsl = /* glsl */ `
/** Crystals: how wide, how many of them shine, and how brightly. */
uniform vec3 uFloorGlints;
/** How much of the sun they throw to the eye there; both ways in the floor's own frame. (After Zirr and Kaplanyan 2016.) */
float floorGlints(vec2 p, vec3 sun, vec3 view) {
	float size = log2(max(uFloorGlints.x, floorPixel * 1.4) / uFloorGlints.x), sum = 0.0;
	vec3 half_ = normalize(sun + view);
	for (int k = 0; k < 2; k++) {
		float level = floor(size) + float(k);
		vec2 q = p / (uFloorGlints.x * exp2(level));
		uint own = uint(level) * 7u;
		vec2 lean = (vec2(floorHash(q, 71u + own), floorHash(q, 72u + own)) - 0.5) * 1.6;
		float on_ = smoothstep(1.0 - uFloorGlints.y * 0.004, 1.0, dot(normalize(vec3(lean, 1.0)), half_));
		sum += on_ * (k == 0 ? 1.0 - fract(size) : fract(size)) * (1.0 - smoothstep(0.2, 0.5, length(fract(q) - 0.5)));
	}
	return sum * uFloorGlints.z;
}
`;

const hardGlsl = ({ laid, heights, water }: Layers) => /* glsl */ `
bool floorAt(vec3 on, vec3 ray, out Floor f) {
	vec2 p = on.xy, dx = dFdx(p), dy = dFdy(p);
	floorPixel = max(sqrt(length(dx) * length(dy)), 0.6 * max(length(dx), length(dy)));
	Piece o = floorPiece(p);
	vec2 at = o.turned ? o.at.yx : o.at;
	float own = floorHash(o.id, 21u), worn = floorWorn(p);
	float grain = uFloorGrain.z + uFloorGrain.w > 0.0 ? floorNoise(vec2(at.x * uFloorGrain.y / uFloorGrain.x, at.y) + own * 71.0, uFloorGrain.y, 51u) : 0.5;
	float mottle = uFloorMottle.z + uFloorMottle.w > 0.0 ? floorNoise(p + own * 13.0, uFloorMottle.x, 61u) : 0.5;
	float bump = floorStamp(p${laid ? " - uFloorFrom" : ""});
	vec3 colour = uFloorTones[0];
	float joint = 0.0, h = 0.0;
	${
		laid
			? /* glsl */ `
	if (uFloorOdds.y == 1.0) colour = uFloorTones[int(mod(o.id.x + o.id.y, 2.0))];
	if (uFloorOdds.y == 2.0) colour = uFloorTones[int(own * 6.999)];
	float gap = 0.5 * uFloorJoint.x;
	joint = (1.0 - smoothstep(gap - 0.5 * floorPixel, gap + 0.7 * floorPixel, o.edge)) * mix(0.6, 1.0, floorSeen(uFloorJoint.x * 6.0)) * step(1e-6, gap);
	// How a piece falls off to its joint, and is tilted next to the others.
	float in_ = clamp((o.edge - gap) / max(uFloorJoint.z, 1e-5), 0.0, 1.0);
	h = uFloorJoint.y * (sqrt(1.0 - (1.0 - in_) * (1.0 - in_)) - 1.0) * floorSeen(gap * 8.0 + uFloorJoint.z);
	h += dot(o.at, vec2(floorHash(o.id, 23u), floorHash(o.id, 24u)) - 0.5) * uFloorJoint.w;`
			: ""
	}
	colour = floorPlanned(p, colour);
	${
		laid
			? /* glsl */ `
	if (uFloorLaid.w > 0.0 && o.size.x != o.size.y) {
		float in2 = 0.5 * min(o.size.x, o.size.y) - (o.turned ? abs(o.at.x) : abs(o.at.y));
		colour = mix(colour, uFloorTones[${tones.hem}], 1.0 - smoothstep(uFloorLaid.w - floorPixel, uFloorLaid.w + floorPixel, in2));
	}
	colour *= mix(1.0 - uFloorOdds.x, 1.0 + uFloorOdds.x, floorHash(o.id, 22u));`
			: ""
	}
	colour *= mix(1.0 - uFloorGrain.z, 1.0 + uFloorGrain.z, grain) * mix(1.0 - uFloorMottle.z, 1.0 + uFloorMottle.z, mottle) * mix(1.0 - uFloorStamp.w, 1.0 + uFloorStamp.w, bump);
	// (What is worn has lost its colour, and dust is in it.)
	colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.59, 0.11))) * 1.12 + 0.02, 0.38 * worn);
	colour = mix(colour, uFloorTones[${tones.joint}] * mix(0.85, 1.1, mottle), joint);
	h += uFloorGrain.w * (grain - 0.5) + uFloorMottle.w * (mottle - 0.5) + uFloorStamp.z * bump * (1.0 - 0.5 * worn);
	float rough = clamp(uFloorSkin.x * mix(0.85, 1.15, mottle) + 0.25 * worn * (0.6 - uFloorSkin.x), 0.03, 1.0);
	rough = mix(rough, 0.95, joint * 0.8);
	// Slopes that are finer than a pixel make it rough (Toksvig 2005).
	float slope = uFloorGrain.w / max(uFloorGrain.y, 1e-4) * (1.0 - floorSeen(uFloorGrain.y)) + 3.0 * uFloorStamp.z / max(uFloorStamp.y, 1e-4) * (1.0 - floorSeen(uFloorStamp.y));
	f.rough = sqrt(sqrt(min(pow(rough, 4.0) + 0.5 * slope * slope, 1.0)));
	// The light falls on the slopes of what is fine.
	float hx = dFdx(h), hy = dFdy(h), det = dx.x * dy.y - dx.y * dy.x;
	vec2 rise = abs(det) < 1e-14 ? vec2(0.0) : vec2(hx * dy.y - hy * dx.y, hy * dx.x - hx * dy.x) / det;
	f.open = mix(1.0, 0.62, joint);
	${
		heights
			? /* glsl */ `
	float hollow;
	vec3 lies = floorGround(p, hollow);
	f.open *= hollow;`
			: "vec3 lies = vec3(0.0, 0.0, 1.0);"
	}
	f.n = normalize(lies - vec3(rise / (1.0 + 0.25 * length(rise)), 0.0));
	f.metal = uFloorSkin.w * (1.0 - joint);
	f.sheen = uFloorSkin.y;
	f.through = uFloorLate.z;
	f.below = 0.0;
	f.high = h;
	f.over = -1.0;
	f.stands = 0.0;
	float damp = uFloorLate.x;
	${
		water
			? /* glsl */ `
	// What stands over a place, and what that draws up out of it (Lagarde 2013).
	vec4 there = floorLies(p);
	f.over = there.g - h;
	f.stands = smoothstep(-0.0002, 0.0009 + 0.05 * floorPixel, f.over);
	float draws = 0.03 + 0.16 * uFloorSkin.z;
	damp = max(damp, 0.95 * (1.0 - smoothstep(0.35 * draws, draws, there.b + 0.09 * (floorNoise(p, 0.12, 83u) - 0.5))));`
			: ""
	}
	float drinks = mix(1.0, 0.2, uFloorSkin.z);
	f.rough = 1.0 - (1.0 - f.rough) * mix(1.0, drinks, 0.5 * damp);
	f.rough = mix(f.rough, min(f.rough, 0.32), damp * 0.7 * (1.0 - uFloorSkin.y));
	f.colour = colour * mix(1.0, drinks, damp) * exp(-max(f.over, 0.0) * f.stands * vec3(22.0, 26.0, 34.0));
	return ${laid || heights ? "true" : "floorEdge(p) > -0.003"};
}
`;

/** `bool floorAt(vec3 on, vec3 ray, out Floor f)`: false, if there is nothing of it. `ray`: the way that one looks. With `glints`, `floorGlints(p, sun, view)`. */
export const floorGlsl = (own: Layers) =>
	[
		head,
		wornGlsl,
		own.plan ? planGlsl : lineGlsl,
		...(own.glints ? [glintsGlsl] : []),
		...(own.pile
			? [pileGlsl]
			: [
					...(own.laid
						? [laidHead, own.laid === "points" ? byPoints : byTable]
						: [notLaid]),
					stampGlsl,
					...(own.heights ? [heightsGlsl] : []),
					hardGlsl(own),
				]),
	].join("\n");
