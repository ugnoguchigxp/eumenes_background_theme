import { Material, type WebGLProgramParametersWithUniforms } from "three";
import { pieced } from "../pieces";
import { visionNoise } from "../vision/patterns";
import { elementSurface } from "./glsl";
import type { Element } from "./kinds";

/** Where a corner lies on the thing in metres, before bones or morphs move it; and, along the same axes, where up is. */
const vertexHead = /* glsl */ `
varying vec3 vElementAt;
varying vec3 vElementNormal;
varying vec3 vElementUp;
varying vec3 vElementSeen;
varying vec3 vElementLooks;
`;
const vertexBody = /* glsl */ `
	{
		mat4 stands = modelMatrix;
		mat3 turned = normalMatrix;
		#ifdef USE_INSTANCING
			stands = stands * instanceMatrix;
			turned = turned * mat3(instanceMatrix);
		#endif
		#ifdef USE_BATCHING
			stands = stands * batchingMatrix;
			turned = turned * mat3(batchingMatrix);
		#endif
		vec3 size = vec3(length(stands[0].xyz), length(stands[1].xyz), length(stands[2].xyz));
		vElementAt = position * size;
		vElementNormal = normal / size;
		vElementUp = vec3(stands[0].y, stands[1].y, stands[2].y) / size;
		vElementSeen = mvPosition.xyz;
		vElementLooks = turned * normal;
	}
`;
const fragmentHead = (element: Element) => /* glsl */ `
${vertexHead}
/** The seconds; how much of it is the element; and how often its pattern comes in a metre. */
uniform float uElementTime;
uniform float uElementAmount;
uniform float uElementOften;
${visionNoise}
${elementSurface(element)}
`;
/** After three.js has lit it: what it would have shown is what it is made anew from. */
const fragmentBody = (element: Element) => /* glsl */ `
	{
		vec3 flat_ = eUnit(cross(dFdx(vElementSeen), dFdy(vElementSeen)));
		#if defined(STANDARD) || defined(LAMBERT) || defined(PHONG) || defined(TOON)
			vec3 looks = normal;
		#else
			// Of a material that knows no light nobody has worked it out.
			vec3 looks = dot(vElementLooks, vElementLooks) > 1e-8 ? normalize(vElementLooks) : flat_;
			looks *= dot(flat_, looks) < 0.0 ? -1.0 : 1.0;
		#endif
		#ifdef TONE_MAPPING
			float exposed = max(toneMappingExposure, 1e-4);
		#else
			float exposed = 1.0;
		#endif
		vec3 shown = pow(clamp(outgoingLight * exposed, 0.0, 1.0), vec3(1.0 / 2.2));
		Body body = Body(
			vElementAt * uElementOften, uElementOften, vElementNormal,
			// The beds of stone are the thing's own, and turn with it; what flows knows where down is.
			${element === "earth" ? "vec3(0.0, 1.0, 0.0)" : "eUnit(vElementUp)"},
			vElementSeen, looks, eUnit((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.0);
		vec3 anew = pow(${element}On(body, uElementTime, shown), vec3(2.2)) / exposed;
		outgoingLight = mix(outgoingLight, anew, uElementAmount);
	}
`;

/** What has ever been made of an element, by whomever. */
const before = new WeakSet<Material>();

/** How often a pattern comes over a thing, from one of its ends to the other. */
const OVER = 3.2;

/**
 * A thing made anew of an element, whatever its material: three.js's basic, Lambert, Phong, toon, standard and physical
 * ones. Their lights, shadows, maps, fog, bones and instances go on as before; what comes of them is what the element is
 * drawn from. `size`: how large the thing is, in metres, so that a cup and a house have about as many stones.
 * All that `apply` was called for goes by one clock and one amount, which `set` gives and which take hold at the next
 * picture; `dispose` gives every material back what it was.
 */
export function createElement(
	element: Element,
	{ size = 1, amount = 1 }: { size?: number; amount?: number } = {},
) {
	const uniforms = {
		uElementTime: { value: 0 },
		uElementAmount: { value: amount },
		uElementOften: { value: OVER / size },
	};
	const [head, body] = [fragmentHead(element), fragmentBody(element)];
	const worn = new Map<
		Material,
		Pick<Material, "onBeforeCompile" | "customProgramCacheKey">
	>();
	return {
		apply(material: Material) {
			if (worn.has(material)) return;
			const { onBeforeCompile, customProgramCacheKey } = material;
			worn.set(material, { onBeforeCompile, customProgramCacheKey });
			// three.js's own key is what `onBeforeCompile` says, which is another from here on; any other may still change.
			const plain = material.customProgramCacheKey();
			const isPlain =
				customProgramCacheKey === Material.prototype.customProgramCacheKey;
			// three.js would go back to the program it had, but not to that one's uniforms: they are only given anew with a new one.
			if (before.has(material)) material.dispose();
			before.add(material);
			material.onBeforeCompile = (
				shader: WebGLProgramParametersWithUniforms,
				renderer,
			) => {
				onBeforeCompile.call(material, shader, renderer);
				Object.assign(shader.uniforms, uniforms);
				shader.vertexShader = pieced(shader.vertexShader, {
					common: (piece) => piece + vertexHead,
					project_vertex: (piece) => piece + vertexBody,
				});
				shader.fragmentShader = pieced(shader.fragmentShader, {
					common: (piece) => piece + head,
					opaque_fragment: (piece) => body + piece,
				});
			};
			material.customProgramCacheKey = () =>
				`${isPlain ? plain : customProgramCacheKey.call(material)}element:${element}`;
			material.needsUpdate = true;
		},
		set(next: { seconds?: number; amount?: number; size?: number }) {
			if (next.seconds !== undefined)
				uniforms.uElementTime.value = next.seconds;
			if (next.amount !== undefined)
				uniforms.uElementAmount.value = next.amount;
			if (next.size !== undefined)
				uniforms.uElementOften.value = OVER / next.size;
		},
		dispose() {
			for (const [material, own] of worn)
				Object.assign(material, own, { needsUpdate: true });
			worn.clear();
		},
	};
}
