/** What an open ground is laid with, and the land that it goes over into. */
import type { Floor } from "../../algorithms/grounds";
import { meadowGround } from "../grass/glsl";
import { masonryGlsl } from "../masonry/glsl";
import { cobblesGlsl, litterGlsl, mossGlsl } from "../woodland/floor";
import { lampsGlsl } from "./lamps";
import { snowGlsl, wetGlsl } from "./lying";

/** `light`: `common`, `groundNoise` and `landLight`; `overhead`: see ./lying.ts. The snow raises it. */
export const floorVertex = (light: string, overhead: string) => /* glsl */ `
${light}
${overhead}
${snowGlsl}
/** Metres in from the paving's edge (less than 0 outside), metres from the shore, and how thick the woods are. */
attribute vec3 aInfo;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vInfo;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	if (uCover > 0.0)
		world.y += uCover * snowDeep(world.xz) * smoothstep(0.0, 0.8, aInfo.y) * smoothstep(54.0, 40.0, max(abs(world.x), abs(world.z)));
	vWorld = world.xyz;
	vNormal = normal;
	vInfo = aInfo;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
/** What is laid in pieces: whoever has the ground brings its layers along (../floors). */
type InPieces = "cobbles" | "slabs" | "tiles";
/** `Laid laidAt(p, px, covers)`, of all else: its colour, how far it stands out, and how much of it is joint. */
const laid: Record<Exclude<Floor, InPieces>, string> = {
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

/** How smooth each is when it is wet, for what one sees in it. */
const smooth: Record<Floor, string> = {
	cobbles: "0.8",
	slabs: "1.0",
	tiles: "0.85",
	asphalt: "0.9",
	earth: "0.3",
	gravel: "0.2",
	grass: "0.0",
	sand: "0.25",
};
/** Metres that what is painted stands out from how it lies on the whole: so far it is out of the water round it. */
const rises: Record<keyof typeof laid, string> = {
	asphalt: "s.relief - 0.0007",
	earth: "0.5 * (s.relief - 0.008)",
	gravel: "s.relief - 0.003",
	grass: "0.0",
	// (Its ripples are washed flat where water stands.)
	sand: "0.15 * (s.relief - 0.006)",
};
/** Down at the water the turf gives way to wet earth and pebbles. */
const muddy = /* glsl */ `
	float mud = smoothstep(0.62, 0.12, vInfo.y + 0.7 * (fbm2(p * 1.3 + 9.0) - 0.5));
	if (mud > 0.0) {
		vec3 earth_ = mix(vec3(0.33, 0.29, 0.23), vec3(0.47, 0.43, 0.35), fbm2(p * 2.1)) * (0.86 + 0.28 * noise2(p * 19.0) * distinct(0.06, px));
		vec2 lie_;
		vec4 pebbles_ = strewnStones(p + 7.0, 0.07, covers, 29.0, lie_);
		earth_ = mix(earth_, vec3(0.5, 0.48, 0.43) * pebbles_.x, 0.7 * max(lie_.x, lie_.y) * smoothstep(0.42, 0.66, fbm2(p * 1.1 + 3.0)));
		// Wet, and so the darker, where the water laps.
		earth_ *= mix(0.72, 1.0, smoothstep(0.02, 0.4, vInfo.y));
		s = Laid(mix(s.colour, earth_, mud), mix(s.relief, 0.004 * pebbles_.x, mud), s.joint);
	}
