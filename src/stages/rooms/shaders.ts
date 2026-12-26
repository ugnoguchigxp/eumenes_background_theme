/**
 * How a room that is made from values is drawn. The sky's light comes in at each of its openings, as far as a place sees
 * them past walls and pillars (`uSight`, ../../algorithms/rooms/light.ts); the sun by its map of shadows; what the walls
 * throw back by how much light there is about; and each lamp by itself.
 */
import type { Light as Opening, Sight } from "../../algorithms/rooms";
import type { V } from "../../algorithms/vector";
import { landLight } from "../../parts/climate/glsl";
import { floorGlsl, type Layers } from "../../parts/floors/glsl";
import { skinFragment } from "../../parts/household/skin-glsl";
import { laidLooks } from "../../parts/rooms/kinds";
import { laidGlsl } from "../../parts/rooms/looks-glsl";
import { shadowGlsl, type ShadowMap } from "../../parts/sun-shadows";
import { opening, outGlsl, quadGlsl, shownGlsl } from "../room-glsl";

const f = (n: number) => n.toFixed(3);
const vec = (v: readonly number[]) => v.map(f).join(", ");
/** The sun's map over all of the room. */
export const shadowMapOf = (reach: number): ShadowMap => ({
	size: 2048,
	half: reach + 0.9,
	away: 18,
	far: 36,
	soft: 0.04,
	lift: 0.01,
	bias: 0.01,
});

export type Lit = {
	at: V;
	round: number;
	colour: readonly [number, number, number];
	much: number;
};

