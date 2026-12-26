import { metalLight } from "./metal";

/** The scene is already shaded. Recover its paint and visibility only approximately. */
export const metalPicture = /* glsl */ `
${metalLight}
uniform vec3 uKeyDirection;
uniform vec3 uKeyColour;
uniform vec3 uAboveMetal;
uniform vec3 uBelowMetal;
uniform float uMetalReach;
uniform float uMetalTunnel;

// Far from the eye the difference in depth between adjacent pixels may be just a
// few quantisation steps. Only span eight pixels if they agree with a plane.
vec3 alloySlope(vec2 uv, vec2 step_, Seen s, vec3 local) {
	vec3 left = reachAt(uv - step_), right = reachAt(uv + step_);
	float k = nearAt(s.reach);
	float kl = nearAt(left), kr = nearAt(right);
	float miss = abs(kl + kr - 2.0 * k) + abs(kr - kl - 8.0 * (nearAt(s.reach + local) - k));
	return miss < k * 0.0025 ? (right - left) * 0.125 : local;
}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	Seen s = seenAt(uv);
	vec3 original = shownAt(uv);
	vec3 n = s.facing;
	if (!s.open && s.far > 65.0 && s.edge < 0.01) {
		vec3 dx = alloySlope(uv, vec2(4.0*uTexel.x,0.0), s, s.dx);
		vec3 dy = alloySlope(uv, vec2(0.0,4.0*uTexel.y), s, s.dy);
		vec3 wide = alloyUnit(cross(dx, dy));
		if (dot(wide, n) > 0.8) n = wide;
	}
	float distant = smoothstep(0.0, uMetalReach, s.far);
	float rough = alloyFinish(n, mix(0.23, 0.40, max(distant, s.edge)));
	if (s.open) return original;
	vec3 v = uLevel > 0.5 ? -uAhead : -alloyUnit(s.reach);
	vec3 r = reflect(-v, n);
	vec3 paint = pow(original, vec3(2.2));
	float y = sqrt(alloyLuma(paint));
	// The panels are fixed in the world. Repeat along long routes without a seam.
	vec3 p = 0.48 * sin(mod(uHigh, 125.663706) * 0.05 + (uLow + s.reach) * 0.05);
	vec3 room = alloyRoom(p, r, rough, uAboveMetal, uBelowMetal);
	// In tunnels the ceiling lamps replace the open sky.
	if (uMetalTunnel > 0.0) {
		vec3 panels = alloyRoom(p.xzy, r.xzy, rough, vec3(0.52,0.43,0.33), vec3(0.32));
		room = mix(room, panels, uMetalTunnel);
	}
	float shadow = smoothstep(0.025, 0.52, y) * (1.0-uMetalTunnel);
	vec3 outLight = alloyLit(alloyTint(paint), n, v, rough, room * (0.18 + 1.04 * y),
		uKeyDirection, uKeyColour * shadow);
	vec3 silver = pow(max(vec3(0.0), outLight), vec3(1.0/2.2));
	// Keep distant haze and the cores of luminous signs.
	float glow = smoothstep(0.92, 1.0, y);
	return mix(silver, original, max(distant, glow));
}
`;
