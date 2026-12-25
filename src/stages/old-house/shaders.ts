/**
 * How the house and what is outside it are drawn. No lamp of three.js lights them: the sky's light comes in at the
 * open front, the doorway and the lattice windows, by how large each looks from a place (so the back is dim and not
 * black); the sun falls in past the walls and the roof by its map of shadows; the fire of the hearth gives its own.
 */
import { landLight } from "../../parts/climate/glsl";
import { looks } from "../../parts/household/kinds";
import { skinFragment, skinVertex } from "../../parts/household/skin-glsl";
import { shadowGlsl, type ShadowMap } from "../../parts/sun-shadows";
import { DOOR, FLOOR, ROOM, type V, WINDOWS, YARD } from "./layout";

/** The sun's map over the house: a texel to 6 mm. */
export const shadowMap: ShadowMap = {
	size: 2048,
	half: 6,
	away: 20,
	far: 40,
	soft: 0.05,
	lift: 0.012,
	bias: 0.012,
};

const vec = (v: V) => `vec3(${v.map((c) => c.toFixed(3)).join(", ")})`;
/** A call for the light of an opening, its corners going round clockwise as one in the room sees them. */
const opening = (a: V, b: V, c: V, d: V) =>
	`quad(at, n, ${[a, b, c, d].map(vec).join(", ")})`;
const { left, right, back, front, eaves } = ROOM;
const rear = WINDOWS.back;
const side = WINDOWS.right;

/**
 * `openTo(at, n)`: how much of the light of the sky a face there gets through the openings, 0 to 1. (Lambert's sum
 * over the sides of each. A lattice keeps back a part of what comes through a window.)
 */
export const openingGlsl = /* glsl */ `
float edge_(vec3 n, vec3 a, vec3 b) {
	vec3 across = cross(a, b);
	float size = length(across);
	return size < 1e-5 ? 0.0 : acos(clamp(dot(a, b), -0.9999, 0.9999)) * dot(n, across / size);
}
float quad(vec3 at, vec3 n, vec3 a, vec3 b, vec3 c, vec3 d) {
	a = normalize(a - at);
	b = normalize(b - at);
	c = normalize(c - at);
	d = normalize(d - at);
	return max(0.0, (edge_(n, a, b) + edge_(n, b, c) + edge_(n, c, d) + edge_(n, d, a)) * 0.159155);
}
float openTo(vec3 at, vec3 n) {
	float open = ${opening([right, 0, front], [right, eaves, front], [left, eaves, front], [left, 0, front])};
	open += 1.4 * ${opening([left, 0, DOOR.to], [left, DOOR.high, DOOR.to], [left, DOOR.high, DOOR.from], [left, 0, DOOR.from])};
	open += 0.9 * ${opening([rear.from, rear.low, back], [rear.from, rear.high, back], [rear.to, rear.high, back], [rear.to, rear.low, back])};
	open += 0.9 * ${opening([right, side.low, side.from], [right, side.high, side.from], [right, side.high, side.to], [right, side.low, side.to])};
	return min(open, 1.0);
}
`;

export const roomVertex = /* glsl */ `
attribute vec4 aNormal;
varying vec3 vAt;
varying vec4 vFace;
${skinVertex}
void main() {
	skinned();
	vFace = aNormal;
	vec4 world = modelMatrix * vec4(position, 1.0);
	vAt = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** What light comes to for the screen. */
const shownGlsl = /* glsl */ `
uniform float uExposure;
vec3 shown(vec3 c) {
	c *= uExposure;
	c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.92);
	// (What is bright goes over softly.)
	c = c / (1.0 + 0.22 * c);
	return pow(max(c * 1.1, vec3(0.0)), vec3(1.0 / 2.2));
}
`;

const common = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColour;
uniform float uSunStrength;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
/** How wet it is out there, and how far snow covers the ground. */
uniform float uWet;
uniform float uCover;
`;