export function shadersOf(
	shadow: ShadowMap,
	lights: readonly Opening[],
	lamps: readonly Lit[],
	{ size, from, step }: Sight,
	/** The colour that what is lit glows in. */
	glow: readonly [number, number, number] = [1, 0.88, 0.7],
) {
	/** One value of the map, by its number. */
	const value = (m: number) =>
		`sightAt(at, ${Math.floor(m / 4)}).${"rgba"[m % 4]}`;
	const [day, night] = [0, 1].map((k) => lights.length + lamps.length + k) as [
		number,
		number,
	];
	const sight = /* glsl */ `
uniform highp sampler3D uSight;
vec4 sightAt(vec3 at, int layer) {
	vec2 on = (at.xz - vec2(${vec(from)})) / ${f(step)} + 0.5;
	return textureLod(uSight, vec3(on / vec2(${f(size[0])}, ${f(size[1])}), (float(layer) + 0.5) / ${f(size[2])}), 0.0);
}
`;
	const openings = /* glsl */ `
${quadGlsl}
${sight}
/** How much of the light of the sky a face at a place gets through the openings, 0 to 1. */
float openTo(vec3 here, vec3 n) {
	float open = 0.0;
	// (Whether it is seen is looked up a hand's breadth before the wall: right at it the map is half beyond.)
	vec3 at = here + n * 0.06;
${lights
	.map(
		({ corners, through }, m) =>
			`	open += ${f(through)} * ${value(m)} * ${opening(...corners).replace("quad(at,", "quad(here,")};`,
	)
	.join("\n")}
	return min(open, 1.0);
}
/** How much light the walls throw back there, next to the mean of the room: that of the day, and that of the lamps. */
vec2 backAt(vec3 at) { return 2.0 * vec2(${value(day)}, ${value(night)}); }
`;
	// (A list of none cannot be written: a room without a lamp has a dark one.)
	const hung: readonly Lit[] = lamps.length
		? lamps
		: [{ at: [0, 2, 0], round: 0.1, much: 0, colour: [0, 0, 0] }];
	const n = hung.length;
	const lampGlsl = /* glsl */ `
const vec4 LAMPS[${n}] = vec4[${n}](${hung.map(({ at, round }) => `vec4(${vec([...at, round])})`).join(", ")});
const vec4 LAMPLIGHT[${n}] = vec4[${n}](${hung.map(({ colour, much }) => `vec4(${vec([...colour, much])})`).join(", ")});
float lampSeen(int i, vec3 at) {
${lamps.map((_, i) => `	if (i == ${i}) return ${value(lights.length + i)};`).join("\n")}
	return 1.0;
}
`;
	const { lit, paper } = laidLooks;
	/** What a place is like before any light falls on it, painted on by what it is of. */
	const painted = /* glsl */ `
	Skin s = skinAt();
	int look = int(vKind.y + 0.5);
	vec3 dx = dFdx(vAt), dy = dFdy(vAt);
	vec3 n = s.height == 0.0 ? face : reliefNormal(face, dx, dy, dFdx(s.height), dFdy(s.height), 0.03);
	vec3 colour = laid(s.colour, look, face.y);
	float metal = s.metal, rough = s.rough, hides = s.hides, open = 1.0, sheen = 0.0;
	bool isRed = look == 0 && s.colour.r > 0.7 && s.colour.g < 0.3;`;
	/** The same of a floor that is laid (./floors.ts). Its sides are plain. */
	const laidAs = ({ pile }: Layers) => /* glsl */ `
	const int look = 0;
	const bool isRed = false;
	vec3 colour = uFloorTones[0] * 0.7, n = face;
	float metal = 0.0, rough = 0.95, hides = 1.0, open = 1.0, sheen = 0.0;
	Floor f;
	mat2 about = mat2(uFloorTurned.x, uFloorTurned.y, -uFloorTurned.y, uFloorTurned.x);
	bool there = floorAt(vec3(about * (vAt.xz - uFloorMiddle.xy), vAt.y - uFloorMiddle.z), -vec3(about * view.xz, view.y), f);
	if (face.y > 0.5${pile ? " || abs(face.y) < 0.5" : ""}) {
		if (!there) discard;
		colour = f.colour;
		n = normalize(vec3(f.n.xy * about, f.n.z).xzy);
		metal = f.metal;
		rough = f.rough;
		open = f.open;
		sheen = f.sheen;
	}
	${
		pile
			? /* glsl */ `
	// (What stands in the pile is hidden only by the tufts before it.)
	vec4 depth = uFloorSeen * vec4(vAt - view * (f.below / max(view.y, 0.02)), 1.0);
	gl_FragDepth = depth.z / depth.w * 0.5 + 0.5;`
			: ""
	}`;
	/** `floor`: the layers of the one that it is for; without them it is for all that is painted. */
	const fragmentOf = (floor?: Layers) => /* glsl */ `
varying vec3 vAt;
varying vec4 vFace;
${outGlsl}
uniform vec3 uOpenLight;
uniform vec3 uBounce;
uniform vec3 uHorizon;
/** The lamps' light, and what the walls throw back of it. */
uniform float uLamp;
uniform vec3 uLampBounce;
${floor ? "" : skinFragment}
${shadowGlsl(shadow)}
${landLight}
${openings}
${lampGlsl}
${shownGlsl}
${
	floor
		? `${floorGlsl(floor)}
/** Where its middle is, along x and z, and how high the foot of its pile lies. */
uniform vec3 uFloorMiddle;
/** How far it is turned about that: the cosine and the sine. */
uniform vec2 uFloorTurned;
/** From a place of the room to one of the picture. */
uniform mat4 uFloorSeen;`
		: laidGlsl
}
void main() {
	vec3 face = normalize(vFace.xyz);
	if (!gl_FrontFacing) face = -face;
	vec3 view = normalize(cameraPosition - vAt);
	${floor ? laidAs(floor) : painted}
	n = normalize(n + view * max(0.0, 0.04 - dot(n, view)));
	float shade = shadowAt(vAt, face);
	colour *= 1.0 - metal * 0.25;
	// Where things meet less of the light from all round comes.
	float near = mix(0.3, 1.0, vFace.a) * open;
	vec3 back = backAt(vAt + n * 0.06).x * uBounce + backAt(vAt + n * 0.06).y * uLampBounce;
	vec3 light = uOpenLight * openTo(vAt, n) + back * (0.8 - 0.2 * n.y);
	light *= near;
	light += uSunColour * (uSunStrength * sunFacing(n) * (1.0 - shade * uShadowStrength) * step(0.05, uShadowStrength) * mix(0.6, 1.0, open));
	float gloss = pow(1.0 - clamp(rough, 0.0, 1.0), 3.0);
	float edge = pow(1.0 - max(dot(n, view), 0.0), 4.0);
	vec3 mirrored = reflect(-view, n);
	vec3 shine = vec3(0.0);
	for (int i = 0; i < ${n}; i++) {
		vec3 to = LAMPS[i].xyz - vAt;
		float far = dot(to, to);
		float d = sqrt(far);
		vec3 lamp = LAMPLIGHT[i].rgb * (LAMPLIGHT[i].a * uLamp * lampSeen(i, vAt + n * 0.06));
		light += lamp * (0.3 + 0.7 * max(dot(n, to / d), 0.0)) / (0.55 + far) * mix(0.55, 1.0, near);
		shine += lamp * pow(max(dot(mirrored, to / d), 0.0), 60.0) / (1.0 + 0.3 * far);
	}
	// (Fluff at the rim of what one sees catches light from behind.)
	vec3 lit_ = colour * light * (1.0 + 1.2 * sheen * edge);
	// What is lit is bright itself; and paper in a window is, by the day behind it.
	if (look == ${lit}) lit_ = colour * (light * 0.45 + vec3(${vec(glow)}) * uLamp * 0.62);
	if (look == ${paper}) lit_ = colour * (light * 0.6 + uOpenLight * 0.3 + uSunColour * uSunStrength * 0.1);
	if (isRed) lit_ += colour * (0.12 + uLamp * 0.5);
	// A little is mirrored off what is smooth: the windows' light, and the lamps.
	lit_ += gloss * light * (0.04 + edge * 0.6);
	lit_ += gloss * shine * 0.16;
	gl_FragColor = vec4(shown(lit_), clamp(hides + edge * 0.35, 0.0, 1.0));
}
`;
	const people = /* glsl */ `
uniform float uLampShown;
${openings}
${lampGlsl}
vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) {
	light *= 0.8 + 0.6 * openTo(at, vec3(0.0, 0.0, 1.0));
	vec3 sum = vec3(0.0);
	way = vec3(0.0);
	float all = 1e-4;
	for (int i = 0; i < ${n}; i++) {
		vec3 to = LAMPS[i].xyz - at;
		float far = dot(to, to);
		float much = LAMPLIGHT[i].a * lampSeen(i, at) / (0.7 + 0.35 * far);
		sum += LAMPLIGHT[i].rgb * much;
		way += to / sqrt(far) * much;
		all += much;
	}
	// (Most of it comes back from the walls: no face is lit from its brow alone.)
	way = way / all * 0.4;
	return sum * uLampShown;
}
`;
	return { fragmentOf, people };
}

