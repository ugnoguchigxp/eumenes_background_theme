/** What one sees through out of doors: panes, clear or milky, and fences of wire (../../algorithms/house/stuffs.ts). They are drawn after all else that is built, over it. */
import { stuffs } from "../../algorithms/house/stuffs";
import { masonryGlsl } from "../masonry/glsl";
import { lampsGlsl } from "./lamps";
import { snowGlsl } from "./lying";

/** `light`, `overhead`, `place`: as in ./built.ts, whose vertex shader goes with it. */
export const panesFragment = (
	light: string,
	overhead: string,
	place = "vWorld",
) => /* glsl */ `
${light}
${overhead}
${snowGlsl}
${masonryGlsl}
${lampsGlsl}
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vGrain;
varying vec3 vTint;
varying float vOpen;
flat varying vec2 vStuff;
void main() {
	vec3 at = ${place};
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 n = normalize(vNormal);
	bool under = dot(n, view) < 0.0;
	if (under) n = -n;
	float shade = shadowAt(vWorld, n);
	vec3 fall = litWith(n, shade) + lampsOn(at, n);
	float px = max(max(fwidth(vGrain.x), fwidth(vGrain.y)), 1e-4);
	vec3 seen;
	float dense;
	if (int(vStuff.x) == ${stuffs.indexOf("mesh")}) {
		vec2 off = abs(fract(vGrain / vec2(0.05, 0.2)) - 0.5) * vec2(0.05, 0.2);
		float w = 0.0018;
		float wire = max(smoothstep(w + px, w, 0.025 - off.x), smoothstep(w + px, w, 0.1 - off.y));
		dense = mix(0.16, wire, distinct(0.04, px));
		seen = vTint * fall;
	} else {
		float milky = step(0.5, vStuff.y);
		float thrown = 0.05 + 0.95 * pow(1.0 - max(dot(view, n), 0.0), 5.0);
		vec3 back = reflect(-view, n);
		back.y = abs(back.y) + 0.04;
		// Dust and rain have left something on it, most of all along its foot.
		float dirt = smoothstep(0.45, 0.85, fbm2(vGrain * vec2(1.3, 0.45) + vStuff.y));
		// (From under a roof of glass one sees the light that comes through it.)
		vec3 through = uSkyAmbient * 0.75 + uSunColour * uSunStrength * 0.42 * max(uSunDir.y, 0.0) * (1.0 - 0.7 * shade * uShadowStrength);
		vec3 own = vTint * (under && milky > 0.5 ? through + 0.6 * lampsOn(at, n) : fall);
		dense = mix(0.1 + 0.16 * dirt, 0.72 + 0.1 * dirt, milky);
		seen = mix(own * (1.0 - 0.18 * dirt), skyAt(normalize(back)) * 0.85, thrown * (under ? 0.25 : 0.8));
		dense = max(dense, thrown * (under ? 0.2 : 0.85));
		vec3 halfway = normalize(uSunDir + view);
		float glance = pow(max(dot(n, halfway), 0.0), 220.0) * (1.0 - shade * uShadowStrength) * (under ? 0.0 : 1.0);
		seen += uSunColour * uSunStrength * glance * 1.4;
		dense = min(1.0, dense + glance);
		// Snow lies on a roof of it.
		float lies = uCover * smoothstep(0.55, 0.85, abs(n.y)) * milky;
		seen = mix(seen, under ? through * 0.5 : SNOW * fall, lies * 0.9);
		dense = mix(dense, 0.97, lies);
	}
	gl_FragColor = vec4(fogged(seen, dist, view), dense);
}
`;
