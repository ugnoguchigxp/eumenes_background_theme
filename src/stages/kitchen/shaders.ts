/**
 * How the kitchen is drawn. Its light is that of a room of today: the sky's comes in at the window over the sink and
 * at the tall ones behind whoever looks in; the sun falls in past their frames by its map of shadows; and the lamp
 * under the ceiling gives its own, when it is on.
 */
import { landLight } from "../../parts/climate/glsl";
import { looks } from "../../parts/household/kinds";
import { skinFragment } from "../../parts/household/skin-glsl";
import { shadowGlsl, type ShadowMap } from "../../parts/sun-shadows";
import { opening, outGlsl, quadGlsl, shownGlsl } from "../room-glsl";
import { LAMP, ROOM, table, WINDOWS } from "./layout";

/** The sun's map over the room: a texel to 3 mm. */
export const shadowMap: ShadowMap = {
	size: 2048,
	half: 3.4,
	away: 12,
	far: 24,
	soft: 0.035,
	lift: 0.008,
	bias: 0.008,
};

const { back, front, high } = ROOM;
const { back: rear, front: tall } = WINDOWS;
const f = (n: number) => n.toFixed(3);

const openingGlsl = /* glsl */ `
${quadGlsl}
/** How much of the light of the sky a face at a place gets through the windows, 0 to 1. */
float openTo(vec3 at, vec3 n) {
	float open = ${opening([tall.to, tall.low, front], [tall.to, tall.high, front], [tall.from, tall.high, front], [tall.from, tall.low, front])};
	open += ${opening([rear.from, rear.low, back], [rear.from, rear.high, back], [rear.to, rear.high, back], [rear.to, rear.low, back])};
	return min(open, 1.0);
}
`;
const lampGlsl = /* glsl */ `
const vec3 LAMP_AT = vec3(${LAMP.at.map(f).join(", ")});
/** How much of the lamp the table's top hides from what is under it: soft at the edge, as the lamp is no point. */
float underTable(vec3 at) {
	float up = (${f(table.high - 0.02)} - at.y) / (LAMP_AT.y - at.y);
	if (up <= 0.0 || up >= 1.0) return 0.0;
	vec2 there = mix(at.xz, LAMP_AT.xz, up);
	float soft = 0.01 + ${f(LAMP.round)} * up;
	vec2 within = min(there - vec2(${f(table.left)}, ${f(table.back)}), vec2(${f(table.right)}, ${f(table.front)}) - there);
	return smoothstep(-soft, soft, within.x) * smoothstep(-soft, soft, within.y);
}
`;

export const roomFragment = /* glsl */ `
varying vec3 vAt;
varying vec4 vFace;
${outGlsl}
/** What comes in at the windows, and what the walls throw back of it. */
uniform vec3 uOpenLight;
uniform vec3 uBounce;
uniform vec3 uHorizon;
/** The lamp's light. */
uniform vec3 uLamp;
${skinFragment}
${shadowGlsl(shadowMap)}
${landLight}
${openingGlsl}
${lampGlsl}
${shownGlsl}

/** What shows of it from across a room: the boards of the floor, and the joints of the tiles. */
vec3 laid(vec3 colour, int look, vec3 face) {
	vec3 mm = vAt * 1000.0;
	if (look == ${looks.indexOf("plaster")}) return colour * mix(0.97, 1.03, noiseOf(mm, 380.0, 2, 0.55));
	if (vAt.y < 0.002 && face.y > 0.9) {
		// Boards a hand and a half wide, each cut from another tree, their ends set off.
		float row = floor(mm.z / 150.0);
		float along = mm.x / 1100.0 + fract(row * 0.381966);
		float own = fract(sin(row * 12.9898 + floor(along) * 78.233) * 43758.5453);
		vec2 off = vec2(min(fract(along), 1.0 - fract(along)) * 1100.0, min(fract(mm.z / 150.0), 1.0 - fract(mm.z / 150.0)) * 150.0);
		float joint = 1.0 - smoothstep(0.6, 0.6 + 1.2 * max(1.0, skinPixel), min(off.x, off.y));
		float grain = noiseOf(vec3(mm.x * 0.05, own * 900.0, mm.z), 16.0, 3, 0.6);
		return colour * mix(0.8, 1.16, own) * mix(0.78, 1.2, grain) * (1.0 - 0.45 * joint * seen(12.0));
	}
	if (vAt.z < ${f(back + 0.02)} && face.z > 0.9 && look == ${looks.indexOf("glaze")}) {
		vec2 cell = vec2(150.0, 75.0);
		vec2 at = mm.xy / cell;
		at.x += 0.5 * mod(floor(at.y), 2.0);
		vec2 off = min(fract(at), 1.0 - fract(at)) * cell;
		float joint = 1.0 - smoothstep(1.0, 1.2 + max(1.0, skinPixel), min(off.x, off.y));
		float own = fract(sin(dot(floor(at), vec2(12.9898, 78.233))) * 43758.5453);
		return colour * mix(0.94, 1.04, own) * (1.0 - 0.24 * joint);
	}
	return colour;
}

void main() {
	Skin s = skinAt();
	bool ofLamp = vAt.y > ${f(high - 0.11)} && distance(vAt.xz, LAMP_AT.xz) < ${f(LAMP.round + 0.02)};
	// (From over the ceiling one looks in past the lamp as well.)
	if (ofLamp && cameraPosition.y > ${f(high)}) discard;
	vec3 dx = dFdx(vAt);
	vec3 dy = dFdy(vAt);
	vec3 face = normalize(vFace.xyz);
	if (!gl_FrontFacing) face = -face;
	vec3 view = normalize(cameraPosition - vAt);
	vec3 n = s.height == 0.0 ? face : reliefNormal(face, dx, dy, dFdx(s.height), dFdy(s.height), 0.03);
	n = normalize(n + view * max(0.0, 0.04 - dot(n, view)));
	float shade = shadowAt(vAt, face);
	vec3 colour = laid(s.colour, int(vKind.y + 0.5), face);
	colour *= 1.0 - s.metal * 0.25;

	// Where things meet less of the light from all round comes.
	float near = mix(0.42, 1.0, vFace.a);
	vec3 light = uOpenLight * openTo(vAt, n) + uBounce * (0.8 - 0.2 * n.y);
	light *= near;
	light += uSunColour * (uSunStrength * sunFacing(n) * (1.0 - shade * uShadowStrength) * step(0.05, uShadowStrength));
	vec3 to = LAMP_AT - vAt;
	float far = dot(to, to);
	vec3 lamp = uLamp * (0.3 + 0.7 * max(dot(n, to / sqrt(far)), 0.0)) / (0.8 + far);
	light += lamp * mix(0.55, 1.0, near) * (1.0 - 0.8 * underTable(vAt));

	vec3 lit_ = colour * light;
	if (ofLamp) lit_ += colour * uLamp * 0.55;
	// A little is mirrored off what is smooth: the windows' light, and the lamp.
	float gloss = pow(1.0 - clamp(s.rough, 0.0, 1.0), 3.0);
	float edge = pow(1.0 - max(dot(n, view), 0.0), 4.0);
	lit_ += gloss * light * (0.04 + edge * 0.6);
	vec3 back_ = reflect(-view, n);
	lit_ += gloss * uLamp * 0.12 * pow(max(dot(back_, normalize(to)), 0.0), 60.0);
	gl_FragColor = vec4(shown(lit_), clamp(s.hides + edge * 0.35, 0.0, 1.0));
}
`;

