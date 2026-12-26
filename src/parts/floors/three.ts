/** A floor (../../algorithms/floors) for three.js: its numbers as values and textures for ./glsl.ts, and its look on one of three.js's own materials. */
import {
	BufferAttribute,
	BufferGeometry,
	ClampToEdgeWrapping,
	Color,
	DataTexture,
	DataUtils,
	FloatType,
	HalfFloatType,
	LinearFilter,
	LinearMipmapLinearFilter,
	type MeshLambertMaterial,
	type MeshStandardMaterial,
	NearestFilter,
	RedIntegerFormat,
	RGBAFormat,
	type Texture,
	UnsignedByteType,
	Vector2,
	Vector3,
	Vector4,
} from "three";
import {
	beyond,
	layings,
	type Plan,
	stamps,
	type Surface,
	tableOf,
	TONES,
	type Water,
} from "../../algorithms/floors";
import type { Mesh as Shape } from "../../algorithms/mesh";
import { floorGlsl, type Layers, layersOf } from "./glsl";

type Rgb = readonly [number, number, number];

function plain<T extends Texture>(map: T) {
	map.wrapS = map.wrapT = ClampToEdgeWrapping;
	map.minFilter = map.magFilter = NearestFilter;
	map.unpackAlignment = 1;
	map.needsUpdate = true;
	return map;
}
function planMap({ nx, nz, cells }: Plan) {
	const map = new DataTexture(
		cells,
		nx,
		nz,
		RedIntegerFormat,
		UnsignedByteType,
	);
	map.internalFormat = "R8UI";
	return plain(map);
}
function heightsMap({ nx, nz, height, over, away }: Water) {
	const data = new Uint16Array(nx * nz * 4);
	// (Only how much higher one place is than the next is read: about their middle the numbers are finer.)
	const mean = height.reduce((sum, v) => sum + v, 0) / height.length;
	for (let i = 0; i < height.length; i++) {
		data[i * 4] = DataUtils.toHalfFloat(height[i]! - mean);
		data[i * 4 + 1] = DataUtils.toHalfFloat(over?.[i] ?? -1);
		data[i * 4 + 2] = DataUtils.toHalfFloat(away?.[i] ?? 9);
	}
	const map = plain(new DataTexture(data, nx, nz, RGBAFormat, HalfFloatType));
	map.minFilter = LinearMipmapLinearFilter;
	map.magFilter = LinearFilter;
	map.generateMipmaps = true;
	return map;
}

