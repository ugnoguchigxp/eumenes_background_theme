import {
	MeshBasicMaterial,
	MeshLambertMaterial,
	MeshPhongMaterial,
	MeshPhysicalMaterial,
	MeshStandardMaterial,
	MeshToonMaterial,
	ShaderLib,
	type Material,
	type WebGLProgramParametersWithUniforms,
	type WebGLRenderer,
} from "three";
import { describe, expect, test } from "bun:test";
import { elementSurface } from "../src/parts/elements/glsl";
import { elements } from "../src/parts/elements/kinds";
import { createElement } from "../src/parts/elements/three";
import { visions } from "../src/parts/vision/kinds";

test("every element is a vision too, and they stand together among those", () => {
	const from = visions.indexOf(elements[0]);
	expect(visions.slice(from, from + elements.length)).toEqual([...elements]);
});

test("each element has its two functions, and closes every bracket", () => {
	for (const element of elements) {
		const code = elementSurface(element);
		expect(code).toContain(`Grain ${element}Grain(Place p)`);
		expect(code).toContain(
			`vec3 ${element}Lit(Grain g, Seeing s, vec3 own, vec3 through)`,
		);
		expect(code).not.toContain("undefined");
		for (const [open, close] of ["()", "{}", "[]"])
			expect(code.split(open!).length).toBe(code.split(close!).length);
	}
});

const kinds = [
	["basic", () => new MeshBasicMaterial()],
	["lambert", () => new MeshLambertMaterial()],
	["phong", () => new MeshPhongMaterial()],
	["toon", () => new MeshToonMaterial()],
	["standard", () => new MeshStandardMaterial()],
	["physical", () => new MeshPhysicalMaterial()],
] as const;
/** The shader a material would be drawn with. */
function shaderOf(material: Material, kind: (typeof kinds)[number][0]) {
	const { vertexShader, fragmentShader } = ShaderLib[kind]!;
	const shader = { uniforms: {}, vertexShader, fragmentShader };
	material.onBeforeCompile(
		shader as WebGLProgramParametersWithUniforms,
		undefined as unknown as WebGLRenderer,
	);
	return shader;
}

describe("a thing made anew", () => {
	test.each(kinds)("of a %s material", (kind, make) => {
		for (const element of elements) {
			const material = make();
			createElement(element).apply(material);
			const { vertexShader, fragmentShader } = shaderOf(material, kind);
			expect(vertexShader).toContain("vElementAt = position * size;");
			// It takes what three.js has lit, before that goes to the picture.
			expect(fragmentShader.indexOf(`${element}On(body`)).toBeLessThan(
				fragmentShader.indexOf("#include <opaque_fragment>"),
			);
		}
	});
	test("each element has a program of its own, and keeps what the material did before", () => {
		const keys = new Set<string>();
		for (const element of elements) {
			const material = new MeshStandardMaterial();
			let asked = 0;
			material.onBeforeCompile = () => void asked++;
			let key = "its own";
			material.customProgramCacheKey = () => key;
			createElement(element).apply(material);
			shaderOf(material, "standard");
			expect(asked).toBe(1);
			expect(material.customProgramCacheKey()).toStartWith(key);
			// It may be turned to something else while the element is on it.
			key = "another";
			expect(material.customProgramCacheKey()).toStartWith(key);
			keys.add(material.customProgramCacheKey());
		}
		expect(keys.size).toBe(elements.length);
	});
	test("all it is put on goes by one clock, and `dispose` gives the materials back", () => {
		const element = createElement("water", { size: 0.5 });
		const [one, other] = [new MeshStandardMaterial(), new MeshBasicMaterial()];
		const { onBeforeCompile, customProgramCacheKey } = one;
		element.apply(one);
		element.apply(one);
		element.apply(other);
		const shaders = [shaderOf(one, "standard"), shaderOf(other, "basic")];
		element.set({ seconds: 7, amount: 0.25 });
		for (const { uniforms } of shaders)
			expect(uniforms).toMatchObject({
				uElementTime: { value: 7 },
				uElementAmount: { value: 0.25 },
			});
		// Half as large a thing, twice as many waves over a metre of it.
		const often = () =>
			(shaders[0]!.uniforms as Record<string, { value: number }>).uElementOften!
				.value;
		const before = often();
		element.set({ size: 1 });
		expect(often()).toBe(before / 2);
		const version = one.version;
		element.dispose();
		expect(one.onBeforeCompile).toBe(onBeforeCompile);
		expect(one.customProgramCacheKey).toBe(customProgramCacheKey);
		expect(one.version).toBeGreaterThan(version);
	});
});
