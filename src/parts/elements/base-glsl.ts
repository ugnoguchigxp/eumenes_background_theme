/**
 * What the elements are told and what they answer, for all who draw with them alike: a picture painted anew, a
 * figure, a thing. The noise they are made with goes before it (visionNoise, ../vision/patterns.ts). Each has two functions, called one after the other:
 *
 * - `Grain waterGrain(Place p)`: what lies on the surface there. It knows only the thing's own axes, in which its
 *   patterns stay where they are however the thing is moved.
 * - `vec3 waterLit(Grain g, Seeing s, vec3 own, vec3 through)`: what is seen of it, on whatever axes the eye and the
 *   normal are given in. `own`: the colour the thing has there with its light and shade, as the screen shows it, 0 to
 *   1; `through`: the same a little aside, where the surface bends the sight; it answers in such a colour too.
 */
export const elementBase = /* glsl */ `
struct Place {
	/** In metres, or in as many times that as the pattern is to be larger. */
	vec3 at;
	vec3 facing;
	vec3 up;
	/** Which way the wind goes there. */
	vec3 blows;
	/** How far it is over the surface from a pixel to the next. */
	float foot;
	float time;
};
struct Grain {
	/** How the surface rises over the one that is there, along the axes of the place. */
	vec3 slope;
	/** Three things more, 0 to 1, that each element has for its own. */
	vec3 much;
};
struct Seeing {
	/** The way the surface looks, bent by its grain; and as it was. */
	vec3 facing;
	vec3 plain;
	/** From there to the eye. */
	vec3 eye;
	vec3 up;
	/** An edge or an outline, 0 to 1. */
	float edge;
};
float eLuma(vec3 c) {
	return dot(c, vec3(0.2126, 0.7152, 0.0722));
}
vec3 eUnit(vec3 v) {
	return v * inversesqrt(max(dot(v, v), 1e-16));
}
/** Two ways that lie level. */
void eLevel(vec3 up, out vec3 one, out vec3 other) {
	one = eUnit(cross(up, abs(up.z) < 0.9 ? vec3(0.0, 0.0, -1.0) : vec3(1.0, 0.0, 0.0)));
	other = cross(one, up);
}
/** The way the wind goes where nobody says another: level, and a little up. */
vec3 eBlows(vec3 up) {
	vec3 one, other;
	eLevel(up, one, other);
	return eUnit(one + 0.38 * other + 0.10 * up);
}
/** The light comes from above, from a little on the eye's side. */
vec3 eLamp(Seeing s) {
	return eUnit(0.85 * s.up + 0.45 * s.eye + 0.28 * cross(s.up, s.eye));
}
/** How much lighter the bent surface is than the plain one, whose light is in the colour already. */
float eRelief(Seeing s) {
	vec3 lamp = eLamp(s);
	return clamp((0.5 + dot(s.facing, lamp)) / max(0.5 + dot(s.plain, lamp), 0.25), 0.45, 1.6);
}
/** vNoise, and how it rises each way. */
vec4 vNoised(vec3 p) {
	vec3 i = floor(p), f = fract(p);
	vec3 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
	vec2 o = vec2(1.0, 0.0);
	float a = vHash3(i), b = vHash3(i + o.xyy), c = vHash3(i + o.yxy), d = vHash3(i + o.xxy);
	float e = vHash3(i + o.yyx), g = vHash3(i + o.xyx), h = vHash3(i + o.yxx), j = vHash3(i + o.xxx);
	float x = b - a, y = c - a, z = e - a;
	float xy = a - b - c + d, yz = a - c - e + h, xz = a - b - e + g, all_ = b + c + e + j - a - d - g - h;
	return vec4(
		a + x * u.x + y * u.y + z * u.z + xy * u.x * u.y + yz * u.y * u.z + xz * u.x * u.z + all_ * u.x * u.y * u.z,
		du * vec3(
			x + xy * u.y + xz * u.z + all_ * u.y * u.z,
			y + yz * u.z + xy * u.x + all_ * u.z * u.x,
			z + xz * u.x + yz * u.y + all_ * u.x * u.y));
}
`;
