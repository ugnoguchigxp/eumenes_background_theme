/**
 * Screen-space reflections for a scene with perspective depth. The fourth channel is
 * confidence, so a missing reflection leaves the environment in the metal intact.
 */
export const metalMirror = /* glsl */ `
vec4 mirrorAt(vec2 uv, vec3 reach, vec3 reflected, float rough) {
	vec3 ray = transpose(uAxes) * reflected;
	float z0 = dot(reach, uAhead);
	float flight = min(85.0, 12.0 + z0 * 2.2);
	// A ray towards the eye must stay on the same side of the projection plane.
	if (ray.z > 0.0) flight = min(flight, 0.94 * z0 / ray.z);
	float z1 = z0 - ray.z * flight;
	vec2 slope = vec2(uUnproject[0][0], uUnproject[1][1]);
	vec2 away = uv - 0.5 + 0.5 * uUnproject[3].xy / slope;
	vec2 delta = (0.5 * ray.xy / slope + away * ray.z) * flight / z1;
	vec2 bound = abs(step(vec2(0.0), delta) - uv) / max(abs(delta), vec2(1e-9));
	float stop = min(1.0, min(bound.x, bound.y));
	float pixels = length(delta / uTexel);
	if (pixels * stop < 3.0) return vec4(0.0);

	// Reciprocal depth varies linearly along the projected segment. Take shorter
	// steps nearby. First separate from the surface itself, then cross another.
	float start = 1.65 / pixels;
	float a = start;
	float k0 = 1.0 / z0, k1 = 1.0 / z1;
	float slack = 0.002 + 0.005 * z0;
	bool clearOfSurface = false;
	for (int i = 0; i <= 28; i++) {
		float f = float(i) / 28.0;
		float b = mix(start, stop, f * (0.24 + 0.76 * f));
		float dz = 1.0 / mix(k0, k1, b) - sceneDepthAt(uv + delta * b);
		if (dz < -slack) clearOfSurface = true;
		if (clearOfSurface && dz > 0.0) {
			for (int j = 0; j < 5; j++) {
				float mid = 0.5 * (a + b);
				if (sceneDepthAt(uv + delta * mid) * mix(k0, k1, mid) > 1.0) a = mid;
				else b = mid;
			}
			vec2 q = uv + delta * b;
			float z = 1.0 / mix(k0, k1, b);
			// A jump in depth at a silhouette may look like an intersection.
			float miss = abs(z - sceneDepthAt(q));
			vec2 edge = min(q, 1.0 - q);
			float weight = smoothstep(0.0, 0.055, min(edge.x, edge.y));
			weight *= 1.0 - smoothstep(0.04 + z * 0.005, 0.10 + z * 0.05, miss);
			weight *= smoothstep(2.0, 10.0, b * pixels);
			if (weight < 0.01) return vec4(0.0);

			// Sample the original scene, softening the reflection with distance.
			vec2 w = uTexel * clamp(rough * rough * b * pixels * 0.46, 0.62, 3.7);
			vec2 other = vec2(w.x, -w.y);
			vec3 c = shownAt(q) * 0.36 + 0.16 * (shownAt(q+w) + shownAt(q-w)
				+ shownAt(q+other) + shownAt(q-other));
			return vec4(c, weight);
		}
		a = b;
	}
	return vec4(0.0);
}
`;