/** What ./glsl.ts reads of a floor in these colours (0 to 1, as they are to be seen); and lets go of its textures. */
export function floorValues(own: Surface, colours: readonly Rgb[]) {
	const { size, laid, grain, mottle, stamp, plan, pile, heights, glints } = own;
	const four = (...v: [number, number, number, number]) => ({
		value: new Vector4(...v),
	});
	const maps: Texture[] = [];
	const kept = <T extends Texture>(map: T) => {
		maps.push(map);
		return { value: map };
	};
	const table = laid && laid.by !== "points" && layings[laid.by];
	return {
		uniforms: {
			uFloorTones: {
				value: Array.from({ length: TONES }, (_, i) => {
					const { r, g, b } = new Color().setRGB(
						...(colours[i] ?? colours[0]!),
						"srgb",
					);
					return new Vector3(r, g, b);
				}),
			},
			uFloorSize: four(
				size[0] / 2,
				size[1] / 2,
				Math.max(0.002, own.corner),
				own.oval ? 1 : 0,
			),
			uFloorGrain: four(
				grain?.long ?? 1,
				grain?.wide ?? 1,
				grain?.shows ?? 0,
				grain?.high ?? 0,
			),
			// (How wide one is comes first there.)
			uFloorMottle: four(
				mottle?.wide ?? 1,
				0,
				mottle?.shows ?? 0,
				mottle?.high ?? 0,
			),
			uFloorStamp: four(
				stamp ? stamps.indexOf(stamp.as) + 1 : 0,
				stamp?.pitch ?? 1,
				stamp?.high ?? 0,
				stamp?.shows ?? 0,
			),
			uFloorSkin: four(own.rough, own.sheen ?? 0, own.pores, own.metal ?? 0),
			uFloorLate: four(
				own.wet ?? 0,
				own.worn ?? 0,
				own.through ?? 0,
				pile?.lots ?? 0,
			),
			uFloorLine: { value: new Vector2(...(own.line ?? [0, 0])) },
			...(laid && {
				uFloorUnit: { value: new Vector2(...laid.unit) },
				uFloorFrom: { value: new Vector2(...(laid.from ?? [0, 0])) },
				uFloorLaid: four(
					laid.turned ?? 0,
					laid.slides ?? 0,
					laid.bows ?? 0,
					laid.hem ?? 0,
				),
				uFloorJoint: four(laid.joint, laid.deep, laid.bevel, laid.tilts ?? 0),
				uFloorOdds: {
					value: new Vector2(
						laid.varies ?? 0,
						laid.colours === "turns" ? 1 : laid.colours === "any" ? 2 : 0,
					),
				},
				uFloorPoints: {
					value: new Vector2(laid.loose ?? 0, laid.rounded ?? 0),
				},
			}),
			...(table && {
				uFloorTable: kept(
					plain(
						new DataTexture(
							tableOf(table),
							table.across,
							table.rows,
							RGBAFormat,
							FloatType,
						),
					),
				),
				uFloorTurns: {
					value: new Vector3(table.across, table.rows, table.shear),
				},
			}),
			...(plan && { uFloorPlan: kept(planMap(plan)) }),
			...(pile && {
				uFloorPile: four(pile.high, pile.pitch, pile.thick, pile.loops),
				uFloorLean: four(pile.leans, pile.wild, pile.over, pile.lines ?? 0),
				uFloorTufts: {
					value: new Vector3(pile.splays, beyond(own), pile.tiles ?? 0),
				},
			}),
			...(heights && { uFloorHeights: kept(heightsMap(heights)) }),
			...(glints && {
				uFloorGlints: {
					value: new Vector3(glints.wide, glints.many, glints.bright),
				},
			}),
		},
		dispose() {
			for (const map of maps) map.dispose();
		},
	};
}
export type FloorValues = ReturnType<typeof floorValues>["uniforms"];