/** Past the windows, out of focus: the sky, a hill, and the leaves of a garden. What is out there is no matter of a room's; but before a gate the ground is paved (`yard`), for a car to come in. */
export const skyFragment = (yard: boolean) => /* glsl */ `
varying vec3 vRay;
${outGlsl}
uniform vec3 uHorizon;
uniform vec3 uSkyTop;
uniform float uOutdoors;
/** (What lies out there is in no shadow that is known of.) */
uniform float uShadowStrength;
uniform sampler3D uNoise;
${landLight}
${shownGlsl}
void main() {
	vec3 d = normalize(vRay);
	// (Round the corner from one wall to the next it is another part of the same garden.)
	bool aside = abs(d.x) > abs(d.z);
	vec2 at = aside ? vec2(d.z, d.y) / max(abs(d.x), 0.05) + vec2(3.7, 0.0) : vec2(d.x, d.y) / max(abs(d.z), 0.05);
	vec3 colour = mix(uHorizon, uSkyTop, smoothstep(0.0, 0.6, d.y)) * 1.35;
	vec3 lit_ = litWith(normalize(vec3(0.2, 0.7, 0.6)), 0.0);
	vec3 white = vec3(0.6, 0.62, 0.66);
	float hill = 0.1 + 0.05 * sin(at.x * 2.1 + 0.6) + 0.02 * sin(at.x * 5.3);
	colour = mix(colour, mix(mix(vec3(0.17, 0.22, 0.17), white, 0.7 * uCover) * lit_, uHorizon, 0.5), 1.0 - smoothstep(-0.006, 0.006, at.y - hill));
	float clump = textureLod(uNoise, vec3(at * 0.9, 0.3), 1.0).r * 0.6 + textureLod(uNoise, vec3(at * 2.3, 0.7), 1.0).r * 0.4;
	float top = 0.0 + 0.24 * (clump - 0.45) + 0.05 * sin(at.x * 3.7 + 2.0);
	vec3 leaves = mix(vec3(0.1, 0.145, 0.085), vec3(0.23, 0.28, 0.16), smoothstep(0.35, 0.7, clump));
	leaves = mix(leaves, white, uCover * smoothstep(0.4, 0.6, clump)) * lit_;
	colour = mix(colour, leaves, 1.0 - smoothstep(-0.02, 0.02, at.y - top));
${
	yard
		? `
	// (Where the way there meets the ground, reckoned from the height of an eye.)
	vec2 ground = vec2(at.x, 1.0) * 1.45 / max(-at.y, 0.02);
	float worn = textureLod(uNoise, vec3(ground * 0.13, 0.5), 1.0).r;
	vec3 paving = mix(vec3(0.225, 0.222, 0.212), vec3(0.275, 0.272, 0.26), worn) * mix(1.0, 0.7, uWet);
	paving = mix(paving, white, 0.85 * uCover) * lit_;
	colour = mix(colour, paving, smoothstep(0.075, 0.115, -at.y));`
		: ""
}
	// (Whoever looks down past the walls sees nothing but dusk there.)
	colour = mix(colour, mix(vec3(0.16, 0.18, 0.16), white, 0.5 * uCover) * lit_, smoothstep(0.25, 0.6, -d.y));
	gl_FragColor = vec4(shown(colour * uOutdoors), 1.0);
}
`;
