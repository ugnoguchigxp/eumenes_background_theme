import { metalLight } from "../../parts/vision/metal";

/** A weak studio reflection keeps the unlit side readable against black space.
 * The sky itself is sampled by the deck. The exterior uses the screen's colour scale. */
export const spaceMetal = /* glsl */ `
${metalLight}
uniform bool uPolished;
vec3 polishedBody(vec3 base, vec3 p, vec3 n, vec3 v, vec3 key, vec3 light, vec3 ambient, float rough) {
	n = alloyUnit(n);
	if (dot(n,v)<0.0) n = -n;
	vec3 sky = vec3(0.27,0.32,0.42) + ambient;
	vec3 room = alloyRoom(p, reflect(-v,n), rough, sky, vec3(0.16,0.18,0.22)+ambient);
	room *= 0.36 + 0.64*max(0.0,dot(n,key));
	return alloyLit(alloyTint(base), n, v, rough, room, key, light*0.36);
}
`;
