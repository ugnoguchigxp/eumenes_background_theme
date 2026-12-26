/** The sun that goes down in the sky ahead of whoever watches, larger than it is, and the glow round it. */
import { type IUniform, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import type { Atmosphere } from "../../parts/climate/atmosphere";

/** Metres to it (all of the land is nearer), and half its width and that of its glow, in parts of that. */
const [FAR, HALF, GLOW] = [13500, 0.028, 0.4];

export function createLowSun(uSunDir: IUniform) {
	const uMuch = { value: 0 };
	const mesh = new Mesh(
		new PlaneGeometry(2, 2),
		new ShaderMaterial({
			uniforms: { uSunDir, uMuch },
			transparent: true,
			depthWrite: false,
			vertexShader: /* glsl */ `
uniform vec3 uSunDir;
varying vec2 vAt;
void main() {
	vAt = position.xy;
	vec4 at = viewMatrix * vec4(cameraPosition + uSunDir * ${FAR.toFixed(1)}, 1.0);
	at.xy += position.xy * ${(FAR * GLOW).toFixed(1)};
	gl_Position = projectionMatrix * at;
}`,
			fragmentShader: /* glsl */ `
uniform float uMuch;
varying vec2 vAt;
void main() {
	float away = length(vAt) * ${(GLOW / HALF).toFixed(3)};
	float wide = fwidth(away);
	float disc = 1.0 - smoothstep(1.0 - wide, 1.0 + wide, away);
	float round = max(1.0 - length(vAt), 0.0);
	float glow = round * round * (0.46 + 0.5 * exp(-0.55 * max(away - 1.0, 0.0)));
	vec3 colour = mix(vec3(1.0, 0.66, 0.34), vec3(1.0, 0.97, 0.84), disc);
	gl_FragColor = vec4(colour, uMuch * max(disc, glow));
}`,
		}),
	);
	mesh.frustumCulled = false;
	return {
		mesh,
		/** (By day it stands too high to be looked at, and behind clouds there is no more than a glow of it.) */
		light({ sun, glint }: Atmosphere) {
			uMuch.value = sun[1] > 0 && sun[1] < 0.2 ? glint : 0;
			mesh.visible = uMuch.value > 0;
		},
		dispose() {
			mesh.geometry.dispose();
			mesh.material.dispose();
		},
	};
}