export const roomFragment = /* glsl */ `
varying vec3 vAt;
varying vec4 vFace;
${common}
/** What comes in at the openings, and what the floor and the walls throw back of it. */
uniform vec3 uOpenLight;
uniform vec3 uBounce;
uniform float uOutdoors;
uniform vec3 uHorizon;
uniform vec3 uFireAt;
uniform vec3 uFire;
${skinFragment}
${shadowGlsl(shadowMap, 10)}
${landLight}
${openingGlsl}
${shownGlsl}

/** What shows of it from across a room: the grain of great timbers, straw and cracks in a wall, grit in the floor. */
vec3 worn(vec3 colour, int look) {
	if (look == ${looks.indexOf("wood")} || look == ${looks.indexOf("woodUp")}) {
		vec3 along = look == ${looks.indexOf("wood")} ? vOn : vOn.yzx;
		along += vOwn * vec3(900.0, 517.0, 311.0);
		float streak = noiseOf(along * vec3(0.06, 1.0, 1.0), 34.0, 2, 0.6);
		return colour * mix(0.45, 1.55, streak) * (0.85 + 0.3 * vOwn);
	}
	vec3 mm = vAt * 1000.0;
	if (look == ${looks.indexOf("straw")})
		return colour * mix(0.35, 1.6, noiseOf(vOn * vec3(0.05, 1.0, 1.0), 20.0, 2, 0.6));
	if (look == ${looks.indexOf("basket")}) {
		// Splints over and under one another: rows up its side, and along each the turns of them.
		float row = floor(vOn.x / 34.0);
		float over = sin((vOn.y / 46.0 + mod(row, 2.0)) * 3.14159);
		return colour * mix(1.0, (0.72 + 0.5 * abs(over)) * (0.72 + 0.4 * sin(fract(vOn.x / 34.0) * 3.14159)), seen(34.0));
	}
	if (look == ${looks.indexOf("plaster")}) {
		float straw = smoothstep(0.63, 0.75, noiseOf(mm * vec3(1.0, 2.6, 1.0), 34.0, 1, 0.5));
		float crack = 1.0 - smoothstep(0.002, 0.012, abs(noiseOf(mm, 430.0, 3, 0.6) - 0.5));
		float patch_ = noiseOf(mm, 230.0, 2, 0.6);
		return colour * mix(0.82, 1.14, patch_) * (1.0 + 0.22 * straw) * (1.0 - 0.3 * crack * smoothstep(0.5, 0.65, noiseOf(mm, 900.0, 1, 0.5)));
	}
	if (look == ${looks.indexOf("clay")} || look == ${looks.indexOf("earth")}) {
		float grit = smoothstep(0.22, 0.12, noiseAt(mm, 70.0).g);
		float damp = smoothstep(0.46, 0.66, noiseOf(mm, 610.0, 3, 0.55));
		return colour * (1.0 + 0.35 * grit * seen(40.0)) * mix(1.06, 0.78, damp) * mix(0.9, 1.1, noiseOf(mm, 120.0, 1, 0.5));
	}
	return colour * mix(0.85, 1.15, noiseOf(mm, 420.0, 2, 0.55));
}

void main() {
	Skin s = skinAt();
	vec3 dx = dFdx(vAt);
	vec3 dy = dFdy(vAt);
	vec3 face = normalize(vFace.xyz);
	if (!gl_FrontFacing) face = -face;
	vec3 view = normalize(cameraPosition - vAt);
	vec3 n = s.height == 0.0 ? face : reliefNormal(face, dx, dy, dFdx(s.height), dFdy(s.height), 0.03);
	n = normalize(n + view * max(0.0, 0.04 - dot(n, view)));
	float shade = shadowAt(vAt, face);
	// What is high up is black with smoke.
	vec3 colour = worn(s.colour, int(vKind.y + 0.5));
	colour *= mix(1.0, 0.42, smoothstep(2.1, 4.2, vAt.y));
	colour *= 1.0 - s.metal * 0.3;

	bool indoors = vAt.x > ${(left - 0.02).toFixed(2)} && vAt.x < ${(right + 0.02).toFixed(2)} && vAt.z > ${(back - 0.02).toFixed(2)} && vAt.z < ${front.toFixed(2)};
	vec3 light;
	float puddle = 0.0;
	if (!indoors) {
		light = litWith(n, shade) * uOutdoors;
		// (Not under the eaves all round, nor on what stands upright.)
		float beyond = max(vAt.z - ${front.toFixed(2)}, max(${left.toFixed(2)} - vAt.x, vAt.x - ${right.toFixed(2)}));
		float out_ = smoothstep(${(YARD - ROOM.front - 0.2).toFixed(2)}, ${(YARD - ROOM.front + 0.3).toFixed(2)}, beyond + 0.25 * (noiseOf(vAt * 1000.0, 300.0, 2, 0.5) - 0.5));
		out_ *= smoothstep(0.45, 0.85, face.y);
		colour *= mix(vec3(1.0), vec3(0.52, 0.53, 0.56), uWet * mix(0.25, 1.0, out_));
		puddle = uWet * out_ * smoothstep(0.52, 0.62, noiseOf(vAt * 1000.0, 1300.0, 2, 0.5));
		vec3 snow = vec3(0.52, 0.535, 0.57) * (0.93 + 0.1 * noiseOf(vAt * 1000.0, 420.0, 2, 0.5));
		colour = mix(colour, snow, uCover * out_);
		n = normalize(mix(n, face, uCover * out_));
	}
	else {
		// Where things meet less of the light from all round comes.
		float near = mix(0.3, 1.0, vFace.a);
		if (abs(face.y) < 0.7) near *= mix(0.6, 1.0, smoothstep(0.0, 0.28, vAt.y));
		// (Under the raised floor it is dark.)
		bool under = vAt.y < ${(FLOOR.top - 0.06).toFixed(2)} && vAt.z < ${(FLOOR.front - 0.02).toFixed(2)} && vAt.x > ${(FLOOR.left + 0.02).toFixed(2)};
		light = uOpenLight * openTo(vAt, n) + uBounce * (0.75 - 0.25 * n.y);
		light *= near * (under ? 0.35 : 1.0);
		light += uSunColour * (uSunStrength * sunFacing(n) * (1.0 - shade * uShadowStrength) * step(0.05, uShadowStrength));
		if (!under) {
			vec3 to = uFireAt - vAt;
			float far = dot(to, to);
			light += uFire * (0.12 + 0.88 * max(dot(n, to / sqrt(far)), 0.0)) * mix(0.6, 1.0, near) / (0.3 + far);
		}
	}
	vec3 lit_ = colour * light;
	// A little is mirrored off what is smooth.
	float gloss = pow(1.0 - clamp(s.rough, 0.0, 1.0), 3.0);
	lit_ += gloss * light * (0.04 + pow(1.0 - max(dot(n, view), 0.0), 4.0) * 0.6);
	// (A wet yard shows the sky, most where water stands.)
	float back = pow(1.0 - max(dot(face, view), 0.0), 3.0);
	lit_ = mix(lit_, uHorizon * uOutdoors * 0.6, puddle * (0.12 + 0.6 * back));
	gl_FragColor = vec4(shown(lit_), 1.0);
}
`;

