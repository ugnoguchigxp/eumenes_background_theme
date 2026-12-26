/** What is past the windows of an aeroplane, for ./drawn.ts: no garden, but the sky high up. */
import { landLight } from "../../parts/climate/glsl";
import { outGlsl, shownGlsl } from "../room-glsl";

/** The sky high up: darker overhead than from the ground, and a sea of clouds far below. */
export const clouds = /* glsl */ `
varying vec3 vRay;
${outGlsl}
uniform vec3 uHorizon;
uniform vec3 uSkyTop;
uniform float uOutdoors;
uniform float uShadowStrength;
uniform sampler3D uNoise;
${landLight}
${shownGlsl}
void main() {
	vec3 d = normalize(vRay);
	vec3 colour = mix(uHorizon * 0.96, uSkyTop, smoothstep(-0.01, 0.34, d.y));
	vec3 lit_ = litWith(normalize(vec3(0.2, 0.8, 0.5)), 0.0);
	// (The clouds are a plain far below: what one sees of it is closer together towards the horizon.)
	float down = max(-d.y - 0.012, 0.0);
	vec2 at = d.xz / (down + 0.03);
	float heap = textureLod(uNoise, vec3(at * 0.09, 0.35), 0.0).r * 0.62 + textureLod(uNoise, vec3(at * 0.27, 0.6), 0.0).r * 0.38;
	float lower = textureLod(uNoise, vec3(at * 0.09 + vec2(0.012, 0.02), 0.35), 0.0).r * 0.62 + textureLod(uNoise, vec3(at * 0.27 + vec2(0.03, 0.05), 0.6), 0.0).r * 0.38;
	vec3 white = mix(vec3(0.34, 0.4, 0.49), vec3(0.66, 0.69, 0.72), smoothstep(-0.05, 0.12, heap - lower) * 0.7 + 0.3 * smoothstep(0.35, 0.65, heap)) * lit_;
	vec3 sea = mix(white, uHorizon * 0.96, exp(-down * 13.0) * 0.8);
	colour = mix(colour, sea, smoothstep(0.0, 0.02, down));
	// (Seen from a room that is darker: by day all of it would be white.)
	colour *= uOutdoors;
	colour /= 1.0 + 0.62 * uExposure * dot(colour, vec3(0.2126, 0.7152, 0.0722));
	gl_FragColor = vec4(shown(colour), 1.0);
}
`;
