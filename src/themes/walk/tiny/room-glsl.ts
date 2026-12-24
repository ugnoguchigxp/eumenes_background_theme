/** How a room and its things are drawn: the stuffs of the household in the light of its windows and its lamp. */
import { landLight } from "../../../parts/climate/glsl";
import { skinFragment, skinVertex } from "../../../parts/household/skin-glsl";
import { shadowGlsl, type ShadowMap } from "../../../parts/sun-shadows";
import { HALF } from "./house";
import { MM } from "./kinds";
import { noiseGlsl, PANES, rays } from "./rays-glsl";

/** The sun's own map of shadows, round the one who walks. */
export const sunMap: ShadowMap = {
	size: 2048,
	half: 42,
	away: 160,
	far: 340,
	soft: 0.09,
	lift: 0.06,
	bias: 0.05,
};

/** What is moved by the wind: cloth by its lower end, leaves by their upper one. For everything that is drawn or throws a shadow. */
export const swayGlsl = /* glsl */ `
uniform float uBreeze;
uniform float uGust;
vec3 swayed(vec3 at, vec3 n, float much) {
	if (much <= 0.0) return at;
	float wave = sin(uBreeze + at.x * 0.31 + at.z * 0.23) + 0.5 * sin(uBreeze * 1.7 + at.x * 0.13 - at.z * 0.4 + at.y * 0.2);
	return at + much * uGust * wave * normalize(vec3(n.x, 0.15 * n.y, n.z) + vec3(0.25, 0.0, 0.2));
}
`;

export const roomVertex = /* glsl */ `
attribute vec4 aNormal;
varying vec3 vAt;
varying vec3 vNormal_;
varying vec3 vScene;
varying float vFar;
${skinVertex}
${swayGlsl}
invariant gl_Position;
void main() {
	skinned();
	vNormal_ = aNormal.xyz;
	vAt = swayed(position, aNormal.xyz, aNormal.w);
	vec4 scene = modelMatrix * vec4(vAt, 1.0);
	vScene = scene.xyz;
	vec4 view = viewMatrix * scene;
	vFar = -view.z;
	gl_Position = projectionMatrix * view;
}
`;

/** The same place on the screen as `roomVertex` finds. */
export const depthVertex = /* glsl */ `
attribute vec4 aNormal;
${swayGlsl}
invariant gl_Position;
void main() {
	vec4 scene = modelMatrix * vec4(swayed(position, aNormal.xyz, aNormal.w), 1.0);
	vec4 view = viewMatrix * scene;
	gl_Position = projectionMatrix * view;
}
`;

/** What the light comes to for the screen, of a room in which one's eyes have grown used to so much of it. */
export const toneGlsl = /* glsl */ `
uniform vec3 uExposure;
vec3 shown(vec3 c) {
	c *= uExposure;
	// Calm colours, the brighter the paler, as on film.
	float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
	c = mix(vec3(y), c, 0.9);
	c = c * (c * 1.35 + 0.18) / (c * (c * 1.24 + 0.62) + 0.2);
	return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}
`;

