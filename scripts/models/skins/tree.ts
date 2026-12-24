/** A tree's bark and its sprays, as the part draws them for its own pictures of whole trees (../../../src/parts/trees/impostor.ts). */
import { DataArrayTexture, DataTexture } from "three";
import { barkTexture, buildBarkData } from "../../../src/parts/trees/bark";
import { buildSpeciesData } from "../../../src/parts/trees/kit";
import { layers, pictureOn, tilesOf } from "../../../src/parts/trees/orders";
import { impostorBakeFragment } from "../../../src/parts/trees/shaders";
import { species } from "../../../src/parts/trees/species";
import { createSprayAtlas, paintSpray } from "../../../src/parts/trees/sprays";
import { swapped } from "../../../src/parts/town/swapped";
import type { Skin } from "../skin";

/** Its colours, as a function: there is one picture to draw to here, not two. */
const drawn = [
	["layout(location = 0) out vec4 gAlbedo;", "vec4 gAlbedo;"],
	["layout(location = 1) out vec4 gNormal;", "vec4 gNormal;"],
	["void main() {", "void drawTree() {"],
].reduce((text, [part, by]) => swapped(text, part!, by!), impostorBakeFragment);
const varyings = /* glsl */ `
varying vec3 vWorld;
varying vec3 vPlain;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vPart;
varying float vHigh;
varying vec4 vSpray;
`;
/** Metres up: past what the foot of a trunk has of its own, which would else be all along it. */
const HIGH = 1.7;

const of = (
	model: number,
	head: string,
	body: string,
	skinned: string,
	reads: Skin["uniforms"],
): Skin => ({
	vertexHead: `${head}\n${varyings}`,
	vertexBody: /* glsl */ `
	vWorld = position;
	vPlain = vNormal = normal;
	vHigh = ${HIGH.toFixed(1)};
${body}`,
	fragmentHead: /* glsl */ `
${drawn}
varying vec3 vWorld;
varying vec3 vPlain;
Skin skinned() {
	drawTree();
${skinned}
}
`,
	uniforms: (renderer) => ({
		uModelId: { value: 0 },
		uSpeciesData: {
			value: buildSpeciesData([species[model]!], [layers[model]!]).tex,
		},
		// (The shader has room for both, and the card draws nothing while one of them is empty.)
		uSprays: { value: new DataTexture(new Uint8Array(4), 1, 1) },
		uBarkTex: { value: new DataArrayTexture(new Uint8Array(4), 1, 1, 1) },
		...reads(renderer),
	}),
	flat: { fits: true },
});

/** One of the bark's own pictures, a unit of its `uv` wide. */
export const bark = (model: number) =>
	of(
		model,
		"",
		"vUv = position.xy; vPart = vec4(0.0, 0.0, 1.0, 0.0); vSpray = vec4(0.0);",
		/* glsl */ `
	vec2 lean = (texture(uBarkTex, vec3(vUv, spRow(uModelId, 6).w)).gb * 2.0 - 1.0) * 0.85;
	return Skin(gAlbedo.rgb, normalize(vec3(lean, 1.0)), 1.0, 0.95, 0.0, vec3(0.0), 1.0);
`,
		() => ({ uBarkTex: { value: barkTexture(buildBarkData()) } }),
	);

/** Its sprays, each on a face of its own: `spray` is the place on that, from 0 to 1, and which of the model's tiles is there. */
export const sprays = (model: number) =>
	of(
		model,
		"attribute vec3 spray;",
		`vUv = spray.xy; vPart = vec4(1.0, 1.0, 1.0, 0.0); vSpray = vec4(${layers[model]![0]}.0 + spray.z, 0.5, 0.0, 0.0);`,
		"	return Skin(gAlbedo.rgb, normalize(vPlain), 1.0, 0.95, 0.0, vec3(0.0), 1.0);",
		(renderer) => {
			const atlas = createSprayAtlas(renderer);
			for (const tile of tilesOf(model))
				atlas.put(tile, paintSpray(tile, pictureOn(tile)));
			return { uSprays: { value: atlas.texture } };
		},
	);
