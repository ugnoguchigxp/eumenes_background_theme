import { metalLight } from "./metal";
import { metalMirror } from "./metal-mirror";

/** The scene is already shaded. Recover its paint and visibility only approximately. */
export const metalPicture = /* glsl */ `
${metalLight}
uniform vec3 uKeyDirection;
uniform vec3 uKeyColour;
uniform vec3 uAboveMetal;
uniform vec3 uBelowMetal;
uniform float uMetalReach;
uniform float uMetalTunnel;

#ifdef METAL_SCENE
${metalMirror}

// Narrow bands above and below the horizon, seen best on broad, smooth faces.
// On rough and distant surfaces give way to the softer light of the sky.
vec3 metalRoom(vec3 p, vec3 r, float rough, float spread, float busy, float dist) {
	vec3 cold = vec3(0.755, 0.91, 1.1);
	vec3 sky = mix(uAboveMetal, cold * alloyLuma(uAboveMetal), 0.74);
	vec3 room = alloyRoom(p, r, rough, sky, vec3(0.26, 0.27, 0.29));
	float clear = 1.0 - busy;
	float band = 0.020 + rough * rough;
	float angle = r.y + 0.055 * p.z + 0.06 * p.y + 0.07 * r.x;
	float streak = 1.0 - smoothstep(0.004, band, abs(angle - 0.13));
	float black = 1.0 - smoothstep(0.034, band + 0.056, abs(angle - 0.057));
	float dip = 1.0 - smoothstep(0.045, 0.08 + band, abs(angle - 0.23));
	float blade = 1.0 - smoothstep(0.004, band * 1.5, abs(angle + 0.25));
	float rim = 1.0 - smoothstep(0.005, band, abs(angle + 0.14));
	room *= vec3(0.89, 0.965, 1.05) * (0.75 - 0.22 * clear);
	room *= 1.0 - clear * max(0.92 * black, 0.72 * dip);
	room += sky * (streak * 1.55 + blade * 0.78 + rim * 0.31) * clear;
	if (uMetalTunnel > 0.0) {
		vec3 ceiling = alloyRoom(p.xzy, r.xzy, rough, vec3(0.57,0.48,0.41), vec3(0.32));
		room = mix(room, ceiling, uMetalTunnel);
	}
	float strip = alloyPanel(p.zyx, r.zyx, vec2(-0.46,0.31), vec2(0.12,0.92), rough * rough);
	strip += alloyPanel(vec3(p.zy,-p.x), vec3(r.zy,-r.x), vec2(0.58,0.33), vec2(0.09,1.22), rough * rough);
	room += vec3(1.05,1.12,1.26) * strip * (1.0 - 0.6 * busy);
	float fade = max(busy * 0.55, 0.72 * smoothstep(24.0, 85.0, dist));
	room = mix(room, alloyRoom(p, r, spread, uAboveMetal, uBelowMetal), fade);
	float horizon = 1.0 - smoothstep(0.014, 0.056 + rough * rough, abs(r.y - 0.325 - 0.19 * p.x));
	return room + cold * 0.45 * horizon * clear * smoothstep(0.18, 0.63, alloyLuma(sky));
}
vec3 sceneMetal(vec2 uv, Seen s, vec3 p, vec3 n, vec3 v, vec3 r, float spread, vec3 original, float distant) {
	float y = alloyLuma(original);
	float busy = smoothstep(0.232, 0.51, spread);
	float rough = mix(0.145, 0.365, busy);
	float visibility = mix(0.17 + 1.20 * pow(y,1.35), 0.07 + 1.47 * pow(y,1.34), busy);
	vec3 env = metalRoom(p, r, rough, spread, busy, s.far) * visibility;
	if (rough < 0.31 && s.far < 110.0) {
		vec4 mirror = mirrorAt(uv, s.reach, r, rough);
		float l = alloyLuma(mirror.rgb);
		vec3 colour = mix(vec3(l), mirror.rgb, 0.60);
		vec3 light = colour * colour * (0.56 + 0.72 * l) + smoothstep(0.61,1.0,l) * colour * 1.3;
		float share = mirror.a * (1.0 - smoothstep(0.18,0.31,rough)) * (1.0 - smoothstep(60.0,110.0,s.far));
		vec3 reflected = light * vec3(0.91,0.99,1.06) * (0.85 + 0.44 * y) + 0.017 * vec3(0.755,0.91,1.1);
		env = mix(env, reflected, share * 0.81);
	}
	vec3 f0 = vec3(0.695,0.72,0.75) + 0.175 * (original - y) + 0.25 * (y - 0.45);
	float shadow = smoothstep(0.055,0.46,y) * (1.0 - uMetalTunnel);
	vec3 lit = alloyLit(f0, n, v, rough, env, uKeyDirection, uKeyColour * shadow);
	float peak = max(lit.r, max(lit.g, lit.b));
	if (peak > 0.63) lit *= (0.63 + 0.53 * (peak - 0.63) / (peak - 0.10)) / peak;
	vec3 silver = pow(max(lit, vec3(0.0)), vec3(1.0/2.2));
	// Keep luminous signs, but allow a bright pavement to receive reflections too.
	float glow = smoothstep(0.90,1.0,y) * (1.0 - 0.94 * smoothstep(0.58,0.94,n.y));
	return mix(silver, original, max(distant, glow));
}
#endif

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
	// The panels are fixed in the world. Repeat along long routes without a seam.
	vec3 p = 0.48 * sin(mod(uHigh, 125.663706) * 0.05 + (uLow + s.reach) * 0.05);
#ifdef METAL_SCENE
	return sceneMetal(uv, s, p, n, v, r, rough, original, distant);
#else
	// Ribbons have no surrounding scenery and leave the rest transparent.
	vec3 paint = pow(original, vec3(2.2));
	float y = sqrt(alloyLuma(paint));
	vec3 room = alloyRoom(p, r, rough, uAboveMetal, uBelowMetal);
	float shadow = smoothstep(0.025, 0.52, y);
	vec3 outLight = alloyLit(alloyTint(paint), n, v, rough, room * (0.18 + 1.04 * y),
		uKeyDirection, uKeyColour * shadow);
	vec3 silver = pow(max(vec3(0.0), outLight), vec3(1.0/2.2));
	float glow = smoothstep(0.92, 1.0, y);
	return mix(silver, original, max(distant, glow));
#endif
}
`;
