/**
 * The light in a room, for its things (./room-glsl.ts) and for the cells that hold what the walls and the things throw
 * on one another (./glow.ts). Everything is in the room's own metres, y up and on along -z, and in linear light.
 */
import { skyMapGlsl } from "../../../parts/sky/dome";
import { CELLS } from "./build";

/** So many places of the windows, or of the sky over the garden, each with a map of what it does not see. */
export const KEYS = 16;
/** The windows that a room has at the most. */
export const PANES = 4;
/** The maps lie in one picture, so many across and up; the lamp's, twice as large each way, stands in the last column. */
export const TILES = { across: 6, up: 4 } as const;
/** Places at which the glow is known, along each side of a room. */
export const GLOW = [40, 20, 26] as const;
const f = (n: number) => n.toFixed(5);

/** Before `rays`, where the look of the stuffs does not bring it (parts/household/skin-glsl.ts, noiseCube). */
export const noiseGlsl = `uniform sampler3D uNoise;\n`;
export const rays = /* glsl */ `
${skyMapGlsl}
uniform sampler3D uCells;
/** What falls on a face that looks one of six ways, one block over the other: straight from the windows, the lamp and the sun, and by way of other things. */
uniform sampler3D uFirst;
uniform sampler3D uGlow;
uniform vec3 uBoxLow;
uniform vec3 uBoxSize;
uniform vec3 uWallTone;
uniform vec3 uFloorTone;
/** 1 in the garden. */
uniform float uOpen;
/** From the room's ways to the world's: the cosine and the sine of its turn. */
uniform vec2 uTurn;
uniform vec4 uKeyAt[${KEYS}];
uniform vec4 uKeyTo[${KEYS}];
uniform mat4 uKeyMap[${KEYS}];
uniform highp sampler2DShadow uMaps;
uniform vec4 uLampAt;
uniform mat4 uLampMap;
/** 1 if it shines all round. */
uniform float uLampRound;
/** The windows: their middles, half their sides, and their bars, how much they let through, and whether there are any. */
uniform vec3 uPaneAt[${PANES}];
uniform vec3 uPaneU[${PANES}];
uniform vec3 uPaneV[${PANES}];
uniform vec4 uPaneIs[${PANES}];
/** The walls that one comes through: the holes in them, how high they are and where they stand (./house.ts, waysOf). */
uniform vec4 uWays[2];
uniform vec2 uWalls[2];
/** What falls on things beyond each of them, and what in the middle of the wall. */
uniform vec3 uBeyond[2];
uniform vec3 uBetween[2];
/** Light out of the windows, of the lamp and of the sun, and what grows out there. */
uniform vec3 uDay;
uniform vec3 uLamp;
uniform vec3 uSun;
uniform vec3 uGreen;
uniform float uSkyGain;
/** Towards the sun. */
uniform vec3 uSunAt;
uniform float uBreeze;

vec3 toWorld(vec3 d) { return vec3(uTurn.x * d.x - uTurn.y * d.z, d.y, uTurn.y * d.x + uTurn.x * d.z); }

/** The trees and shrubs all round, as far off as they are, along d; and how much they hide of what is behind. */
vec4 shrubs(vec3 w) {
	vec3 at = vec3(w.x, w.y * 1.4, w.z);
	vec4 near = textureLod(uNoise, at * 0.16, 1.5);
	vec4 fine = textureLod(uNoise, at * 0.55 + 0.3, 1.0);
	float top = 0.12 + 0.55 * (near.r - 0.35) + 0.06 * (fine.r - 0.5);
	float green = 1.0 - smoothstep(-0.05, 0.05, w.y - top);
	float light = 0.35 + 1.1 * smoothstep(0.35, 0.75, fine.r * 0.6 + near.a * 0.4);
	// (What is far off is out of focus: light comes through the leaves in soft spots.)
	light += 0.9 * smoothstep(0.62, 0.72, textureLod(uNoise, at * 0.9 + 0.6, 1.0).r) * smoothstep(0.0, 0.25, w.y);
	light *= mix(0.55, 1.0, smoothstep(-0.12, 0.1, w.y));
	return vec4(uGreen * light, green);
}
/** The sky and the green of the garden as one sees them out of a window, or from out there, along d. */
vec3 outside(vec3 d) {
	vec3 w = toWorld(d);
	vec3 sky = pow(skyAt(vec3(w.x, max(w.y, 0.02), w.z)), vec3(2.2)) * uSkyGain;
	vec4 near = shrubs(w);
	return mix(sky, near.rgb, near.a);
}

vec3 inBox(vec3 p) { return (p - uBoxLow) / uBoxSize; }
const vec3 glowCells = vec3(${GLOW.map((n) => `${n}.0`).join(", ")});
vec4 sideOf(sampler3D of_, vec3 at, float side) {
	return texture(of_, vec3(at.xy, (at.z + side) / 6.0));
}
/** What falls on a face at p that looks along n, by its way out of one of the two. */
vec4 fallsFrom(sampler3D of_, vec3 p, vec3 n) {
	vec3 at = clamp(inBox(p), 0.5 / glowCells, 1.0 - 0.5 / glowCells);
	vec3 w = n * n;
	return w.x * sideOf(of_, at, n.x > 0.0 ? 0.0 : 1.0)
		+ w.y * sideOf(of_, at, n.y > 0.0 ? 2.0 : 3.0)
		+ w.z * sideOf(of_, at, n.z > 0.0 ? 4.0 : 5.0);
}
vec3 firstOf(vec4 first) { return first.r * uDay + first.g * uLamp + first.b * uSun; }
/** All that falls on it, looked up the one way that n points most. */
vec3 fallsOn(vec3 p, vec3 n) {
	vec3 at = clamp(inBox(p), 0.5 / glowCells, 1.0 - 0.5 / glowCells);
	vec3 a = abs(n);
	float side = a.x > a.y && a.x > a.z ? (n.x > 0.0 ? 0.0 : 1.0) : a.y > a.z ? (n.y > 0.0 ? 2.0 : 3.0) : (n.z > 0.0 ? 4.0 : 5.0);
	return firstOf(sideOf(uFirst, at, side)) + sideOf(uGlow, at, side).rgb;
}

/** Where a ray out of a window comes from: how much of the light along it gets in, its edges so many radians wide. */
float throughPane(int i, vec3 p, vec3 d, float blur) {
	vec4 is = uPaneIs[i];
	if (is.w < 0.5) return 0.0;
	vec3 u = uPaneU[i];
	vec3 v = uPaneV[i];
	vec3 out_ = cross(u, v);
	float t = dot(uPaneAt[i] - p, out_) / dot(d, out_);
	if (!(t > 0.0)) return 0.0;
	vec3 q = p + d * t - uPaneAt[i];
	vec2 half_ = vec2(length(u), length(v));
	vec2 at = vec2(dot(q, u), dot(q, v)) / half_;
	float soft = max(blur * t, 0.12);
	vec2 in_ = smoothstep(-half_ - soft, -half_ + soft, at) * (1.0 - smoothstep(half_ - soft, half_ + soft, at));
	float much = in_.x * in_.y;
	if (is.x > 0.5) {
		// Its bars, and the frame round each of its panes.
		float each_ = 2.0 * half_.x / (is.x + 1.0);
		float bar = abs(fract((at.x + half_.x) / each_ + 0.5) - 0.5) * each_;
		much *= mix(1.0, smoothstep(0.9 - soft, 0.9 + soft, bar), min(1.0, 1.8 / (soft + 0.9)));
	}
	return much * is.y;
}
float throughPanes(vec3 p, vec3 d, float blur) {
	float much = 0.0;
	for (int i = 0; i < ${PANES}; i++) much = max(much, throughPane(i, p, d, blur));
	return much;
}
/** In the garden: whether light along d gets past its two walls to p, over them or by the ways through them. */
float pastWalls(vec3 p, vec3 d) {
	float much = 1.0;
	for (int i = 0; i < 2; i++) {
		vec4 way = uWays[i];
		vec2 wall = uWalls[i];
		// (Towards the garden; what lies within the wall has light from there alone.)
		float in_ = (i == 0 ? -1.0 : 1.0) * (p.z - wall.y);
		float t = (wall.y - p.z) / d.z;
		if (in_ < -0.01 && t <= 0.0) return 0.0;
		if (t <= 0.0 || abs(d.z) < 1e-4) continue;
		vec3 q = p + d * t;
		float soft = 0.03 + 0.006 * t;
		float by = smoothstep(way.x - soft, way.x + soft, q.x) * (1.0 - smoothstep(way.y - soft, way.y + soft, q.x)) * (1.0 - smoothstep(way.w - soft, way.w + soft, q.y));
		much *= max(by, smoothstep(wall.x - soft, wall.x + soft, q.y));
	}
	return much;
}
/** Sun through the leaves before a window: soft spots that sway. */
float dapple(vec3 p, vec3 d) {
	vec3 side = normalize(cross(d, vec3(0.0, 1.0, 0.0)));
	vec2 at = vec2(dot(p, side), dot(p, cross(side, d)));
	at += uBreeze * 0.8 * vec2(sin(at.y * 0.05), cos(at.x * 0.04));
	float leaves = textureLod(uNoise, vec3(at * 0.0085, uBreeze * 0.004), 1.0).r * 0.62 + textureLod(uNoise, vec3(at * 0.027, 0.4), 1.0).r * 0.38;
	return mix(0.3, 1.0, smoothstep(0.42, 0.53, leaves));
}

float inMap(vec4 at) {
	vec3 q = at.xyz / at.w;
	return at.w > 0.0 ? texture(uMaps, q) : 1.0;
}
/**
 * Straight from the windows, or from the sky: how much falls on the face at p that looks along n, and on its other side.
 * Every so many of the places in them are asked.
 */
vec2 fromKeys(vec3 p, vec3 n, int every, bool both) {
	vec2 much = vec2(0.0);
	for (int i = 0; i < ${KEYS}; i += every) {
		vec4 at = uKeyAt[i];
		vec3 l = at.xyz;
		float w = at.w;
		float far = 0.0;
		if (uOpen < 0.5) {
			vec3 d = at.xyz - p;
			float q = dot(d, d);
			l = d * inversesqrt(q);
			far = sqrt(q);
			w *= max(-dot(l, uKeyTo[i].xyz), 0.0) / (q + uKeyTo[i].w);
		}
		float c = dot(n, l);
		if (c < 0.0 && !both) continue;
		// (As far off the face as a texel of the map is wide on it.)
		vec4 map = uKeyMap[i] * vec4(p + n * sign(c) * sqrt(max(1.0 - c * c, 0.0)) * (uOpen > 0.5 ? 0.3 : 0.0045 * far), 1.0);
		vec2 tile = map.xy / map.w;
		vec2 low = vec2(float(i % 4), float(i / 4)) / vec2(${TILES.across}.0, ${TILES.up}.0);
		vec2 to = (tile - low) * vec2(${TILES.across}.0, ${TILES.up}.0);
		vec2 edge = min(to, 1.0 - to);
		// (Beyond the map nothing is known to be in the way: a shadow fades out before its edge.)
		float known = map.w <= 0.0 ? 0.0 : smoothstep(0.004, uOpen > 0.5 ? 0.006 : 0.14, min(edge.x, edge.y));
		float seen = known > 0.0 ? mix(1.0, inMap(map - vec4(0.0, 0.0, 0.0012 * uOpen, 0.0)), known) : 1.0;
#ifdef NEARBY
		// (No more than what is close by: from an eye so far off its depth is what one metre comes to, times 1/259.)
		if (uOpen > 0.5 && seen < 1.0) seen += 1.0 - inMap(map - vec4(0.0, 0.0, 5.0 / 259.0, 0.0));
#endif
		much += seen * w * vec2(max(c, 0.0), max(-c, 0.0));
	}
	return much * float(every);
}
/** The same of the lamp; its light falls off all the more slowly close by, where it is as large as it is far. */
vec2 fromLamp(vec3 p, vec3 n) {
	vec3 d = uLampAt.xyz - p;
	float q = dot(d, d);
	vec3 l = d * inversesqrt(q);
	float c = dot(n, l);
	float much = 1.0 / (q + uLampAt.w * uLampAt.w);
	much *= mix(smoothstep(-0.1, 0.75, l.y), 0.45 + 0.55 * abs(l.y), uLampRound);
	vec4 map = uLampMap * vec4(p, 1.0);
	vec2 to = (map.xy / map.w - vec2(${f(4 / TILES.across)}, 0.0)) * vec2(${f(TILES.across / 2)}, 2.0);
	vec2 edge = min(to, 1.0 - to);
	if (min(edge.x, edge.y) > 0.002 && map.w > 0.0) {
		float seen = 0.0;
		vec2 texel = vec2(1.2) / vec2(textureSize(uMaps, 0));
		for (int i = 0; i < 4; i++) {
			vec2 off = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * texel * map.w;
			seen += 0.25 * inMap(map + vec4(off, 0.0, 0.0));
		}
		much *= mix(1.0, seen, smoothstep(0.0, 0.04, min(edge.x, edge.y)));
	}
	return much * vec2(max(c, 0.0), max(-c, 0.0));
}

/** What is in the way of a ray, and the light that comes from there: how much is let by. Its cone is so many radians wide. */
vec4 along(vec3 p, vec3 d, float wide, float begin, int steps, bool lit, out vec3 end_) {
	vec3 each_ = uBoxSize / vec3(${CELLS.map((n) => `${n}.0`).join(", ")});
	float cell = (each_.x + each_.y + each_.z) / 3.0;
	vec3 far = (mix(uBoxLow, uBoxLow + uBoxSize, step(0.0, d)) - p) / (d + step(abs(d), vec3(1e-5)) * 1e-5);
	float most = max(min(far.x, min(far.y, far.z)), 0.0);
	end_ = p + d * most;
	vec4 sum = vec4(0.0, 0.0, 0.0, 1.0);
	float t = begin;
	for (int i = 0; i < steps; i++) {
		if (t >= most || sum.a < 0.03) break;
		float size = max(cell, 2.0 * wide * t);
		vec3 q = p + d * t;
		vec4 there = textureLod(uCells, inBox(q), log2(size / cell));
		float hides = 1.0 - pow(1.0 - min(there.a, 0.999), 1.4);
		if (hides > 0.02) {
			if (lit) sum.rgb += sum.a * hides * there.rgb * there.rgb * fallsOn(q - d * cell, -d) * 0.3183;
			sum.a *= 1.0 - hides;
		}
		t += size * 0.85;
	}
	return sum;
}
/** The sky as it is mirrored: paler than it is. */
vec3 paler(vec3 c) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.45); }
/** Light off the wall, the floor or the ceiling at q, or out of the next room, if there is a door. */
vec3 offWall(vec3 q, vec3 d) {
	for (int i = 0; i < 2; i++) {
		vec4 way = uWays[i];
		if (abs(q.z - uWalls[i].y) < 0.1 && q.x > way.x && q.x < way.y && q.y > way.z && q.y < way.w) return uBeyond[i] * 0.15;
	}
	bool low = q.y < uBoxLow.y + 0.3;
	return (low ? uFloorTone : uWallTone) * fallsOn(q - d * 1.5, low ? vec3(0.0, 1.0, 0.0) : -d) * 0.3183;
}
`;