export const skyVertex = /* glsl */ `
uniform mat4 uUnproject;
varying vec3 vRay;
void main() {
	vec4 far = uUnproject * vec4(position.xy, 1.0, 1.0);
	vRay = far.xyz / far.w;
	gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;
/** Past the doorway and the windows: the sky, wooded hills far off, and the earth of the yard under them. */
export const skyFragment = /* glsl */ `
varying vec3 vRay;
${common}
uniform vec3 uHorizon;
uniform vec3 uSkyTop;
uniform float uOutdoors;
/** (What lies out there is in no shadow that is known of.) */
uniform float uShadowStrength;
${landLight}
${shownGlsl}
float hill(float round_) {
	return 0.085 + 0.04 * sin(round_ * 2.3 + 1.0) + 0.02 * sin(round_ * 5.7) + 0.007 * sin(round_ * 23.0) * sin(round_ * 41.0);
}
void main() {
	vec3 d = normalize(vRay);
	float round_ = atan(d.x, d.z);
	vec3 colour = mix(uHorizon, uSkyTop, smoothstep(0.0, 0.5, d.y)) * 1.5;
	vec3 lit_ = litWith(vec3(0.0, 1.0, 0.0), 0.0);
	if (d.y < hill(round_)) colour = mix(mix(vec3(0.07, 0.11, 0.08), vec3(0.45, 0.48, 0.52), 0.75 * uCover) * lit_, uHorizon * 1.4, 0.35 + 0.2 * smoothstep(0.0, 0.1, d.y));
	if (d.y < 0.012) colour = mix(mix(vec3(0.18, 0.15, 0.11) * (1.0 - 0.4 * uWet), vec3(0.6, 0.62, 0.66), uCover) * lit_, uHorizon, smoothstep(-0.12, 0.012, d.y) * 0.5);
	gl_FragColor = vec4(shown(colour * uOutdoors), 1.0);
}
`;

export const flameVertex = /* glsl */ `
attribute float aPhase;
varying vec2 vOn;
varying float vPhase;
void main() {
	vOn = uv;
	vPhase = aPhase;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
/** Tongues of flame and the glow of the embers, added to what is behind them. They go by the second alone. */
export const flameFragment = /* glsl */ `
varying vec2 vOn;
varying float vPhase;
uniform float uClock;
/** How high the fire burns, and how red its embers lie. */
uniform float uBurns;
uniform float uGlows;
void main() {
	vec3 colour;
	if (vPhase < 0.0) {
		// An ember, lying flat.
		float round_ = 1.0 - smoothstep(0.3, 1.0, length(vOn * 2.0 - 1.0));
		float breathes = 0.8 + 0.2 * sin(uClock * 1.7 - vPhase * 23.0);
		colour = vec3(0.75, 0.24, 0.07) * round_ * breathes * uGlows;
	} else {
		float t = uClock * 5.3 + vPhase * 17.0;
		float sway = 0.14 * sin(t * 0.7 + vOn.y * 4.0) + 0.07 * sin(t * 1.9 + vOn.y * 9.0);
		float x = (vOn.x - 0.5) * 2.0 + sway * vOn.y;
		float tall = 0.62 + 0.2 * sin(t) + 0.12 * sin(t * 2.3 + 1.0);
		float y = vOn.y / tall;
		float body = (1.0 - smoothstep(0.45, 1.0, abs(x) / max(1.0 - y * 0.92, 0.02))) * (1.0 - smoothstep(0.7, 1.0, y)) * smoothstep(0.0, 0.12, vOn.y);
		colour = mix(vec3(0.62, 0.2, 0.06), vec3(0.95, 0.68, 0.3), clamp(1.3 * body - y, 0.0, 1.0)) * body * uBurns;
	}
	gl_FragColor = vec4(colour, 1.0);
}
`;

/** What falls on whoever is there besides the lamps of the house's light: less at the back, and the fire. */
export const peopleGlsl = /* glsl */ `
uniform vec3 uFireAt;
uniform vec3 uFireShown;
${openingGlsl}
vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) {
	light *= 0.78 + 0.55 * openTo(at, vec3(0.0, 0.0, 1.0));
	vec3 to = uFireAt - at;
	way = normalize(to);
	return uFireShown / (1.0 + dot(to, to));
}
`;