`;

const isPainted = (floor: Floor): floor is keyof typeof laid =>
	Object.hasOwn(laid, floor);
/** The same of what is laid in pieces. Its derivatives are taken everywhere, for a pixel may be half on it. */
const inPieces = /* glsl */ `
	Floor floor_;
	floorAt(vec3(p, 0.0), -view.xzy, floor_);`;

export const floorFragment = (
	light: string,
	overhead: string,
	floor: Floor,
	/** The layers of a floor that is laid in pieces (../floors/glsl.ts). */
	layers: string | undefined,
	land: "turf" | "earth" | "sand",
	/** How it ends at a river or a pond, if there is one: cut off at the edge, or as a slope that goes on under the water. */
	bank?: "cut" | "slope",
) => /* glsl */ `
${light}
${masonryGlsl}
${overhead}
${snowGlsl}
${wetGlsl}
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
${
	isPainted(floor)
		? `Laid laidAt(vec2 p, float px, float covers) {${laid[floor]}
}`
		: layers
}
${floor === "sand" || land === "turf" ? "" : `Laid landAt(vec2 p, float px, float covers) {${laid[land]}\n}`}
void main() {
	${bank === "cut" ? "if (vInfo.y < 0.0) discard;" : ""}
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
	/** Which way what is laid in pieces looks there, and metres that it stands out. */
	vec3 leans = vec3(0.0);
	float high = 0.0;${
		isPainted(floor)
			? `
	if (paved > 0.0) s = laidAt(p, px, covers);
	high = ${rises[floor]};`
			: `${inPieces}
	s = Laid(floor_.colour, 0.0, clamp((1.0 - floor_.open) / 0.38, 0.0, 1.0));
	leans = vec3(floor_.n.x, 0.0, floor_.n.y) * paved;
	high = floor_.high;`
	}
	if (paved < 1.0) {
		Laid out_ = ${land === "turf" ? "Laid(turfAt(p, px, covers), 0.0, 1.0)" : floor === "sand" && land === "sand" ? "laidAt(p, px, covers)" : "landAt(p, px, covers)"};
		if (wooded_ > 0.0) {
			Litter lying = forestFloor(p, covers);
			out_.colour = mix(out_.colour, lying.colour, 0.85 * wooded_);
		}
		s = Laid(mix(out_.colour, s.colour, paved), mix(out_.relief, s.relief, paved), mix(out_.joint, s.joint, paved));
	}
	${bank === "slope" ? muddy : ""}
	// Trodden paler in the middle, dirt and moss along the edges.
	s.colour *= 0.9 + 0.2 * fbm2(p * 0.33 + 3.0);
	float roofed = overheadAt(p).b;
	float snowy = 0.0;
	float trod = treadAt(p);
	vec3 snow = SNOW;
	if (uCover > 0.0) {
		float deep = snowDeep(p);
		float gone = troddenAt(p, overheadAt(p).g);
		snowy = uCover * smoothstep(0.35, 0.75, flat_.y) * smoothstep(0.02, 0.09, deep / max(uDeep, 0.001)) * step(0.0005, uDeep) * smoothstep(-0.05, 0.25, vInfo.y);
		// Where they have gone it is pressed down and grey, and here and there one sees what lies under it.
		// (Those are of before: it has snowed on them since.)
		float steps_ = gone > 0.0 ? 0.45 * footprints(p) * smoothstep(0.1, 0.7, gone) * distinct(0.05, px) : 0.0;
		float through = gone * smoothstep(0.56, 0.74, fbm2(p * 1.9 + 4.0)) * smoothstep(0.2, 0.05, uDeep);
		snow = mix(SNOW * (0.95 + 0.07 * noise2(p * 1.3)), vec3(0.69, 0.7, 0.735) * (0.88 + 0.24 * fbm2(p * 3.1)), 0.85 * gone);
		snow *= 1.0 - 0.2 * steps_;
		snow = mix(snow, s.colour * 0.8, 0.42 * max(through, 0.3 * steps_));
		// (Pressed together it is darker, and what is heaped up beside it is loose.)
		float pressed = trod * smoothstep(0.0, 0.05, uDeep);
		snow *= 1.0 - 0.42 * smoothstep(0.0, 0.02, -pressed);
		float lies = deep * smoothstep(0.0, 0.8, vInfo.y) - 0.009 * steps_ + pressed + (0.006 * noise2(p * 7.0) + 0.002 * noise2(p * 31.0)) * distinct(0.04, px);
		s.relief = mix(s.relief, lies, snowy);
	}
${
	floor === "sand"
		? `	s.relief += trod * paved * (1.0 - snowy);
	s.colour *= 1.0 - 0.32 * smoothstep(0.0, 0.014, -trod) * paved;
`
		: ""
}	vec3 n = reliefNormal(vec3(0.0, 1.0, 0.0) * step(0.999, flat_.y) + flat_ * step(flat_.y, 0.999), dFdx(vWorld), dFdy(vWorld), dFdx(s.relief), dFdy(s.relief), 1.0);
	n = normalize(n + leans * (1.0 - snowy));
	float shade = shadowAt(vWorld, flat_);
	vec3 fall = litWith(n, shade) + lampsOn(vWorld, n);
	vec3 seen = mix(s.colour * (1.0 - 0.2 * uWet * (1.0 - roofed)), snow, snowy) * fall;
	if (snowy > 0.0) seen += snowy * uSunColour * uSunStrength * glinting(p, view, px) * (1.0 - shade * uShadowStrength) * 0.6;
	seen = wetted(seen, vWorld, flat_, view, px, mix(${land === "turf" ? "0.0" : "0.2"}, ${smooth[floor]}, paved) * (1.0 - 0.5 * s.joint), mix(${land === "turf" ? "0.0" : "0.8"}, ${floor === "grass" ? "0.0" : "1.0"}, paved) * smoothstep(0.0, 0.5, vInfo.y), roofed, high);
	gl_FragColor = vec4(fogged(seen, dist, view), 1.0);
}
`;
