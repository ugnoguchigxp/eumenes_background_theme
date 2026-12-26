/** The inside of a vehicle that is made from values (../../rooms/cabins), as a stage draws it: any plan, also one written by hand. */
import type { Outside } from "../../algorithms/outside";
import { landLight } from "../../parts/climate/glsl";
import type { StagePlan } from "../../play";
import type { MakeStage } from "../../player/drawn";
import type { Cabin } from "../../rooms/cabins";
import { outGlsl, shownGlsl } from "../room-glsl";
import { builtDrawn } from "./drawn";

/** `view`: what is past its windows; without it an aeroplane is over the clouds, and a train or a wagon is by a garden. */
export const cabinDrawn = (
	cabin: Cabin,
	stage: StagePlan,
	{ view }: { view?: Outside | undefined } = {},
): MakeStage =>
	builtDrawn(cabin.plan, () => cabin, stage, {
		view,
		lit: true,
		sky: cabin.cabin.vehicle === "plane" ? clouds : undefined,
		furnished: { pieces: [], rugs: [], standing: cabin.footings, tops: [] },
	});

/** The sky high up: darker overhead than from the ground, and a sea of clouds far below. */
const clouds = /* glsl */ `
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
	vec3 colour = mix(uHorizon, uSkyTop * 0.8, smoothstep(-0.02, 0.42, d.y)) * 1.35;
	vec3 lit_ = litWith(normalize(vec3(0.2, 0.8, 0.5)), 0.0);
	// (The clouds are a plain far below: what one sees of it is closer together towards the horizon.)
	float down = max(-d.y - 0.012, 0.0);
	vec2 at = d.xz / (down + 0.03);
	float heap = textureLod(uNoise, vec3(at * 0.09, 0.35), 0.0).r * 0.62 + textureLod(uNoise, vec3(at * 0.27, 0.6), 0.0).r * 0.38;
	float lower = textureLod(uNoise, vec3(at * 0.09 + vec2(0.012, 0.02), 0.35), 0.0).r * 0.62 + textureLod(uNoise, vec3(at * 0.27 + vec2(0.03, 0.05), 0.6), 0.0).r * 0.38;
	vec3 white = mix(vec3(0.34, 0.4, 0.49), vec3(0.66, 0.69, 0.72), smoothstep(-0.05, 0.12, heap - lower) * 0.7 + 0.3 * smoothstep(0.35, 0.65, heap)) * lit_;
	vec3 sea = mix(white, uHorizon * 1.05, exp(-down * 9.0) * 0.85);
	colour = mix(colour, sea, smoothstep(0.0, 0.02, down));
	gl_FragColor = vec4(shown(colour * uOutdoors), 1.0);
}
`;
