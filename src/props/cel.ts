/** How a thing is painted that people hold: in two steps and with a line round it, as they are themselves. */
import {
	BackSide,
	BufferAttribute,
	BufferGeometry,
	Color,
	DoubleSide,
	FrontSide,
	Group,
	type Material,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	type Texture,
	Vector4,
} from "three";
import type { Mesh as Shape } from "../algorithms/mesh";
import type { V } from "../algorithms/vector";
import { type Grain, grained, grainNumber } from "./grain-glsl";

/** As a page writes colours. */
type Rgb = readonly [number, number, number];
type Paint = {
	/** Its colour where `much` of the shape is 0, and where it is 1. */
	from: Rgb;
	to: Rgb;
	/** What shade makes of it. */
	shade: Rgb;
	/** It is seen from both sides, and has no line round it but its own edge. */
	thin?: boolean;
	/** How much of what is behind it one does not see, if some of that shows through. */
	covers?: number;
	/** How much of a metal it is, 0 to 1: it has the sky and the ground in it, as bands with an edge. */
	metal?: number;
	/** What is seen on it of what it is of. Its shape says of each corner to which `piece` that belongs. */
	grain?: Grain;
};

/** How far from the lamp a face may be turned before it lies in shade, and how soft the edge is. */
const AT = 0.24;
const SOFT = 0.03;
/** How wide the line is, as a part of how far away it is seen from. */
const LINE = 0.0011;

function geometryOf({ position, normal, index, extra }: Shape, paint: Paint) {
	const geometry = new BufferGeometry();
	const much = extra.much!.data;
	const colours = new Float32Array(position.length);
	const [from, to] = [paint.from, paint.to].map((rgb) =>
		new Color().setRGB(...rgb, "srgb"),
	) as [Color, Color];
	const mixed = new Color();
	// (Or each corner has its own.)
	const own = extra.painted?.data;
	much.forEach((t, i) =>
		(own
			? mixed.setRGB(own[i * 3]!, own[i * 3 + 1]!, own[i * 3 + 2]!, "srgb")
			: mixed.copy(from).lerp(to, t)
		).toArray(colours, i * 3),
	);
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("normal", new BufferAttribute(normal, 3));
	geometry.setAttribute("color", new BufferAttribute(colours, 3));
	geometry.setIndex(new BufferAttribute(index, 1));
	// (Where a corner is on the flat cloth: whoever has it on goes by that.)
	const { sheet, piece } = extra;
	if (piece && paint.grain)
		geometry.setAttribute("piece", new BufferAttribute(piece.data, piece.size));
	if (sheet)
		geometry.setAttribute("sheet", new BufferAttribute(sheet.data, sheet.size));
	return geometry;
}

type Painted = Pick<Paint, "shade" | "thin" | "covers" | "metal" | "grain"> & {
	colour?: Color;
	map?: Texture;
};
/** What anything here is painted with. Whoever draws a pattern on it adds to what it does before it compiles. */
export function painted({
	shade,
	thin,
	covers,
	colour,
	map,
	metal = 0,
	grain,
}: Painted) {
	const material = new MeshLambertMaterial({
		vertexColors: true,
		side: thin ? DoubleSide : FrontSide,
		...(colour && { color: colour }),
		...(map && { map }),
		...(covers !== undefined && { transparent: true, opacity: covers }),
	});
	const tone = { value: new Color(...shade) };
	// (Three.js takes materials of the same words for one program: what differs has to be a number of theirs.)
	const much = { value: metal };
	// (But one that has a grain is another program.)
	if (grain) material.defines = { CEL_GRAIN: grainNumber(grain) };
	if (grain === "glass" || (covers !== undefined && covers < 0.7))
		material.depthWrite = false;
	material.onBeforeCompile = (shader) => {
		if (grain) grained(shader, grain);
		shader.uniforms.celTone = tone;
		shader.uniforms.celMetal = much;
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				"#include <common>\nuniform vec3 celTone;\nuniform float celMetal;",
			)
			.replace(
				"#include <opaque_fragment>",
				/* glsl */ `{
					vec3 base = max(diffuseColor.rgb, vec3(1e-3));
					float l = dot(reflectedLight.directDiffuse / base, vec3(0.33333));
					float lit = smoothstep(${AT - SOFT}, ${AT + SOFT}, l);
					outgoingLight = base * mix(celTone, vec3(1.0), lit);
					${SHINE}
				}
				#include <opaque_fragment>`,
			);
	};
	return material;
}
/** The bands on a metal that looks up, down, or neither. */
const SHINE = /* glsl */ `
	float up = normalize(vNormal).y;
	float sky = smoothstep(0.30, 0.36, up) - smoothstep(0.66, 0.74, up);
	float ground = smoothstep(0.02, 0.10, -up) - smoothstep(0.52, 0.62, -up);
	outgoingLight *= 1.0 + celMetal * (0.5 * sky * mix(0.5, 1.0, lit) - 0.34 * ground);
	outgoingLight += 0.1 * celMetal * sky * lit;`;

/** The shell behind a shape that shows as the line round it; of one that bones move, where they have it. */
export function lined() {
	const material = new MeshBasicMaterial({
		vertexColors: true,
		side: BackSide,
	});
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader.replace(
			"#include <project_vertex>",
			/* glsl */ `{
				vec4 seen = modelViewMatrix * vec4(transformed, 1.0);
				#ifdef USE_SKINNING
					transformed += normalize(objectNormal) * ${LINE} * -seen.z;
				#else
					transformed += normalize(normal) * ${LINE} * -seen.z;
				#endif
			}
			#include <project_vertex>`,
		);
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <opaque_fragment>",
			"outgoingLight = mix(outgoingLight * 0.1, vec3(0.024, 0.012, 0.009), 0.5);\n#include <opaque_fragment>",
		);
	};
	return material;
}

