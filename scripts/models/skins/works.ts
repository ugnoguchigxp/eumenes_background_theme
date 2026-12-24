/** What is built, piece by piece (../../../src/parts/works/glsl.ts). */
import { Color, Vector3 } from "three";
import { common, groundNoise } from "../../../src/parts/climate/glsl";
import { workFragment, workSkin } from "../../../src/parts/works/glsl";
import { mossGlsl } from "../../../src/parts/woodland/floor";
import type { Skin } from "../skin";

const vertexHead = /* glsl */ `
attribute vec4 look;
attribute vec2 grain;
varying vec3 vWorld;
varying vec3 vPlace;
varying vec3 vPlain;
varying vec3 vNormal;
varying vec4 vLook;
varying vec2 vGrain;
`;
const vertexBody = /* glsl */ `
	vWorld = vPlace = position;
	vPlain = vNormal = normal;
	vLook = look;
	vGrain = grain;
`;
/** The land's light, white from all sides, without a shadow, rain, haze or a sky to be seen in what shines. */
const white = /* glsl */ `
${common}
${groundNoise}
#define skyAt(ray) vec3(0.0)
#define fogged(colour, dist, view) (colour)
#define weathered(colour, n, view, light, lying) (colour)
uniform float uShadowStrength;
float shadowAt(vec3 world, vec3 n) { return 0.0; }
vec3 litWith(vec3 n, float shade) { return vec3(1.0); }
`;

export const works = (): Skin => ({
	vertexHead,
	vertexBody,
	fragmentHead: /* glsl */ `
${common}
${groundNoise}
${mossGlsl}
varying vec3 vWorld;
varying vec3 vPlace;
varying vec3 vPlain;
varying vec4 vLook;
varying vec2 vGrain;
Skin skinned() {
	int stuff = int(vLook.x + 0.5);
	float seed = floor(vLook.z + 0.5) * 7.3;
	vec3 n = normalize(vPlain);
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	float close = 1.0;
${workSkin}
	return Skin(colour, n, mix(0.55, 1.0, vLook.w), mix(0.93, 0.3, min(1.0, gloss)), 0.0, vec3(0.0), 1.0);
}
`,
	uniforms: () => ({
		uSunDir: { value: new Vector3(0, 1, 0) },
		uSunColour: { value: new Color(0, 0, 0) },
	}),
	whole: workFragment(white),
	wholeOf: /* glsl */ `
vec3 wholeOf(vec3 colour, vec3 made, vec3 glow) { return colour * made.r; }
`,
});