/** A shape whose corners say where they lie on the floor (`extra.on`). */
export function floorGeometry({ position, normal, index, extra }: Shape) {
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("normal", new BufferAttribute(normal, 3));
	geometry.setAttribute("floorOn", new BufferAttribute(extra.on!.data, 4));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

const vertexHead = /* glsl */ `#include <common>
attribute vec4 floorOn;
varying vec4 vFloorOn;
varying vec3 vFloorAcross;
varying vec3 vFloorUp;`;
/** (Its last number is how steep it lies there: so its frame is known also on its sides.) */
const vertexBody = /* glsl */ `#include <project_vertex>
vFloorOn = floorOn;
vFloorAcross = normalMatrix * vec3(1.0, 0.0, 0.0);
vFloorUp = normalMatrix * vec3(0.0, cos(floorOn.w), -sin(floorOn.w));`;
const fragmentHead = (layers: Layers) => /* glsl */ `#include <common>
varying vec4 vFloorOn;
varying vec3 vFloorAcross;
varying vec3 vFloorUp;
uniform mat4 projectionMatrix;
${floorGlsl(layers)}
Floor floorHere;
/** From the floor's frame to that of the eye. */
mat3 floorFrame;
bool floorFaced;`;
/** (Lower than any backing: it is a side or the underside, and has nothing of what is on top but what is knotted through it.) */
const fragmentBody = ({
	pile,
	plan,
}: Layers) => /* glsl */ `#include <color_fragment>
{
	vec3 up = normalize(vFloorUp), across_ = normalize(vFloorAcross);
	floorFrame = mat3(across_, cross(across_, up), up);
	vec3 look = normalize(isOrthographic ? vec3(0.0, 0.0, -1.0) : -vViewPosition);
	floorFaced = vFloorOn.z > -0.5;
	if (floorFaced) {
		if (!floorAt(vFloorOn.xyz, look * floorFrame, floorHere)) discard;
		diffuseColor.rgb = floorHere.colour;
	} else {
		floorPixel = 0.7 * length(fwidth(vFloorOn.xy));
		floorHere = Floor(${plan ? "floorPlanned(vFloorOn.xy, uFloorTones[0]) * 0.8" : "uFloorTones[0] * 0.7"}, 0.92, 0.0, 0.0, uFloorLate.z, vec3(0.0, 0.0, 1.0), 0.8, -1.0, 0.0, 0.0, 0.0);
		diffuseColor.rgb = floorHere.colour;
	}
	${
		pile
			? /* glsl */ `
	// (What stands in the pile is hidden only by the tufts before it.)
	vec4 there = projectionMatrix * vec4(-vViewPosition + look * (floorHere.below / max(-dot(look, up), 0.02)), 1.0);
	gl_FragDepth = there.z / there.w * 0.5 + 0.5;`
			: ""
	}
}`;
/** What stands on it: level, and hardly rough at all. */
const waterFaced = /* glsl */ `
	vec3 floorLevel = normalize(vec3((vec2(noise2(vFloorOn.xy * 9.0, 81u), noise2(vFloorOn.xy * 9.0, 82u)) - 0.5) * 0.012, 1.0));`;

/** Has a material of three.js's own show a floor, whatever lights there are: on a shape from `floorGeometry`. */
export function floored(
	material: MeshStandardMaterial | MeshLambertMaterial,
	own: Surface,
	uniforms: FloorValues,
) {
	const layers = layersOf(own);
	const before = material.onBeforeCompile;
	material.customProgramCacheKey = () => `floor ${JSON.stringify(layers)}`;
	material.onBeforeCompile = (shader, renderer) => {
		before.call(material, shader, renderer);
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", vertexHead)
			.replace("#include <project_vertex>", vertexBody);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", fragmentHead(layers))
			.replace("#include <color_fragment>", fragmentBody(layers))
			.replace(
				"#include <roughnessmap_fragment>",
				"float roughnessFactor = mix(floorHere.rough, 0.04, floorHere.stands);",
			)
			.replace(
				"#include <metalnessmap_fragment>",
				"float metalnessFactor = floorHere.metal * (1.0 - floorHere.stands);",
			)
			.replace(
				"#include <normal_fragment_maps>",
				/* glsl */ `if (floorFaced) {${waterFaced}
	normal = normalize(floorFrame * mix(floorHere.n, floorLevel, floorHere.stands));
	// (Steep as a tuft may be, one never sees it from behind.)
	normal = normalize(normal + normalize(vViewPosition) * max(0.0, 0.04 - dot(normal, normalize(vViewPosition))));
}`,
			)
			.replace(
				"#include <aomap_fragment>",
				/* glsl */ `reflectedLight.indirectDiffuse *= floorHere.open;
reflectedLight.indirectSpecular *= floorHere.open;
reflectedLight.directDiffuse *= 0.25 + 0.75 * floorHere.open;
// (Fluff at the rim of what one sees catches light from behind.)
reflectedLight.indirectDiffuse *= 1.0 + 1.6 * floorHere.sheen * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
${
	layers.glints
		? `#if NUM_DIR_LIGHTS > 0
	if (floorFaced) reflectedLight.directSpecular += directionalLights[0].color * floorGlints(vFloorOn.xy, directionalLights[0].direction * floorFrame, normalize(vViewPosition) * floorFrame) * 0.3 * reflectedLight.directDiffuse;
#endif`
		: ""
}`,
			);
	};
	return material;
}