export const roomFragment = /* glsl */ `
#define NEARBY
varying vec3 vAt;
varying vec3 vNormal_;
varying vec3 vScene;
varying float vFar;
uniform vec3 uEye;
uniform vec3 uSunDir;
/** The rain on what lies out of doors, the snow and the frost, how far autumn has come, and the season's own green. */
uniform vec4 uOut;
uniform vec3 uLeafTint;
${skinFragment}
${rays}
${shadowGlsl(sunMap, 12)}
${landLight.slice(landLight.indexOf("/** Perturbs"), landLight.indexOf("/** Diffuse light"))}
${toneGlsl}

/** How a face of that roughness throws light back that comes in even from all round: by its colour head on, and besides. */
vec2 sheenOf(float rough, float nv) {
	vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
	float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
	return vec2(-1.04, 1.04) * a + r.zw;
}
float glint(vec3 n, vec3 v, vec3 l, float rough) {
	vec3 h = normalize(v + l);
	float a = max(rough * rough, 0.004);
	float nh = max(dot(n, h), 0.0);
	float d = nh * nh * (a * a - 1.0) + 1.0;
	return a * a / (3.14159 * d * d) * 0.25 / max(max(dot(l, h), 0.0) * max(dot(l, h), 0.0) * (rough + 0.5), 0.02);
}

void main() {
	Skin s = skinAt();
	vec3 dx = dFdx(vAt);
	vec3 dy = dFdy(vAt);
	vec3 flat_ = normalize(vNormal_);
	if (!gl_FrontFacing) flat_ = -flat_;
	vec3 v = normalize(uEye - vAt);
	vec3 n = s.height == 0.0 ? flat_ : reliefNormal(flat_, dx, dy, dFdx(s.height), dFdy(s.height), 0.032);
	// (Seen edge on, no unevenness turns a face away from the eye.)
	n = normalize(n + v * max(0.0, 0.02 - dot(n, v)));
	float nv = clamp(dot(n, v), 0.02, 1.0);
	vec3 off = flat_ * 0.14;

	// Out of doors: wet by the rain, white with snow or with the winter's frost, green as the season is.
	if (uOpen > 0.5) {
		float green = smoothstep(0.02, 0.12, s.colour.g - max(s.colour.r, s.colour.b * 1.1) + 0.02);
		s.colour = mix(s.colour, s.colour * uLeafTint, green);
		float up = smoothstep(0.3, 0.85, flat_.y);
		s.colour *= 1.0 - 0.42 * uOut.x * (1.0 - s.metal) * step(0.4, s.rough);
		s.rough = mix(s.rough, min(s.rough, 0.24), uOut.x * (0.35 + 0.65 * up));
		float lies = noiseOf(vOn, 7.0, 2, 0.6);
		float white = up * smoothstep(0.62, 0.3, lies * 0.8 + 0.1) * uOut.y;
		white = max(white, uOut.z * (0.25 + 0.5 * up) * smoothstep(0.42, 0.6, noiseOf(vOn, 1.2, 1, 0.6)));
		s.colour = mix(s.colour, vec3(0.8, 0.82, 0.86), white);
		s.rough = mix(s.rough, 0.85, white);
	}

	bool both = s.through > 0.0;
#ifdef CLEAR
	// (Head on one looks through less of it than along it.)
	s.hides = 1.0 - pow(1.0 - min(s.hides, 0.99), mix(0.3, 1.9, pow(1.0 - nv, 2.0)));
#endif
	vec2 day = fromKeys(vAt + off, n, 1, both);
	// (The sky is wide: what is far off throws no shadow with an edge to it. The cells know how dark it is there.)
	if (uOpen > 0.5) day *= mix(1.0, fallsFrom(uFirst, vAt + flat_ * 1.6, n).r / max(1.5708 * (1.0 + n.y), 0.1), 0.8);
	vec2 lamp = dot(uLamp, vec3(1.0)) > 0.0 ? fromLamp(vAt + off, n) : vec2(0.0);
	// The sun: out of doors as it falls, in here through the windows alone.
	vec2 sun = vec2(0.0);
	float hidden = shadowAt(vScene, normalize(toWorld(flat_)));
	if (dot(uSun, vec3(1.0)) > 0.0) {
		float comes = uOpen > 0.5 ? pastWalls(vAt + flat_ * 0.05, uSunAt) : throughPanes(vAt, uSunAt, 0.006);
		if (comes > 0.0) {
			comes *= 1.0 - hidden;
			if (uOpen < 0.5) comes *= dapple(vAt, uSunAt);
			float c = dot(n, uSunAt);
			sun = comes * vec2(max(c, 0.0), max(-c, 0.0));
		}
	}
	vec3 round_ = fallsFrom(uGlow, vAt + flat_ * 1.2, n).rgb;
	vec3 falls = day.x * uDay + lamp.x * uLamp + sun.x * uSun + round_;
	// In a doorway one light goes over into the other: half way through the wall both rooms know the same.
	vec2 within = clamp(vec2(vAt.z - uWalls[0].y, uWalls[1].y - vAt.z) / ${(HALF * MM).toFixed(3)}, 0.0, 1.0);
	falls = mix(falls, within.x > 0.0 ? uBetween[0] : uBetween[1], smoothstep(0.0, 0.9, max(within.x, within.y)));
	vec3 body = s.colour * (1.0 - s.metal);
	vec3 light = body * falls * 0.3183;
	if (both) light += body * s.through * (day.y * uDay + lamp.y * uLamp + sun.y * uSun + fallsFrom(uGlow, vAt - flat_ * 1.2, -n).rgb) * 0.3183;
	light += s.fuzz * pow(1.0 - nv, 3.0) * falls * 0.3183 * mix(vec3(0.6), s.colour, 0.6);

#ifdef CLEAR
	vec3 haze = light;
	light = vec3(0.0);
#endif

	// What is mirrored in it.
	vec3 head = mix(vec3(0.04), s.colour, s.metal);
	vec2 sheen = sheenOf(s.rough, nv);
	vec3 shine = head * sheen.x + sheen.y;
	vec3 r = reflect(-v, n);
	r = normalize(r + flat_ * max(0.0, 0.03 - dot(r, flat_)));
	float clear_ = 1.0 - s.hides;
	// (Where little is mirrored, or nothing with an edge to it, what comes from over there does.)
	float sharp = smoothstep(0.045, 0.075, shine.g) * (1.0 - smoothstep(0.56, 0.66, s.rough));
	vec3 mirrored = vec3(0.0);
	if (sharp < 1.0) {
		mirrored = firstOf(fallsFrom(uFirst, vAt + flat_ * 1.2, r)) + fallsFrom(uGlow, vAt + flat_ * 1.2, r).rgb;
		mirrored *= 0.3183 * 0.7;
	}
	if (sharp > 0.0) {
		float wide = 0.04 + s.rough * s.rough * 0.9;
		vec3 end_;
		vec4 way = along(vAt + flat_ * 0.9, r, wide, 0.9, s.rough < 0.3 ? 18 : 10, true, end_);
		vec3 behind;
		if (uOpen > 0.5) behind = r.y > -0.02 ? paler(outside(r)) : offWall(end_, r);
		else {
			behind = offWall(end_, r);
			vec3 o = paler(outside(r));
			for (int i = 0; i < ${PANES}; i++) behind = mix(behind, o, throughPane(i, vAt, r, wide * 0.5));
		}
		mirrored = mix(mirrored, way.rgb + way.a * behind, sharp);
	}
	light += shine * mirrored;
	if (dot(uLamp, vec3(1.0)) > 0.0) {
		vec3 to = uLampAt.xyz - vAt;
		// (It is no point: the nearest of it to where the mirrored ray goes.)
		vec3 close = to - r * dot(to, r);
		to += -close * min(1.0, uLampAt.w * 0.6 / max(length(close), 1e-3));
		light += head * uLamp * (lamp.x / max(dot(n, normalize(uLampAt.xyz - vAt)), 0.05)) * min(glint(n, v, normalize(to), max(s.rough, 0.12)), 12.0) * max(dot(n, normalize(to)), 0.0);
	}
	light += head * uSun * sun.x * min(glint(n, v, uSunAt, max(s.rough, 0.1)), 30.0);

	// The lamp itself: its bulb and its shade.
	float shining = 1.0 - smoothstep(uLampAt.w * 1.6, uLampAt.w * 2.0, length(vAt - uLampAt.xyz));
	if (shining > 0.0 && s.metal < 0.5 && min(s.colour.r, min(s.colour.g, s.colour.b)) > 0.55)
		light += shining * uLamp * s.colour / (uLampAt.w * uLampAt.w * 3.1416);

#ifdef CLEAR
	// What it hides of what is behind, and what it mirrors on top: as much brighter as that makes something grey.
	vec3 grey = falls * 0.3183 * 0.4;
	float alpha = clamp(s.hides + clear_ * max(shine.r, max(shine.g, shine.b)), 0.0, 1.0);
	gl_FragColor = vec4(shown(haze) * s.hides + shown(grey + light) - shown(grey), alpha);
#else
	gl_FragColor = vec4(shown(light), 1.0);
#endif
}
`;

