/**
 * Polished metal, in linear light. All directions, the point and the light panels share axes.
 * One unit of p reaches a panel. Pass a real reflection in place of some or all of alloyRoom
 * where one is available. No camera, clock, material names or output transfer function here.
 */
export const metalLight = /* glsl */ `
vec3 alloyUnit(vec3 v) {
	return v * inversesqrt(max(dot(v, v), 1e-16));
}
float alloyLuma(vec3 c) {
	return max(0.0, dot(c, vec3(0.2126, 0.7152, 0.0722)));
}
vec3 alloyTint(vec3 c) {
	float y = alloyLuma(c);
	return clamp(0.32 + 0.52 * sqrt(y) + 0.14 * (c - y), 0.22, 0.90);
}
// Broaden the lobe when the normals vary within a pixel.
float alloyFinish(vec3 n, float rough) {
	vec3 x = dFdx(n), y = dFdy(n);
	return sqrt(rough * rough + min(0.18, 0.38 * (dot(x,x) + dot(y,y))));
}
// A rectangular panel on z = 1 in its own axes. Soften both edges, conserving the
// area of a strip narrower than the lobe. No intersection at grazing incidence.
float alloyPanel(vec3 p, vec3 r, vec2 centre, vec2 size, float a) {
	if (r.z < 0.0001 || p.z >= 1.0) return 0.0;
	float t = (1.0 - p.z) / r.z;
	vec2 hit = abs(p.xy + t * r.xy - centre);
	float blur = max(0.012, t * a * 1.75);
	vec2 weight = (1.0 - smoothstep(size - blur, size + blur, hit))
		* min(vec2(1.0), size / blur);
	return weight.x * weight.y;
}
vec3 alloyRoom(vec3 p, vec3 r, float rough, vec3 sky, vec3 ground) {
	float a = rough * rough;
	float h = r.y;
	float up = smoothstep(-0.035-a, 0.035+a, h);
	vec3 light = mix(ground * (0.07 + 0.25 * abs(h)), sky * (0.28 + 0.56 * abs(h)), up);
	float band = 1.0 - smoothstep(0.015, 0.105 + a, abs(h - 0.14));
	light += sky * band * (0.64 / (1.0 + 7.0 * a));
	light *= 1.0 - 0.86 * alloyPanel(p, r, vec2(0.38,0.08), vec2(0.19,0.83), a);
	float window_ = alloyPanel(p, r, vec2(-0.64,0.48), vec2(0.32,0.52), a);
	float rim = alloyPanel(p.zyx, r.zyx, vec2(0.17,0.19), vec2(0.13,1.1), a);
	float side = alloyPanel(vec3(p.zy,-p.x), vec3(r.zy,-r.x), vec2(-0.18,0.58), vec2(0.33,0.65), a);
	float strip = alloyPanel(vec3(p.xy,-p.z), vec3(r.xy,-r.z), vec2(0.08,0.57), vec2(1.6,0.13), a);
	return light + sky * (2.1 * window_ + 3.6 * rim + 1.7 * side + 3.0 * strip) / (1.0 + 4.0 * a);
}
// Karis's analytic fit for the two parts of the environment BRDF integral.
vec3 alloyEnvironment(vec3 f0, float nv, float rough) {
	vec4 c = rough * vec4(-1.0,-0.0275,-0.572,0.022) + vec4(1.0,0.0425,1.04,-0.04);
	float a = min(c.x*c.x, exp2(-9.28 * nv)) * c.x + c.y;
	vec2 ab = vec2(-1.04,1.04) * a + c.zw;
	return max(f0 * ab.x + ab.y, vec3(0.0));
}
// GGX, height-correlated Smith visibility and Schlick Fresnel. The lamp is not in the room.
vec3 alloyLit(vec3 f0, vec3 n, vec3 v, float rough, vec3 room, vec3 l, vec3 lamp) {
	float nv = clamp(dot(n, v), 0.001, 1.0);
	vec3 indirect = room * alloyEnvironment(f0, nv, rough);
	float nl = dot(n,l);
	if (nl <= 0.0) return indirect;
	vec3 h = alloyUnit(v + l);
	float nh = clamp(dot(n,h), 0.0, 1.0);
	float a = max(0.025, rough * rough);
	float a2 = a*a;
	float b = 1.0 - nh*nh + a2*nh*nh;
	float d = a2 / (3.14159265 * b*b);
	float vis = 0.5 / max(nl * sqrt(nv*nv * (1.0-a2) + a2) + nv * sqrt(nl*nl * (1.0-a2) + a2), 1e-6);
	vec3 f = f0 + (1.0-f0) * pow(clamp(1.0-dot(h,v), 0.0, 1.0), 5.0);
	return indirect + lamp * f * (nl * d * vis);
}
`;