/** What of a thing can be bitten off, one place after the other, and what colour it is within. */
export type Bitten = { bites: readonly V[]; round: number; within: Rgb };
/**
 * Leaves those places out, as many as are gone. What is seen through them is the other side of the thing from within: in
 * one colour, and with nothing on it, it looks as what is bitten through does.
 */
function bitten(
	materials: readonly Material[],
	{ bites, round, within }: Bitten,
) {
	const places = bites.map(() => new Vector4());
	const uniforms = {
		celBites: { value: places },
		celWithin: { value: new Color().setRGB(...within, "srgb") },
	};
	for (const material of materials) {
		const before = material.onBeforeCompile;
		// (A program is found by its words and by these.)
		material.defines = { ...material.defines, CEL_BITES: bites.length };
		material.onBeforeCompile = (shader, renderer) => {
			before.call(material, shader, renderer);
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", "#include <common>\nvarying vec3 celAt;")
				.replace(
					"#include <begin_vertex>",
					"#include <begin_vertex>\ncelAt = position;",
				);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					"#include <common>",
					"#include <common>\nvarying vec3 celAt;\nuniform vec4 celBites[CEL_BITES];\nuniform vec3 celWithin;",
				)
				.replace(
					"#include <clipping_planes_fragment>",
					/* glsl */ `#include <clipping_planes_fragment>
					for (int i = 0; i < CEL_BITES; i++)
						if (distance(celAt, celBites[i].xyz) < celBites[i].w) discard;`,
				);
			if (material.side === DoubleSide)
				shader.fragmentShader = shader.fragmentShader.replace(
					"#include <opaque_fragment>",
					"if (!gl_FrontFacing) outgoingLight = celWithin;\n#include <opaque_fragment>",
				);
		};
	}
	return (much: number) =>
		bites.forEach((at, i) =>
			places[i]!.set(
				...at,
				round * Math.min(1, Math.max(0, much * bites.length - i)),
			),
		);
}

/** All of a thing, its middle at the group's own; whoever has it sets the group's matrix. */
export function celled(
	parts: readonly (readonly [Shape, Paint])[],
	eaten?: Bitten,
) {
	const object = new Group();
	object.matrixAutoUpdate = false;
	const line = lined();
	const materials: Material[] = [line];
	const gone: { dispose(): void }[] = [line];
	for (const [shape, paint] of parts) {
		const geometry = geometryOf(shape, paint);
		const material = painted(paint);
		if (eaten) material.side = DoubleSide;
		materials.push(material);
		const mesh = new Mesh(geometry, material);
		const clear =
			paint.grain === "glass" ||
			(paint.covers !== undefined && paint.covers < 0.8);
		mesh.castShadow = !clear;
		mesh.receiveShadow = true;
		object.add(mesh);
		if (!paint.thin && !clear) object.add(new Mesh(geometry, line));
		gone.push(geometry, material);
	}
	return {
		object,
		...(eaten && { bite: bitten(materials, eaten) }),
		dispose() {
			for (const each of gone) each.dispose();
		},
	};
}

/** What a modelled thing has of one stuff: its colour is this, times what is on its corners, times its picture. */
type Piece = {
	geometry: BufferGeometry;
	colour: Color;
	metal: number;
	map?: Texture;
	printed?: boolean;
	/** It gives light by itself: so many times brighter than what light falls on. */
	glows?: number;
};
/** What shade makes of a stuff, and of a metal, which has more dark in it. */
export const SHADE = [0.6, 0.56, 0.6] as const;
export const METAL_SHADE = [0.5, 0.46, 0.53] as const;
/** What gives light by itself has hardly a side in shade. */
const GLOW = [0.86, 0.8, 0.74] as const;
/** A picture is there to be seen, whatever light falls on it: it is held upright, where the sun hardly gets. */
const PICTURE_SHADE = [0.92, 0.9, 0.92] as const;
const PICTURE = 1.35;

/** Pieces that were modelled, painted the same way. It has their shapes and pictures from now on, and disposes of them. */
export function celledPieces(pieces: readonly Piece[]) {
	const object = new Group();
	const line = lined();
	const gone: { dispose(): void }[] = [line];
	for (const { geometry, colour, metal, map, printed, glows } of pieces) {
		// Printing on a solid object shares its light and its outline.
		const picture = map && !printed;
		const material = painted({
			shade: glows
				? GLOW
				: picture
					? PICTURE_SHADE
					: metal > 0.3
						? METAL_SHADE
						: SHADE,
			colour:
				picture || glows
					? colour.clone().multiplyScalar(glows ?? PICTURE)
					: colour,
			metal,
			...(map && { map }),
		});
		const mesh = new Mesh(geometry, material);
		mesh.castShadow = mesh.receiveShadow = true;
		object.add(mesh);
		// (A picture ends where its frame begins.)
		if (!picture) object.add(new Mesh(geometry, line));
		gone.push(geometry, material, ...(map ? [map] : []));
	}
	return {
		object,
		dispose() {
			for (const each of gone) each.dispose();
		},
	};
}