/** Out of the window: the garden, as far as a window shows it. */
export const outsideFragment = /* glsl */ `
varying vec3 vAt;
uniform vec3 uEye;
${noiseGlsl}${rays}
${toneGlsl}
void main() {
	vec3 d = normalize(vAt - uEye);
#ifdef HEDGE
	// (Over it the sky itself is seen.)
	vec4 green = shrubs(toWorld(d));
	gl_FragColor = vec4(shown(green.rgb), green.a);
#else
	gl_FragColor = vec4(shown(outside(d)), 1.0);
#endif
}
`;
/** A wall as far off as one sees, of which no more is to be told than how bright it is. */
export const blankFragment = /* glsl */ `
uniform vec3 uWallTone;
uniform vec3 uFalls;
${toneGlsl}
void main() {
	gl_FragColor = vec4(shown(uWallTone * uFalls), 1.0);
}
`;
export const outsideVertex = /* glsl */ `
varying vec3 vAt;
void main() {
	vAt = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** The depth of what throws shadows, moved as it is. */
export const casterVertex = /* glsl */ `
attribute vec4 aNormal;
${swayGlsl}
void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4(swayed(position, aNormal.xyz, aNormal.w), 1.0);
}
`;
export const casterFragment = /* glsl */ `
void main() { gl_FragColor = vec4(1.0); }
`;

/** Each of six ways that a face can look, for the cells of the glow (./glow.ts). */
const sides = /* glsl */ `
uniform float uLayer;
uniform float uDeep;
vec3 place;
vec3 facing;
void settle() {
	float side = floor(uLayer / uDeep);
	vec3 at = vec3(gl_FragCoord.xy, uLayer - side * uDeep + 0.5) / glowCells;
	place = uBoxLow + at * uBoxSize;
	float s = mod(side, 2.0) < 0.5 ? 1.0 : -1.0;
	facing = side < 2.0 ? vec3(s, 0.0, 0.0) : side < 4.0 ? vec3(0.0, s, 0.0) : vec3(0.0, 0.0, s);
}
`;
export const firstFragment = /* glsl */ `
${noiseGlsl}${rays}
${sides}
void main() {
	settle();
	float day = 0.0;
	if (uOpen > 0.5) {
		// (So few places of the sky throw stripes: a dull face knows them only as one shade, some metres wide.)
		vec3 u = abs(facing.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
		vec3 w = cross(facing, u);
		for (int i = 0; i < 12; i++) {
			float a = float(i) * 2.399963;
			vec3 at = place + (u * cos(a) + w * sin(a)) * 7.0 * sqrt((float(i) + 0.5) / 12.0);
			day += fromKeys(clamp(at, uBoxLow + 0.3, uBoxLow + uBoxSize - 0.3), facing, 1, false).x / 12.0;
		}
	} else day = fromKeys(place, facing, 1, false).x;
	float lamp = fromLamp(place, facing).x;
	float c = max(dot(facing, uSunAt), 0.0);
	float sun = 0.0;
	if (c > 0.0) {
		sun = c * (uOpen > 0.5 ? pastWalls(place, uSunAt) : throughPanes(place, uSunAt, 0.02));
		vec3 end_;
		if (sun > 0.0) sun *= along(place, uSunAt, 0.01, 1.5, 24, false, end_).a;
	}
	gl_FragColor = vec4(day, lamp, sun, 1.0);
}
`;
const RAYS = 20;
/** White walls and all that is too small for the cells throw more light back than these know of. */
const GAIN = 1.3;
export const glowFragment = /* glsl */ `
${noiseGlsl}${rays}
${sides}
void main() {
	settle();
	vec3 u = abs(facing.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
	vec3 w = cross(facing, u);
	vec3 sum = vec3(0.0);
	// (Eight cells that meet in a corner each ask other ways; all of them the same ones would throw blocks on the walls.)
	float which = dot(mod(floor(vec3(gl_FragCoord.xy, uLayer)), 2.0), vec3(1.0, 2.0, 4.0));
	float between = (mod(which * 3.0, 8.0) + 0.5) / 8.0;
	for (int i = 0; i < ${RAYS}; i++) {
		// Evenly over what a dull face sees.
		float r = sqrt((float(i) + between) / ${RAYS}.0);
		float a = float(i) * 2.399963 + which * 0.785398;
		vec3 d = normalize((u * cos(a) + w * sin(a)) * r + facing * sqrt(1.0 - r * r));
		vec3 end_;
		vec4 way = along(place, d, 0.12, 1.4, 22, true, end_);
		vec3 behind = vec3(0.0);
		if (uOpen < 0.5) behind = offWall(end_, d) * (1.0 - throughPanes(place, d, 0.05));
		else if (d.y < 0.0 && end_.y < uBoxLow.y + 0.3) behind = offWall(end_, d);
		sum += way.rgb + way.a * behind;
	}
	gl_FragColor = vec4(sum * ${((GAIN * Math.PI) / RAYS).toFixed(6)}, 1.0);
}
`;

/** Every cell with those round it: what eight of them found together. */
export const smoothFragment = /* glsl */ `
uniform sampler3D uRough;
uniform float uLayer;
uniform float uDeep;
void main() {
	float side = floor(uLayer / uDeep);
	vec3 cells = vec3(textureSize(uRough, 0));
	vec3 at = vec3(gl_FragCoord.xy, uLayer - side * uDeep + 0.5);
	vec3 most = vec3(cells.xy, uDeep) - 0.5;
	vec4 sum = vec4(0.0);
	for (int i = 0; i < 8; i++) {
		vec3 to = vec3(i & 1, (i >> 1) & 1, i >> 2) - 0.5;
		vec3 q = clamp(at + to, vec3(0.5), most);
		sum += texture(uRough, vec3(q.xy, q.z + side * uDeep) / cells);
	}
	gl_FragColor = sum / 8.0;
}
`;

/** A drop: the garden stands on its head in it, and the sky lies on its edge. It goes where its leaf goes. */
export const dropVertex = /* glsl */ `
/** What the leaf's corner next to it has as its \`aNormal\`. */
attribute vec4 aLeaf;
varying vec3 vAt;
varying vec3 vNormal_;
uniform float uDew;
${swayGlsl}
void main() {
	// (Its weight makes it wider below.)
	vec3 p = position;
	p.xz *= 1.0 - 0.28 * max(p.y, 0.0);
	vNormal_ = normalize(p);
	vec3 middle = instanceMatrix[3].xyz;
	vAt = (instanceMatrix * vec4(p * uDew, 1.0)).xyz + swayed(middle, aLeaf.xyz, aLeaf.w) - middle;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
}
`;
export const dropFragment = /* glsl */ `
varying vec3 vAt;
varying vec3 vNormal_;
uniform vec3 uEye;
${noiseGlsl}${rays}
${toneGlsl}
void main() {
	vec3 n = normalize(vNormal_);
	vec3 v = normalize(uEye - vAt);
	float nv = max(dot(n, v), 0.0);
	vec3 in_ = refract(-v, n, 0.752);
	// Through it once more: on its far side the ray is bent again as far.
	vec3 back = normalize(in_ * 1.6 - v * -0.6 - n * 1.5 * nv);
	float edge = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
	vec3 c = mix(outside(back) * 0.95, outside(reflect(-v, n)), edge);
	c += uSun * 0.09 * pow(max(dot(reflect(-v, n), uSunAt), 0.0), 380.0) * 6.0;
	c += uSun * 0.05 * pow(max(dot(back, uSunAt), 0.0), 12.0);
	gl_FragColor = vec4(shown(c), 1.0);
}
`;

/** Steam over something hot: one thin veil that rises, turns and is gone. */
export const steamVertex = /* glsl */ `
varying vec2 vOn;
uniform vec3 uEye;
void main() {
	vOn = position.xy;
	vec3 at = instanceMatrix[3].xyz;
	vec3 to = normalize(vec3(uEye.x - at.x, 0.0, uEye.z - at.z));
	vec3 side = vec3(to.z, 0.0, -to.x);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(at + side * position.x * 3.4 + vec3(0.0, position.y * 6.4, 0.0), 1.0);
}
`;
export const steamFragment = /* glsl */ `
varying vec2 vOn;
uniform vec3 uFalls;
uniform float uBreeze;
${noiseGlsl}
${toneGlsl}
void main() {
	float up = vOn.y;
	float drift = (textureLod(uNoise, vec3(0.2, up * 0.05 - uBreeze * 0.012, 0.3), 0.0).r - 0.5) * 1.7 * up;
	float x = vOn.x + drift;
	float wide = 0.16 + 0.26 * up;
	float veil = smoothstep(wide, wide * 0.2, abs(x)) * smoothstep(0.0, 0.08, up) * pow(max(1.0 - up, 0.0), 1.4);
	vec3 at = vec3(x * 0.1, up * 0.09 - uBreeze * 0.022, uBreeze * 0.004);
	float wisps = smoothstep(0.42, 0.72, textureLod(uNoise, at, 0.0).r * 0.65 + textureLod(uNoise, at * 2.7, 0.0).r * 0.35);
	gl_FragColor = vec4(shown(uFalls), veil * wisps * 0.34);
}
`;
