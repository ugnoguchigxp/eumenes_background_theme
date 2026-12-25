/** What an open ground is laid with, and the land that it goes over into. */
import type { Floor } from "../../algorithms/grounds";
import { meadowGround } from "../grass/glsl";
import { masonryGlsl } from "../masonry/glsl";
import { rainedGlsl } from "../works/glsl";
import { cobblesGlsl, litterGlsl, mossGlsl } from "../woodland/floor";
import { lampsGlsl } from "./lamps";

export const floorVertex = /* glsl */ `
/** Metres in from the paving's edge (less than 0 outside), metres from the shore, and how thick the woods are. */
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
/** `Laid laidAt(p, px, covers)`: its colour, how far it stands out, and how much of it is joint. */
const laid: Record<Floor, string> = {
	// Small stones set in bows across it, as wide as a man's arms.
	cobbles: /* glsl */ `
	const float BOW = 1.36;
	float col = floor(p.x / BOW);
	float x = (fract(p.x / BOW) - 0.5) * BOW;
	float y = p.y + sqrt(1.1 - x * x);
	float row = floor(y / 0.105);
	float turned_ = atan(x, sqrt(1.1 - x * x)) * 1.05;
	float along = turned_ / 0.108 + 0.5 * mod(row, 2.0) + 0.25 * hash(vec3(row, col, 4.0));
	vec2 in_ = vec2(fract(along) - 0.5, fract(y / 0.105) - 0.5);
	vec3 key = vec3(floor(along), row, col);
	float seen = distinct(0.12, px);
	in_ += (vec2(hash(key), hash(key + 3.0)) - 0.5) * 0.1;
	float edge = 0.5 - max(abs(in_.x), abs(in_.y)) + 0.07 * min(0.0, 0.42 - length(in_));
	float joint = 1.0 - smoothstep(0.03, 0.13 + px * 4.0, edge);
	vec3 rock = mix(vec3(0.46, 0.445, 0.415), vec3(0.56, 0.535, 0.49), hash(key + 5.0));
	rock = mix(rock, vec3(0.43, 0.43, 0.43), step(0.72, hash(key + 7.0)));
	rock *= 0.94 + 0.14 * noise2(p * 47.0) * distinct(0.02, px);
	Laid s;
	s.colour = mix(vec3(0.435, 0.42, 0.388), mix(rock, vec3(0.3, 0.285, 0.25), joint * 0.85), seen);
	s.relief = seen * 0.016 * smoothstep(0.0, 0.3, edge);
	s.joint = joint * seen;
	return s;`,
	slabs: /* glsl */ `
	Masonry m = paving(p, vec2(0.86, 0.52), px);
	return Laid(m.colour * vec3(1.12, 1.1, 1.06), m.relief * 0.6, m.joint);`,
	tiles: /* glsl */ `
	// Bricks in twos, one pair across the next.
	vec2 q = p / 0.215;
	vec2 cell = floor(q);
	bool across = mod(cell.x + cell.y, 2.0) < 1.0;
	vec2 f = fract(q);
	if (across) f = f.yx;
	float half_ = step(0.5, f.y);
	vec2 in_ = vec2(f.x, fract(f.y * 2.0));
	float own = hash(vec3(cell, half_));
	float seen = distinct(0.2, px);
	float edge = min(min(in_.x, 1.0 - in_.x), 0.5 * min(in_.y, 1.0 - in_.y));
	float joint = 1.0 - smoothstep(0.012, 0.035 + px * 3.0, edge);
	vec3 c = mix(vec3(0.53, 0.42, 0.37), vec3(0.61, 0.52, 0.45), own);
	c = mix(vec3(0.57, 0.47, 0.41), c, seen) * (0.92 + 0.16 * fbm2(p * 0.8));
	return Laid(mix(c, vec3(0.36, 0.33, 0.29), joint * 0.8 * seen), 0.004 * smoothstep(0.0, 0.05, edge) * seen, joint * seen);`,
	asphalt: /* glsl */ `
	float grain = distinct(0.012, px);
	vec3 c = vec3(0.385, 0.385, 0.385) * (0.88 + 0.16 * fbm2(p * 0.45) + 0.1 * fbm2(p * 2.6));
	if (grain > 0.0) c *= 1.0 + 0.5 * (noise2(p * 130.0) - 0.5) * grain;
	float crack = smoothstep(0.018, 0.004, abs(noise2(p * 0.55 + 0.35 * noise2(p * 3.1)) - 0.5)) * smoothstep(0.55, 0.7, noise2(p * 0.21 + 4.0));
	return Laid(c * (1.0 - 0.4 * crack * distinct(0.05, px)), 0.0015 * noise2(p * 70.0) * grain, crack);`,
	earth: /* glsl */ `
	vec2 there;
	vec4 stones_ = strewnStones(p + 31.0, 0.055, covers, 17.0, there);
	vec3 c = mix(vec3(0.45, 0.41, 0.355), vec3(0.59, 0.545, 0.475), fbm2(p * 0.9)) * (0.88 + 0.16 * noise2(p * 11.0) + 0.1 * noise2(p * 43.0) * distinct(0.03, px));
	float grit = max(there.x, there.y) * smoothstep(0.46, 0.7, fbm2(p * 1.7 + 5.0));
	return Laid(mix(c, vec3(0.6, 0.55, 0.47) * stones_.x, 0.75 * grit), 0.01 * fbm2(p * 3.3) + 0.006 * grit, 0.4);`,
	gravel: /* glsl */ `
	vec2 there;
	vec4 stones_ = strewnStones(p, 0.045, covers, 23.0, there);
	vec3 c = mix(vec3(0.4, 0.385, 0.35), vec3(0.72, 0.69, 0.62), stones_.y) * mix(0.45, 1.05, stones_.x);
	// (Farther off than one sees a pebble one still sees that they lie thick here and thin there.)
	float thick_ = 0.5 * noise2(p * 3.1) + 0.5 * noise2(p * 9.0);
	return Laid(mix(vec3(0.42, 0.4, 0.36), c, max(there.x, there.y) * 0.9) * (0.8 + 0.2 * fbm2(p * 0.6) + 0.22 * thick_), 0.006 * stones_.x, 0.3);`,
	grass: /* glsl */ `return Laid(turfAt(p, px, covers), 0.004 * noise2(p * 21.0), 0.8);`,
	sand: /* glsl */ `
	float broad = fbm2(p * 0.35);
	float wave = noise2(vec2(p.x * 1.2 + 2.0 * broad, p.y * 6.5 + 3.0 * broad));
	vec3 c = mix(vec3(0.68, 0.61, 0.5), vec3(0.76, 0.7, 0.58), broad) * (0.94 + 0.1 * wave + 0.08 * (noise2(p * 95.0) - 0.5) * distinct(0.01, px));
	return Laid(c, 0.012 * wave * distinct(0.15, px), 0.5);`,
};

export const floorFragment = (
	light: string,
	floor: Floor,
	land: "turf" | "earth" | "sand",
) => /* glsl */ `
${light}
${masonryGlsl}
${rainedGlsl}
${cobblesGlsl}
${mossGlsl}
${litterGlsl}
${lampsGlsl}
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vInfo;
uniform vec2 uMeadow;
${meadowGround(0.7)}
struct Laid { vec3 colour; float relief; float joint; };
float wooded_;
vec3 turfAt(vec2 p, float px, float covers) {
	Turf turf = meadowGround(p, fbm2(p / 35.0), noise2(p / 1.3), px, wooded_, 1.0, 9.0, length(p - uMeadow));
	return mix(turf.colour, grassFloor(turf.colour, p, covers), matSeen(covers));
}
Laid laidAt(vec2 p, float px, float covers) {${laid[floor]}
}
${floor === "sand" || land === "turf" ? "" : `Laid landAt(vec2 p, float px, float covers) {${laid[land]}\n}`}
void main() {
	vec3 flat_ = normalize(vNormal);
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec2 p = vWorld.xz;
	// (Seen aslant, a pixel is long and narrow: across it one still sees what is lost along it.)
	vec2 spread = vec2(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y))));
	float px = mix(max(spread.x, spread.y), min(spread.x, spread.y), 0.55);
	float covers = 0.0007 * dist / max(dot(view, flat_), 0.03);
	wooded_ = smoothstep(0.25, 0.7, vInfo.z + 0.5 * (fbm2(p / 0.7) - 0.5));
	float ragged = vInfo.x + ${floor === "earth" || floor === "gravel" || floor === "grass" || floor === "sand" ? "1.3 * (fbm2(p * 0.8) - 0.5) + 0.3 * (noise2(p * 5.0) - 0.5)" : "0.0"};
	float paved = smoothstep(-0.03 - px, 0.03 + px, ragged);
	Laid s = Laid(vec3(0.4), 0.0, 0.0);
	if (paved > 0.0) s = laidAt(p, px, covers);
	if (paved < 1.0) {
		Laid out_ = ${land === "turf" ? "Laid(turfAt(p, px, covers), 0.0, 1.0)" : floor === "sand" && land === "sand" ? "laidAt(p, px, covers)" : "landAt(p, px, covers)"};
		if (wooded_ > 0.0) {
			Litter lying = forestFloor(p, covers);
			out_.colour = mix(out_.colour, lying.colour, 0.85 * wooded_);
		}
		s = Laid(mix(out_.colour, s.colour, paved), mix(out_.relief, s.relief, paved), mix(out_.joint, s.joint, paved));
	}
	// Trodden paler in the middle, dirt and moss along the edges.
	s.colour *= 0.9 + 0.2 * fbm2(p * 0.33 + 3.0);
	vec3 n = reliefNormal(flat_, dFdx(vWorld), dFdy(vWorld), dFdx(s.relief), dFdy(s.relief), 1.0);
	float shade = shadowAt(vWorld, flat_);
	vec3 fall = litWith(n, shade) + lampsOn(vWorld, n);
	float snowy = uCover * smoothstep(0.35, 0.75, flat_.y) * (0.82 + 0.18 * smoothstep(0.3, 0.6, fbm2(p * 0.9 + 2.0)));
	vec3 seen = mix(s.colour * (1.0 - 0.24 * uWet), vec3(0.88, 0.89, 0.92), snowy) * fall;
	seen = rained(seen, p, flat_, view, px);
	gl_FragColor = vec4(fogged(seen, dist, view), 1.0);
}
`;
