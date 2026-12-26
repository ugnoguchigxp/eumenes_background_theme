/** How the outside of houses looks (../../algorithms/house/stuffs.ts): what each stuff is like near by, in the light of the land. */
import { type HouseStuff, stuffs } from "../../algorithms/house/stuffs";
import { masonryGlsl } from "../masonry/glsl";
import { lampsGlsl } from "./lamps";
import { snowGlsl, wetGlsl } from "./lying";

export const builtVertex = /* glsl */ `
attribute vec2 aGrain;
attribute vec3 aTint;
attribute vec3 aLook;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vGrain;
varying vec3 vTint;
varying float vOpen;
flat varying vec2 vStuff;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vNormal = mat3(modelMatrix) * normal;
	vGrain = aGrain;
	vTint = aTint;
	vStuff = floor(aLook.xy * 255.0 + 0.5);
	vOpen = aLook.z;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
const is = (...names: HouseStuff[]) =>
	names.map((name) => `stuff == ${stuffs.indexOf(name)}`).join(" || ");

const skin = /* glsl */ `
/** Metres that it stands out of its face, how much it shines, and what light it gives itself. */
struct Skin { vec3 colour; float relief; float gloss; vec3 own; float lies; };
float within_(float at, float half_, float w) { return smoothstep(half_ + w, half_ - w, abs(at)); }
/** How much ink of a mark is at p, 0 to 1 in it: three rows of dots, one of them drawn out to a bar. No script has these. */
float inked(vec2 p, float roll, int hand, float px) {
	p -= 0.5;
	float w = hand == 0 ? 0.092 : hand == 1 ? 0.082 : hand == 2 ? 0.088 : 0.06;
	// (A brush is pressed down, and lifted.)
	if (hand == 0) { w *= 0.7 + 0.6 * noise2(p * 3.1 + roll * 31.0); p.y -= 0.1 * p.x; }
	float row = clamp(floor(p.y / 0.27 + 0.5), -1.0, 1.0);
	vec4 k = fract(roll * vec4(7.13, 31.7, 113.3, 419.9));
	float bar_ = floor(k.w * 4.0) - 1.0;
	float own = row < -0.5 ? k.x : row < 0.5 ? k.y : k.z;
	vec2 o = vec2(abs(p.x), p.y - row * 0.27);
	float side = own < 0.3 ? step(p.x, 0.0) : own < 0.6 ? step(0.0, p.x) : 1.0;
	vec2 off = row == bar_ ? vec2(max(o.x - 0.2, 0.0), o.y) : vec2(o.x - 0.2, o.y);
	// (Those of heavy type have corners.)
	float d = hand == 2 ? max(abs(off.x), abs(off.y)) : length(off);
	float there = (row == bar_ ? 1.0 : side) * (1.0 - smoothstep(w - 0.5 * px, w + 0.5 * px, d));
	return mix(there, 14.0 * w * w * step(max(abs(p.x) - 0.05, abs(p.y) - 0.1), 0.26) * 1.6, smoothstep(0.12, 0.3, px));
}
/** Rows of something with a pitch: how far along one, from its middle, -0.5 to 0.5. */
float inRow(float at, float pitch) { return fract(at / pitch) - 0.5; }
Skin skinOf(int stuff, vec2 g, vec3 tint, float seed, float px, vec3 view, vec3 n) {
	Skin s = Skin(tint, 0.0, 0.0, vec3(0.0), 1.0);
	vec2 q = g + seed * vec2(1.7, 0.31);
	float close = distinct(0.05, px);
	if (${is("ashlar", "rubble", "brick")}) {
		Masonry m;
		if (${is("ashlar")}) m = ashlar(q, vec2(0.62, 0.31), 0.011, px);
		else if (${is("rubble")}) m = rubble(q, px);
		else {
			Block b = coursed(q, vec2(0.235, 0.075), 0.011, px);
			m = Masonry(GRANITE * mix(1.0, 0.78 + 0.44 * b.own, distinct(0.2, px)), b.joint, b.inside * 0.004);
			m.colour = mix(m.colour, vec3(0.6, 0.58, 0.54) * GRANITE / max(tint, vec3(0.05)), b.joint * 0.8);
		}
		m = aged(m, q, 1.0, px);
		s.colour = tint * m.colour / GRANITE;
		s.relief = m.relief;
	} else if (${is("plaster", "earth", "concrete")}) {
		// Laid on by hand: patches of one day's work, stains under the eaves, and what the rain has splashed up.
		float broad = fbm2(q * 0.55);
		float fine = distinct(0.08, px) > 0.0 ? fbm2(q * 9.0) : 0.5;
		float rough = ${is("earth")} ? 1.0 : 0.35;
		s.colour *= 0.9 + 0.2 * broad + rough * 0.14 * (fine - 0.5);
		float run = noise2(vec2(q.x * 2.1, q.y * 0.17)) * 0.6 + noise2(vec2(q.x * 6.3, q.y * 0.4)) * 0.4;
		s.colour *= 1.0 - 0.17 * smoothstep(0.5, 0.85, run) * (1.0 - abs(n.y));
		s.relief = rough * (0.012 * fbm2(q * 2.3) + 0.004 * fine * close);
		if (${is("earth")}) {
			float straw = smoothstep(0.84, 0.9, noise2(vec2(q.x * 70.0 + q.y * 16.0, q.y * 150.0)));
			s.colour = mix(s.colour, vec3(0.76, 0.67, 0.5), 0.35 * straw * distinct(0.02, px));
			s.colour = mix(s.colour, s.colour * vec3(0.86, 0.82, 0.78), smoothstep(0.55, 0.7, noise2(q * 0.9 + 7.0)) * 0.6);
		}
		if (${is("concrete")}) {
			vec2 c = abs(vec2(inRow(g.x, 1.8) * 1.8, inRow(g.y, 0.9) * 0.9));
			s.colour *= 1.0 - 0.2 * max(within_(c.x - 0.9, 0.006, px), within_(c.y - 0.45, 0.006, px)) * distinct(0.4, px);
		}
	} else if (${is("siding", "planks")}) {
		// Board over board, or side by side: each its own piece of wood.
		bool over = ${is("siding")};
		float pitch = over ? 0.16 : 0.15;
		float at = over ? g.y : g.x;
		float along = over ? g.x : g.y;
		float row = floor(at / pitch);
		float in_ = fract(at / pitch);
		float seen = distinct(pitch, px);
		float own = hash(vec3(row, seed, 6.0));
		float lines = noise2(vec2(along * 1.7 + own * 40.0, at * 70.0));
		s.colour *= mix(1.0, 0.88 + 0.22 * own, seen) * (1.0 + 0.2 * (lines - 0.5) * distinct(0.03, px));
		s.colour *= 1.0 - (over ? 0.5 * mix(smoothstep(0.86, 1.0, in_), 0.07, smoothstep(0.07, 0.2, px / pitch)) : 0.55 * (1.0 - smoothstep(0.02, 0.05 + px / pitch, min(in_, 1.0 - in_)))) * seen;
		s.colour *= 0.93 + 0.14 * fbm2(q * 0.8);
		s.relief = over ? (1.0 - in_) * 0.012 * seen : 0.0;
	} else if (${is("timber")}) {
		float lines = noise2(vec2(g.x * 1.4 + seed, g.y * 48.0));
		float crack = smoothstep(0.1, 0.0, abs(noise2(vec2(g.x * 0.9 + seed * 3.0, g.y * 19.0)) - 0.5)) * smoothstep(0.45, 0.7, noise2(vec2(g.x * 1.3, g.y * 4.0 + seed)));
		s.colour *= 0.84 + 0.34 * mix(0.5, lines, close);
		s.colour *= 1.0 - 0.45 * crack * close;
	} else if (${is("clay", "smoked-tile")}) {
		// Rows of round tiles down the slope, each a little over the next below it.
		bool smoked = ${is("smoked-tile")};
		float pitch = smoked ? 0.26 : 0.2;
		float long_ = smoked ? 0.24 : 0.34;
		float x = inRow(g.x, pitch);
		float col = floor(g.x / pitch);
		float jit = 0.12 * hash(vec3(col, seed, 3.0)) * (smoked ? 0.2 : 1.0);
		float up = fract(g.y / long_ + jit);
		float own = hash(vec3(col, floor(g.y / long_ + jit), seed));
		float seen = distinct(pitch, px);
		float round_ = sqrt(max(0.0, 1.0 - 4.0 * x * x));
		s.relief = seen * (smoked ? 0.035 * smoothstep(0.1, 0.45, abs(x)) : 0.05 * round_) + 0.012 * (1.0 - up) * distinct(long_, px);
		s.colour *= mix(1.0, 0.8 + 0.36 * own, distinct(0.3, px));
		s.colour *= 1.0 - 0.42 * seen * (smoked ? smoothstep(0.3, 0.12, abs(x)) * 0.5 : 1.0 - smoothstep(0.0, 0.55, round_));
		s.colour *= 1.0 - 0.35 * smoothstep(0.86, 1.0, up) * distinct(long_, px);
		s.colour = mix(s.colour, s.colour * vec3(0.86, 0.88, 0.8), smoothstep(0.52, 0.75, fbm2(g * 0.6 + seed)));
		s.gloss = smoked ? 0.25 : 0.05;
		s.lies = 0.9;
	} else if (${is("flat-tile", "slate")}) {
		Masonry m = roofing(q * (${is("flat-tile")} ? 0.95 : 0.75), ${is("flat-tile")} ? 1.0 : 0.0, px);
		s.colour = tint * m.colour / (${is("flat-tile")} ? vec3(0.32, 0.28, 0.236) : vec3(0.228, 0.235, 0.244));
		s.colour = mix(s.colour, s.colour * vec3(0.86, 0.9, 0.78), smoothstep(0.52, 0.72, fbm2(g * 0.5 + seed)) * 0.8);
		s.relief = m.relief * 1.6;
	} else if (${is("slats")}) {
		float in_ = fract(g.y / 0.055);
		float seen = distinct(0.055, px);
		s.colour *= mix(0.84, mix(0.6, 1.08, in_), seen) * (0.94 + 0.12 * noise2(q * 1.3));
		s.relief = in_ * 0.008 * seen;
	} else if (${is("paint", "iron")}) {
		s.colour *= 0.94 + 0.1 * noise2(q * 2.3) + 0.05 * (noise2(vec2(q.x * 3.0, q.y * 60.0)) - 0.5) * close;
		s.gloss = ${is("iron")} ? 0.3 : 0.16;
	} else if (${is("cloth")}) {
		float stripe = smoothstep(-0.02 - px * 2.0, 0.02 + px * 2.0, abs(inRow(g.x, 0.44)) - 0.25);
		s.colour = mix(tint, vec3(0.78, 0.75, 0.68), stripe) * (0.95 + 0.08 * noise2(q * 3.0));
	} else if (${is("sign")}) {
		// Rounds, strokes and boxes: nothing that is written.
		float high = 0.36;
		vec2 c = vec2(fract(g.x / high) - 0.5, clamp(g.y / high, -2.0, 2.0));
		c.y = fract(g.y / high + 0.5) - 0.5;
		float k = floor(hash(vec3(floor(g.x / high), seed, 1.0)) * 5.0);
		float w = 0.02 + px / high;
		float ring = abs(length(c) - 0.24) - 0.055;
		float box_ = abs(max(abs(c.x), abs(c.y)) - 0.23) - 0.05;
		float bars_ = max(abs(c.x) - 0.28, abs(abs(c.y) - 0.13) - 0.05);
		float dot_ = min(length(c) - 0.16, abs(c.x) > 0.3 ? 1.0 : abs(c.y + 0.29) - 0.035);
		float d = k < 1.0 ? ring : k < 2.0 ? box_ : k < 3.0 ? bars_ : k < 4.0 ? dot_ : 1.0;
		if (smoothstep(w, -w, d) < 0.5) discard;
	} else if (${is("leaves")}) {
		float leaf = noise2(g * 34.0 + seed) * 0.6 + noise2(g * 90.0) * 0.4;
		s.colour *= mix(1.0, 0.55 + 0.95 * leaf, distinct(0.04, px));
		float flower = step(0.8, noise2(g * 23.0 + 9.0)) * step(0.5, fract(seed * 0.137));
		s.colour = mix(s.colour, mix(vec3(0.72, 0.5, 0.46), vec3(0.76, 0.7, 0.55), fract(seed * 0.31)), flower * distinct(0.05, px));
		s.relief = leaf * 0.02;
	} else if (${is("lamp")}) {
		s.colour = tint;
		// (What a station has is as bright as what comes of it.)
		s.own = seed > 251.5 ? uLampColour * 1.5 / max(1.0, uLampColour.r) : vec3(1.25, 1.02, 0.7) * uLampColour.r * 1.4;
	} else if (${is("paper")}) {
		s.colour = vec3(0.75, 0.73, 0.67);
		s.own = vec3(0.95, 0.72, 0.42) * uNight * 0.75 * step(0.35, fract(seed * 0.618));
	} else if (${is("glass")}) {
		// By day the sky in it, and behind it the dark of the room; by night whoever is at home has a lamp lit.
		float home = step(0.42, fract(seed * 0.618));
		vec3 back = reflect(-view, n);
		back.y = abs(back.y) + 0.04;
		float thrown = 0.16 + 0.84 * pow(1.0 - max(dot(view, n), 0.0), 4.0);
		float curtain = smoothstep(0.12, 0.2, abs(noise2(vec2(g.x * 3.0 + seed, 3.0)) - 0.5) + 0.1) * step(0.5, fract(seed * 0.37));
		vec3 room = mix(vec3(0.11, 0.115, 0.12), vec3(0.3, 0.29, 0.27), curtain * 0.6);
		s.colour = room;
		s.own = mix(vec3(0.0), skyAt(normalize(back)) * 0.62, thrown);
		s.own += home * uNight * vec3(0.98, 0.73, 0.43) * (0.55 + 0.28 * curtain + 0.2 * noise2(vec2(seed, 2.0)));
		s.gloss = 0.55;
	} else if (${is("facade")}) {
		// A whole front seen from far off: floor over floor of windows, some of them lit by night.
		vec2 cell = vec2(1.9 + 0.8 * fract(seed * 0.21), 3.1 + 0.5 * fract(seed * 0.47));
		vec2 at = g / cell;
		vec2 in_ = abs(fract(at) - 0.5);
		float strip = step(0.55, fract(seed * 0.73));
		float w = 0.5 * fwidth(at.x) + 0.01;
		float pane = smoothstep(0.34 + w, 0.34 - w, in_.x) * smoothstep(0.3 + w, 0.3 - w, in_.y);
		pane = mix(pane, smoothstep(0.3 + w, 0.3 - w, in_.y), strip);
		float own = hash(vec3(floor(at), seed));
		s.colour = mix(tint, mix(vec3(0.19, 0.22, 0.25), vec3(0.34, 0.38, 0.41), own), pane * 0.86);
		s.own = pane * step(0.52, own) * uNight * mix(vec3(0.62, 0.5, 0.32), vec3(0.5, 0.52, 0.5), step(0.8, own)) * 0.8;
		s.lies = 0.0;
	} else if (${is("water")}) {
		// Running over a rim or lying in a basin, with the sky in it.
		vec3 back = reflect(-view, normalize(n + vec3(0.09 * (noise2(g * 9.0 + uClock * 0.9) - 0.5), 0.0, 0.09 * (noise2(g * 9.0 - uClock * 0.7 + 5.0) - 0.5))));
		back.y = abs(back.y) + 0.03;
		float thrown = 0.12 + 0.88 * pow(1.0 - max(dot(view, n), 0.0), 3.0);
		s.colour = mix(vec3(0.2, 0.25, 0.25), vec3(0.62, 0.66, 0.67), 1.0 - abs(n.y));
		s.own = skyAt(normalize(back)) * 0.7 * thrown;
		s.gloss = 0.6;
		s.lies = 0.0;
	} else if (${is("asphalt")}) {
		// Rolled out in patches of different years, with a dark seam round each and pale grit in it.
		float patch_ = floor(noise2(floor(g / vec2(4.7, 2.3)) * 7.0 + seed) * 5.0) / 5.0;
		s.colour *= 0.86 + 0.12 * patch_ + 0.16 * fbm2(q * 0.9);
		s.colour *= 1.0 + (noise2(q * 170.0) - 0.5) * 0.5 * distinct(0.007, px);
		vec2 in_ = (0.5 - abs(fract(g / vec2(4.7, 2.3)) - 0.5)) * vec2(4.7, 2.3) + 0.012 * (noise2(q * 5.0) - 0.5);
		float seam = 1.0 - smoothstep(0.004, 0.01 + px, min(in_.x, in_.y));
		s.colour *= 1.0 - 0.26 * seam * distinct(0.06, px);
		s.relief = 0.0016 * noise2(q * 170.0) * distinct(0.007, px);
	} else if (${is("paving")}) {
		bool slabs = seed > 127.5;
		vec2 size = slabs ? vec2(0.9, 0.6) : vec2(0.3);
		vec2 c = g / size;
		if (slabs) c.x += 0.5 * mod(floor(c.y), 2.0);
		vec2 in_ = (0.5 - abs(fract(c) - 0.5)) * size;
		float edge = min(in_.x, in_.y);
		float own = hash(vec3(floor(c), seed));
		float seen = distinct(size.y * 1.3, px);
		float joint = (1.0 - smoothstep(0.002, 0.005 + px, edge)) * distinct(size.y * 0.7, px);
		s.colour *= mix(1.0, 0.87 + 0.24 * own, seen) * (0.92 + 0.16 * fbm2(q * 0.7));
		s.colour *= 1.0 - 0.12 * smoothstep(0.55, 0.8, fbm2(q * 1.9 + 4.0));
		s.colour *= 1.0 + (noise2(q * 120.0) - 0.5) * 0.14 * distinct(0.009, px);
		s.colour *= 1.0 - 0.42 * joint;
		s.relief = -0.002 * joint;
	} else if (${is("tactile")}) {
		// Blocks of 30 cm: studs, seed 0, or staggered ones, 1; and one long bar, 2.
		vec2 in_ = 0.5 - abs(fract(g / 0.3) - 0.5);
		float joint = (1.0 - smoothstep(0.004, 0.012 + px / 0.3, min(in_.x, in_.y))) * distinct(0.2, px);
		vec2 d = g / 0.06;
		if (seed > 0.5 && seed < 1.5) d.x += 0.5 * mod(floor(d.y), 2.0);
		float stud = seed > 1.5 ? 0.0 : smoothstep(0.34 + px / 0.06, 0.24 - px / 0.06, length(fract(d) - 0.5));
		float close_ = distinct(0.05, px);
		s.colour *= (0.9 + 0.16 * fbm2(q * 1.7)) * (1.0 + 0.1 * (stud - 0.27) * close_) * (1.0 - 0.3 * joint);
		s.relief = 0.005 * stud * close_;
	} else if (${is("ballast")}) {
		vec2 c = q * vec2(21.0, 23.0);
		vec2 id = floor(c);
		float near_ = 9.0, own = 0.0, next_ = 9.0;
		// (One mostly looks along it: stones are told apart across that for longer.)
		vec2 across = fwidth(q);
		float least = max(min(across.x, across.y), 0.4 * px);
		float seen = distinct(0.075, least);
		if (seen > 0.0) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
			vec2 at = id + vec2(float(i), float(j));
			vec2 off = at + 0.5 + 0.38 * (vec2(hash(vec3(at, 1.0)), hash(vec3(at, 2.0))) * 2.0 - 1.0) - c;
			float far_ = dot(off, off);
			if (far_ < near_) { next_ = near_; near_ = far_; own = hash(vec3(at, 3.0)); } else next_ = min(next_, far_);
		}
		float gap = seen > 0.0 ? smoothstep(0.0, 0.34, sqrt(next_) - sqrt(near_)) : 0.75;
		s.colour *= mix(0.8, (0.74 + 0.42 * own) * mix(0.42, 1.0, gap), seen);
		// (Further off heaps of it are seen, where single stones no longer are.)
		s.colour *= 1.0 + (noise2(q * vec2(9.0, 7.0)) - 0.5) * 0.4 * distinct(0.13, least) + (noise2(q * 3.1 + 5.0) - 0.5) * 0.24 * distinct(0.34, least);
		s.colour *= 0.92 + 0.16 * fbm2(q * 0.6);
		s.relief = seen * gap * 0.022 * (0.6 + 0.6 * own);
		s.lies = 0.8;
	} else if (${is("corrugated")}) {
		float wave = sin(g.x * 6.2832 / 0.13);
		float seen = distinct(0.13, px);
		float sheet_ = floor(g.x / 0.78);
		float own = hash(vec3(sheet_, floor(g.y / 1.7), seed));
		s.colour *= mix(1.0, 0.9 + 0.2 * own, distinct(0.9, px)) * (1.0 - 0.16 * seen * (0.5 - 0.5 * wave));
		// Rain has drawn dark lines down it, and moss sits in it here and there.
		s.colour *= 1.0 - 0.2 * smoothstep(0.45, 0.8, noise2(vec2(g.x * 5.0, g.y * 0.35 + seed)));
		s.colour = mix(s.colour, s.colour * vec3(0.8, 0.84, 0.72), smoothstep(0.55, 0.75, fbm2(g * 0.8 + seed)) * 0.7);
		s.colour *= 1.0 - 0.35 * within_((fract(g.y / 1.7) - 0.5) * 1.7, 0.012, px) * distinct(0.5, px);
		s.relief = 0.017 * wave * seen;
		s.gloss = 0.06;
	} else if (${is("folded")}) {
		// Deep troughs: level on top and at the foot, and steep between.
		float at = abs(inRow(g.x, 0.42)) * 2.0;
		float seen = distinct(0.42, px);
		float high = smoothstep(0.36, 0.64, at);
		s.colour *= mix(0.9, mix(0.72, 1.06, high), seen) * (0.95 + 0.1 * noise2(vec2(g.x * 2.4, g.y * 0.5 + seed)));
		s.relief = 0.1 * high * seen;
		s.gloss = 0.16;
	} else if (${is("tile")}) {
		vec2 c = g / 0.15;
		vec2 in_ = (0.5 - abs(fract(c) - 0.5)) * 0.15;
		float joint = (1.0 - smoothstep(0.0015, 0.0035 + px, min(in_.x, in_.y))) * distinct(0.1, px);
		s.colour *= (0.95 + 0.08 * hash(vec3(floor(c), seed)) * distinct(0.15, px)) * (0.93 + 0.12 * fbm2(q * 0.6)) * (1.0 - 0.32 * joint);
		s.relief = -0.0015 * joint;
		s.gloss = 0.35;
	} else if (${is("rusty")}) {
		float much = seed / 255.0;
		float broken = fbm2(q * 5.3) * 0.62 + noise2(q * 23.0) * 0.38 * distinct(0.05, px) + 0.19 * (1.0 - distinct(0.05, px));
		float bare = smoothstep(0.86 - 0.42 * much, 0.92 - 0.42 * much, broken);
		float run = smoothstep(0.5, 0.8, noise2(vec2(q.x * 9.0, q.y * 0.8)));
		s.colour *= 0.94 + 0.1 * noise2(q * 2.3);
		s.colour = mix(s.colour, s.colour * vec3(0.8, 0.68, 0.58), 0.5 * much * run);
		s.colour = mix(s.colour, vec3(0.34, 0.235, 0.18) * (0.7 + 0.6 * noise2(q * 31.0)), bare * (0.45 + 0.55 * much));
		s.relief = -0.0012 * bare * distinct(0.05, px);
		s.gloss = 0.16 * (1.0 - bare);
	} else if (${is("lettered")}) {
		int kind = int(seed / 32.0);
		bool lit = kind > 3;
		float much = g.y > 30.0 ? 0.0 : inked(fract(g), hash(vec3(floor(g.x), mod(seed, 32.0), 5.0)), kind & 3, px);
		float bright = dot(tint, vec3(0.3, 0.59, 0.11));
		vec3 ink = bright > 0.42 ? vec3(0.15, 0.15, 0.16) : lit && bright < 0.17 ? vec3(0.78, 0.65, 0.42) : vec3(0.75, 0.745, 0.72);
		if (!lit) s.colour *= 0.95 + 0.08 * noise2(q * 2.3);
		s.colour = mix(s.colour, ink, much * 0.94);
		s.gloss = lit ? 0.0 : 0.12;
		if (lit) {
			float on = min(uLampColour.r, 1.0);
			s.own = s.colour * (0.22 + 0.72 * on);
			// (Its own light is all that one sees of it: with that of the lamps round it nothing on it could be told.)
			s.colour *= 1.0 - 0.8 * on;
		}
		s.lies = 0.0;
	} else if (${is("dark")}) s.colour = vec3(0.09, 0.085, 0.08);
	return s;
}
`;

/** How much what is wet shines, whichever way it looks: paint and iron, tiles, wood, stone, and what drinks it up. */
const slick = `${is("paint", "iron", "slate", "smoked-tile", "tile", "folded")} ? 0.8 : ${is("timber", "planks", "flat-tile", "clay", "siding", "slats", "rusty", "corrugated", "tactile", "paving", "asphalt")} ? 0.42 : ${is("ashlar", "concrete")} ? 0.24 : ${is("glass", "water", "lamp", "paper", "leaves", "cloth", "facade", "lettered")} ? 0.0 : 0.13`;
/**
 * `light`: `common`, `groundNoise`, `shadowGlsl` and `landLight`; `overhead`: see ./lying.ts. `sheltered`: how far a place has a
 * large roof over it, 0 to 1, as GLSL of `at`: the blue of the sky does not get there, but what the ground about it throws up.
 * `place`: where on the ground a place of the scene is, as GLSL of `vWorld`, for a ground that goes by.
 */
export const builtFragment = (
	light: string,
	overhead: string,
	sheltered = "",
	place = "vWorld",
) => /* glsl */ `
${light}
${overhead}
${snowGlsl}
${wetGlsl}
${masonryGlsl}
${lampsGlsl}
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vGrain;
varying vec3 vTint;
varying float vOpen;
flat varying vec2 vStuff;
${skin}
void main() {
	int stuff = int(vStuff.x);
	vec3 flat_ = normalize(vNormal);
	vec3 at = ${place};
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec2 spread = fwidth(vGrain);
	float px = max(max(spread.x, spread.y), 1e-4);
	Skin s = skinOf(stuff, vGrain, vTint, vStuff.y, px, view, flat_);
	vec3 n = reliefNormal(flat_, dFdx(vWorld), dFdy(vWorld), dFdx(s.relief), dFdy(s.relief), 1.0);
	float shade = shadowAt(vWorld, flat_);
	// Near the ground it is damp and splashed; under the eaves there is less of the sky.
	float foot = 1.0 - smoothstep(0.0, 0.7, at.y + 0.3 * (noise2(at.xz * 1.7 + at.y) - 0.5));
	vec3 colour = s.colour * (1.0 - 0.16 * foot * (1.0 - abs(flat_.y)));
	// What the sun throws on the ground comes up again, on walls in the shade too.
	vec3 thrown = uSunColour * uSunStrength * max(uSunDir.y, 0.0) * vec3(0.2, 0.185, 0.16) * (0.5 - 0.5 * flat_.y);
	vec3 fall = (litWith(n, shade) + thrown) * mix(0.42, 1.0, vOpen) + lampsOn(at, n);
${
	sheltered &&
	`	float shelter = ${sheltered};
	fall = mix(fall, vec3(dot(fall, vec3(0.3, 0.59, 0.11))) * vec3(1.01, 1.0, 0.965), 0.62 * shelter);
	// (From under it a roof is lit by the sunny ground on both sides.)
	fall += max(-flat_.y, 0.0) * (0.34 * vec3(dot(uSkyAmbient, vec3(0.34))) + uSunColour * uSunStrength * max(uSunDir.y, 0.0) * vec3(0.17, 0.165, 0.155));`
}
	float roofed = uWet > 0.0 ? roofedAt(at) : 0.0;
	vec3 seen = weathered(colour * fall, flat_, view, fall, s.lies * vOpen * (1.0 - roofed));
	float level = smoothstep(0.93, 0.99, flat_.y) * smoothstep(3.0, 1.5, at.y);
	float drenched = uWet * (1.0 - uCover) * (1.0 - roofed) * vOpen;
	if (drenched > 0.02) {
		float slick = ${slick};
		if (level > 0.0 && slick > 0.0) seen = mix(seen, wetted(seen, at, flat_, view, px, 0.45 + 0.5 * slick, 0.0, roofed, 0.0), level);
		// Drops that hang on it, each with a light in it; and the lamps, drawn out where it is smooth.
		vec2 bead = vGrain * 95.0;
		vec2 id = floor(bead);
		vec2 off = fract(bead) - 0.5 - 0.5 * (vec2(hash(vec3(id, 3.0)), hash(vec3(id, 9.0))) - 0.5);
		float size = 0.1 + 0.26 * hash(vec3(id, 5.0));
		float round_ = max(0.0, 1.0 - dot(off, off) / (size * size));
		float drop = step(0.45, hash(vec3(id, 7.0))) * sqrt(round_) * distinct(0.007, px) * (1.0 - level);
		float high = drop * size / 95.0;
		vec3 wet_ = reliefNormal(n, dFdx(vWorld), dFdy(vWorld), dFdx(high), dFdy(high), 0.8);
		float thrown = 0.03 + 0.97 * pow(1.0 - max(dot(wet_, view), 0.0), 5.0);
		vec3 back = reflect(-view, wet_);
		vec3 way;
		vec3 lamp = lampsAt(at, way);
		float glance = pow(max(dot(wet_, normalize(way + view)), 0.0), 90.0);
		seen = mix(seen, skyAt(vec3(back.x, abs(back.y), back.z)) * 0.8, drenched * slick * (1.0 - level) * min(0.75 * thrown + 0.3 * drop, 1.0));
		seen += drenched * slick * lamp * glance * 1.6;
	}
	if (s.gloss > 0.0) seen += uSunColour * uSunStrength * pow(max(dot(n, normalize(uSunDir + view)), 0.0), 60.0) * s.gloss * (1.0 - shade * uShadowStrength);
	seen += s.own;
	gl_FragColor = vec4(fogged(seen, dist, view), 1.0);
}
`;
