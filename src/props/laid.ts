/** What lies on the floor of a stage and is a floor itself (../parts/floors): a carpet, a mat. In the two tones of all that people have to do with, but going over softly, for else its pile is lost. */
import { Mesh, MeshLambertMaterial } from "three";
import { floored, floorGeometry, floorValues } from "../parts/floors/three";
import { stuffOf } from "../parts/household/kinds";
import type { Part } from "../things/kit/thing";
import { SHADE } from "./cel";

/** How much light falls on a face where it goes over from the shade, and where it is all lit. */
const [FROM, TO] = [0.05, 1.05] as const;

export function laidOut(
	{ shape, laid }: Part & Required<Pick<Part, "laid">>,
	/** How far over its foot the middle of the thing is; and whether its front looks at whoever stands before it. */
	{ middle, away }: { middle: number; away: boolean },
) {
	const { surface, tones } = laid;
	const { uniforms, dispose } = floorValues(
		surface,
		tones.map(
			(name) =>
				stuffOf(name).colour.map((c) => c / 255) as [number, number, number],
		),
	);
	const material = new MeshLambertMaterial();
	material.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <opaque_fragment>",
			/* glsl */ `{
	vec3 base = max(diffuseColor.rgb, vec3(1e-3));
	float l = dot(reflectedLight.directDiffuse / base, vec3(0.33333));
	// (How its tufts lean is told a little louder than the sun would: without that a rug is one flat patch from a few metres off.)
	float leans = dot(directionalLights[0].direction * floorFrame, floorHere.n - vec3(0.0, 0.0, 1.0));
	outgoingLight = base * clamp(1.0 + 1.1 * leans, 0.72, 1.2) * mix(vec3(${SHADE.join(", ")}), vec3(1.0), smoothstep(${FROM}, ${TO}, l)) * mix(0.7, 1.0, floorHere.open);
}
#include <opaque_fragment>`,
		);
	};
	floored(material, surface, uniforms);
	const geometry = floorGeometry({
		...shape,
		position: shape.position.map((v, i) => (i % 3 === 1 ? v - middle : v)),
	});
	const object = new Mesh(geometry, material);
	// (Turned, and not its corners: where the floor's own two ways go is known by that.)
	object.rotation.y = away ? 0 : Math.PI;
	object.updateMatrix();
	object.castShadow = object.receiveShadow = true;
	return {
		object,
		dispose() {
			geometry.dispose();
			material.dispose();
			dispose();
		},
	};
}