/** Past the window: the sky, and the leaves of a garden close by with a hill behind them. */
export const skyFragment = /* glsl */ `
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
	vec2 at = d.xy / max(abs(d.z), 0.05);
	vec3 colour = mix(uHorizon, uSkyTop, smoothstep(0.0, 0.6, d.y)) * 1.35;
	vec3 lit_ = litWith(normalize(vec3(0.2, 0.7, 0.6)), 0.0);
	vec3 white = vec3(0.6, 0.62, 0.66);
	float hill = 0.1 + 0.05 * sin(at.x * 2.1 + 0.6) + 0.02 * sin(at.x * 5.3);
	colour = mix(colour, mix(mix(vec3(0.17, 0.22, 0.17), white, 0.7 * uCover) * lit_, uHorizon, 0.5), 1.0 - smoothstep(-0.006, 0.006, at.y - hill));
	// (Leaves out of focus: soft clumps, lighter on top.)
	float clump = textureLod(uNoise, vec3(at * 0.9, 0.3), 1.0).r * 0.6 + textureLod(uNoise, vec3(at * 2.3, 0.7), 1.0).r * 0.4;
	float top = -0.04 + 0.2 * (clump - 0.5) + 0.05 * sin(at.x * 3.7 + 2.0);
	vec3 leaves = mix(vec3(0.1, 0.145, 0.085), vec3(0.23, 0.28, 0.16), smoothstep(0.35, 0.7, clump));
	leaves = mix(leaves, white, uCover * smoothstep(0.4, 0.6, clump)) * lit_;
	colour = mix(colour, leaves, 1.0 - smoothstep(-0.02, 0.02, at.y - top));
	// (Whoever looks down past the walls sees nothing but dusk there.)
	colour = mix(colour, mix(vec3(0.16, 0.18, 0.16), white, 0.5 * uCover) * lit_, smoothstep(0.25, 0.6, -d.y));
	gl_FragColor = vec4(shown(colour * uOutdoors), 1.0);
}
`;

/** What falls on whoever is there besides the sun and the sky: less far from the windows, and the lamp. */
export const peopleGlsl = /* glsl */ `
uniform vec3 uLampShown;
${openingGlsl}
${lampGlsl}
vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) {
	light *= 0.8 + 0.6 * openTo(at, vec3(0.0, 0.0, 1.0));
	vec3 to = LAMP_AT - at;
	float far = dot(to, to);
	// (Most of it comes back from the walls: no face is lit from its brow alone.)
	way = normalize(to) * 0.35;
	return uLampShown * (1.0 - 0.75 * underTable(at)) / (1.0 + 0.35 * far);
}
`;
