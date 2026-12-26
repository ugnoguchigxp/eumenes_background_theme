/** The light of the lamps on a ground, for whatever is drawn there. */
export const LAMPS = 8;
/** `lampsOn(at, n)`: what falls on a face there; `lampsAt(at, way)`: what comes there, and from where. */
export const lampsGlsl = /* glsl */ `
uniform vec4 uLampAt[${LAMPS}];
/** A lamp may stand for a row of them along x: so far from one to the next, and so many more than itself. Where nobody says so it is one alone. */
uniform vec2 uLampRow[${LAMPS}];
uniform vec3 uLampColour;
vec3 lampTo(int k, vec3 at) {
	vec3 off = uLampAt[k].xyz - at;
	off.x += uLampRow[k].x * clamp(floor(0.5 - off.x / max(uLampRow[k].x, 1e-3)), 0.0, uLampRow[k].y);
	return off;
}
float lampNear(vec4 lamp, vec3 off) {
	float far = length(off) / max(lamp.w, 1e-3);
	float near = max(1.0 - far, 0.0);
	return lamp.w > 0.0 ? near * near / (0.16 + 2.2 * far * far) * 0.16 : 0.0;
}
vec3 lampsOn(vec3 at, vec3 n) {
	if (uLampColour.r <= 0.0) return vec3(0.0);
	float much = 0.0;
	for (int k = 0; k < ${LAMPS}; k++) {
		vec3 off = lampTo(k, at);
		much += lampNear(uLampAt[k], off) * max(dot(n, normalize(off)) * 0.8 + 0.2, 0.0);
	}
	return uLampColour * much;
}
vec3 lampsAt(vec3 at, out vec3 way) {
	way = vec3(0.0);
	float much = 0.0;
	if (uLampColour.r > 0.0)
		for (int k = 0; k < ${LAMPS}; k++) {
			vec3 off = lampTo(k, at);
			float near = lampNear(uLampAt[k], off);
			much += near;
			way += near * normalize(off);
		}
	way /= max(much, 1e-4);
	return uLampColour * much;
}
`;
