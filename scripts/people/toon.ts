/** Flat colour in two steps and a line round everything, as on a drawn cel. */
import * as THREE from "three";

/** What shade makes of cloth, and of cloth that is nearly white, whose shade is lighter and warmer. */
export const clothTone = [0.39, 0.34, 0.44] as const;
export const paleTone = [0.57, 0.5, 0.46] as const;
const pale = [0.3, 0.75] as const;
/** How pale a colour is, 0 to 1, from its red, green and blue as light. */
export function paleness([r, g, b]: number[]) {
	const light = 0.3 * r! + 0.6 * g! + 0.1 * b!;
	const t = Math.min(1, Math.max(0, (light - pale[0]) / (pale[1] - pale[0])));
	return t * t * (3 - 2 * t);
}

/** How light falls on everything: shared, so that one lamp is one lamp. */
const lit = /* glsl */ `
{
	vec3 base = max(diffuseColor.rgb, vec3(1e-3));
	float l = dot(reflectedLight.directDiffuse / base, vec3(.33333));
	float shade = 1. - smoothstep(shadeAt - .02, shadeAt + .02, l);
	// A portrait keeps the dark cel edge, with a softer half-tone on turning planes.
	shade += (1. - shade) * shadeRelief * .74 * (1. - smoothstep(.08, .94, l));
	vec3 tone = mix(shadeTone, shadePale, smoothstep(PALE, dot(base, vec3(.3, .6, .1))));
	outgoingLight = base * mix(vec3(1.), tone, shade * shadeMuch);
	// (Whoever asks how much light falls here is not to take a shade that is painted for the colour of what is lit.)
	diffuseColor.rgb /= shadeDrawn;
}
#include <opaque_fragment>`.replace(
	"PALE",
	pale.map((n) => n.toFixed(3)).join(),
);

/** The lamps as they are, but that what is painted may take no shadow thrown on it. */
const cast = THREE.ShaderChunk.lights_fragment_begin.replaceAll(
	"&& receiveShadow",
	"&& receiveShadow && castOn",
);

interface Shade {
	/** How far from the lamp a face may be turned before it lies in shade. */
	at: number;
	/** What shade makes of a colour. */
	tone: THREE.Color;
	/** The same for what is nearly white, when that is something else. */
	pale?: THREE.Color;
}
/** Makes a material's light fall in two steps. `paint` is GLSL that sets `diffuseColor`. */
export function celled(
	material: THREE.MeshLambertMaterial,
	shade: Shade,
	more: {
		uniforms?: Record<string, THREE.IUniform>;
		/** `moved` comes when the corner is where moods and lids have it, and before the bones take it. */
		vertex?: [head: string, body: string, moved?: string];
		fragment?: [head: string, body: string];
	} = {},
) {
	const own = {
		shadeAt: { value: shade.at },
		shadeTone: { value: shade.tone },
		shadePale: { value: shade.pale ?? shade.tone },
		...more.uniforms,
	};
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, own);
		if (more.vertex)
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", `#include <common>\n${more.vertex[0]}`)
				.replace(
					"#include <begin_vertex>",
					`#include <begin_vertex>\n${more.vertex[1]}`,
				)
				.replace(
					"#include <skinning_vertex>",
					`${more.vertex[2] ?? ""}\n#include <skinning_vertex>`,
				);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>\nuniform float shadeAt; uniform vec3 shadeTone; uniform vec3 shadePale; float shadeMuch = 1.; float shadeRelief = 0.; vec3 shadeDrawn = vec3(1.); bool castOn = true;\n${more.fragment?.[0] ?? ""}`,
			)
			.replace(
				"#include <map_fragment>",
				`#include <map_fragment>\n${more.fragment?.[1] ?? ""}`,
			)
			.replace("#include <lights_fragment_begin>", cast)
			.replace("#include <opaque_fragment>", lit);
	};
	return material;
}

/** The dark shell behind a shape. `width` is a part of how far away it is seen from. */
export function outline(
	width: { value: number },
	map?: THREE.Texture | null,
	color?: THREE.Color,
) {
	const line = new THREE.MeshBasicMaterial({
		side: THREE.BackSide,
		map: map ?? null,
	});
	// The very same colour, not a copy: it changes with the person.
	if (color) line.color = color;
	line.onBeforeCompile = (shader) => {
		shader.uniforms.lineWide = width;
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nuniform float lineWide; attribute float line; float lineHere;",
			)
			.replace(
				"#include <project_vertex>",
				`{
					vec4 seen = modelViewMatrix * vec4(transformed, 1.);
					lineHere = max(line, 0.);
					#ifdef USE_SKINNING
					// Less than nothing: that much of a line, but only as the head is seen from the side, and there on
					// the half that is turned away.
					if (line < 0.) {
						float from = -dot(normalize((modelViewMatrix * skinMatrix * vec4(1., 0., 0., 0.)).xyz), normalize(seen.xyz));
						lineHere = -line * smoothstep(.22, .42, abs(from)) * smoothstep(.7, 0., sign(from) * clamp(position.x * 90., -1., 1.));
					}
					#endif
					transformed += normalize(objectNormal) * lineHere * lineWide * -seen.z;
				}
				#include <project_vertex>
				// Farther away than it is, the more the broader it is, so that it shows round a shape but
				// not through its creases.
				vec4 behind = projectionMatrix * (mvPosition - vec4(0., 0., .004 + 1.1 * lineHere * lineWide * -mvPosition.z, 0.));
				gl_Position.z = behind.z / behind.w * gl_Position.w;`,
			);
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <opaque_fragment>",
			// Not black: the colour it goes round, far darker and somewhat redder.
			"outgoingLight = mix(outgoingLight * .10, vec3(.024, .012, .009), .5);\n#include <opaque_fragment>",
		);
	};
	return line;
}
