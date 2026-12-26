/** Draws a horse (../../algorithms/horse) as the people and the things on a stage are: in two steps, with a line round it. */
import {
	Bone as Joint,
	BufferAttribute,
	BufferGeometry,
	Color,
	DoubleSide,
	Group,
	type Material,
	type Matrix4,
	Skeleton,
	SkinnedMesh,
	Vector3,
} from "three";
import type { Horse, Rgb, Skinned } from "../../algorithms/horse";
import type { Pose } from "../../algorithms/horse/motion";
import { lined, METAL_SHADE, painted, SHADE } from "../cel";

const colourOf = (rgb: Rgb) => new Color().setRGB(...rgb, "srgb");

/** The patterns with a clean edge, the shine on a groomed coat, and nothing else than what `painted` does. */
function coated(second: Rgb, horn: Rgb, gloss: number) {
	const material = painted({ shade: [0.56, 0.52, 0.58] });
	const before = material.onBeforeCompile;
	material.defines = { ...material.defines, HORSE_COAT: 1 };
	const uniforms = {
		coatSecond: { value: colourOf(second) },
		coatHorn: { value: colourOf(horn) },
		coatGloss: { value: gloss },
	};
	material.onBeforeCompile = (shader, renderer) => {
		before.call(material, shader, renderer);
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nattribute vec2 edges;\nvarying vec2 vEdges;",
			)
			.replace(
				"#include <begin_vertex>",
				"#include <begin_vertex>\nvEdges = edges;",
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				"#include <common>\nvarying vec2 vEdges;\nuniform vec3 coatSecond;\nuniform vec3 coatHorn;\nuniform float coatGloss;",
			)
			.replace(
				"#include <color_fragment>",
				/* glsl */ `#include <color_fragment>
				{
					vec2 soft = max(fwidth(vEdges) * 0.75, vec2(1e-5));
					vec2 on = smoothstep(-soft, soft, vEdges);
					diffuseColor.rgb = mix(diffuseColor.rgb, coatSecond, on.x);
					diffuseColor.rgb = mix(diffuseColor.rgb, coatHorn, on.y);
				}`,
			)
			.replace(
				"#include <opaque_fragment>",
				/* glsl */ `{
					// (Where it looks up to the sky, as a brushed coat does: a band with an edge.)
					vec3 n = normalize(vNormal);
					float up = dot(n, normalize((viewMatrix * vec4(0.25, 1.0, 0.1, 0.0)).xyz));
					float sheen = smoothstep(0.80, 0.86, up) * 0.6 + smoothstep(0.93, 0.96, up) * 0.4;
					outgoingLight += coatGloss * sheen * (0.35 * outgoingLight + vec3(0.018, 0.02, 0.024));
				}
				#include <opaque_fragment>`,
			);
	};
	return material;
}

function geometryOf(shape: Skinned, colours: Float32Array) {
	const geometry = new BufferGeometry();
	const put = (name: string, data: Float32Array | Uint16Array, size: number) =>
		geometry.setAttribute(name, new BufferAttribute(data, size));
	put("position", shape.position, 3);
	put("normal", shape.normal, 3);
	put("color", colours, 3);
	put("skinIndex", shape.joints, 4);
	put("skinWeight", shape.weights, 4);
	if (shape.extra.edges) put("edges", shape.extra.edges.data, 2);
	geometry.setIndex(new BufferAttribute(shape.index, 1));
	return geometry;
}
/** A colour for each corner, as the light is reckoned with. */
function linear(many: number, of: (i: number) => Rgb) {
	const all = new Float32Array(many * 3);
	const colour = new Color();
	for (let i = 0; i < many; i++)
		colour.setRGB(...of(i), "srgb").toArray(all, i * 3);
	return all;
}

export type HorseDrawn = {
	object: Group;
	/** Has it stand so. */
	pose(now: Pose): void;
	/** Where a place on a bone is now, from the horse's own middle: the place is said as it is in the pose that it is built in. */
	at(
		bone: Horse["bones"][number]["name"],
		place: readonly [number, number, number],
		into?: Vector3,
	): Vector3;
	dispose(): void;
};
export function drawHorse(horse: Horse): HorseDrawn {
	const object = new Group();
	const joints = new Map<string, Joint>();
	const places = new Map(
		horse.bones.map(({ name, at }) => [name as string, at]),
	);
	for (const { name, of, at } of horse.bones) {
		const joint = new Joint();
		joint.name = name;
		joints.set(name, joint);
		const from = of ? places.get(of)! : ([0, 0, 0] as const);
		joint.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
		(of ? joints.get(of)! : object).add(joint);
	}
	const root = joints.get("pelvis")!;
	const home = root.position.clone();
	object.updateMatrixWorld(true);
	const skeleton = new Skeleton([...joints.values()]);
	const line = lined();
	const gone: { dispose(): void }[] = [line, skeleton];

	function put(
		shape: Skinned,
		colours: Float32Array,
		material: Material,
		bare = false,
	) {
		const geometry = geometryOf(shape, colours);
		gone.push(geometry, material);
		for (const each of bare ? [material] : [material, line]) {
			const mesh = new SkinnedMesh(geometry, each);
			mesh.bind(skeleton, object.matrixWorld);
			// (Its bones may have it anywhere: how far it reaches is not known from its corners.)
			mesh.frustumCulled = false;
			mesh.castShadow = mesh.receiveShadow = each === material;
			object.add(mesh);
		}
	}
	const own = (shape: Skinned) => {
		const { data } = shape.extra.painted!;
		return linear(data.length / 3, (i) => [
			data[i * 3]!,
			data[i * 3 + 1]!,
			data[i * 3 + 2]!,
		]);
	};
	const plain = (shape: Skinned, rgb: Rgb) =>
		linear(shape.position.length / 3, () => rgb);
	const { second, horn, mane, leather } = horse.colours;
	put(horse.skin, own(horse.skin), coated(second, horn, 1));
	const ears = painted({ shade: SHADE });
	ears.side = DoubleSide;
	put(horse.ears, own(horse.ears), ears);
	put(horse.lids, own(horse.lids), painted({ shade: SHADE }), true);
	const eyes = painted({ shade: [0.75, 0.72, 0.75] });
	glinting(eyes);
	put(horse.eyes, own(horse.eyes), eyes, true);
	for (const shape of horse.hair) {
		const { along, shade } = shape.extra;
		put(
			shape,
			linear(shape.position.length / 3, (i) => {
				const much = 0.74 + 0.4 * shade!.data[i]! + 0.12 * along!.data[i]!;
				return mane.map((c) => Math.min(1, c * much)) as unknown as Rgb;
			}),
			brushed(),
		);
	}
	if (horse.leather)
		put(
			horse.leather,
			plain(horse.leather, leather),
			painted({ shade: SHADE }),
		);
	if (horse.cloth)
		put(
			horse.cloth,
			plain(horse.cloth, [0.42, 0.45, 0.47]),
			painted({ shade: SHADE }),
		);
	if (horse.metal)
		put(
			horse.metal,
			plain(horse.metal, [0.68, 0.64, 0.54]),
			painted({ shade: METAL_SHADE, metal: 1 }),
			true,
		);

	const inverse = new Map(
		[...joints.values()].map((joint, i) => [
			joint.name,
			skeleton.boneInverses[i]!,
		]),
	);
	const spot = new Vector3();
	return {
		object,
		pose({ root: moved, turns }) {
			root.position.set(
				home.x + moved[0],
				home.y + moved[1],
				home.z + moved[2],
			);
			for (const [name, joint] of joints) {
				const turn = turns[name as keyof typeof turns];
				if (turn) joint.quaternion.set(...turn);
				else joint.quaternion.identity();
			}
		},
		at(bone, place, into = spot) {
			const joint = joints.get(bone)!;
			joint.updateWorldMatrix(true, false);
			into.set(...place).applyMatrix4(inverse.get(bone) as Matrix4);
			into.applyMatrix4(joint.matrixWorld);
			return object.worldToLocal(into);
		},
		dispose() {
			for (const each of gone) each.dispose();
		},
	};
}
/** Hair that hangs has a band of light across it. */
function brushed() {
	const material = painted({ shade: SHADE });
	const before = material.onBeforeCompile;
	material.defines = { ...material.defines, HORSE_HAIR: 1 };
	material.onBeforeCompile = (shader, renderer) => {
		before.call(material, shader, renderer);
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <opaque_fragment>",
			/* glsl */ `{
				vec3 n = normalize(vNormal);
				float up = dot(n, normalize((viewMatrix * vec4(0.3, 0.75, 0.3, 0.0)).xyz));
				outgoingLight += smoothstep(0.74, 0.8, up) * (0.3 * outgoingLight + vec3(0.016, 0.017, 0.021));
			}
			#include <opaque_fragment>`,
		);
	};
	return material;
}
/** The light of the sky in a wet eye: a spot that stays above, wherever it looks. */
function glinting(material: ReturnType<typeof painted>) {
	const before = material.onBeforeCompile;
	material.defines = { ...material.defines, HORSE_EYE: 1 };
	material.onBeforeCompile = (shader, renderer) => {
		before.call(material, shader, renderer);
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <opaque_fragment>",
			/* glsl */ `{
				vec3 n = normalize(vNormal);
				vec3 sky = normalize(vec3(-0.28, 0.42, 0.86));
				float d = dot(n, sky);
				outgoingLight += vec3(0.8, 0.82, 0.84) * smoothstep(0.972, 0.98, d);
				outgoingLight += vec3(0.014, 0.011, 0.01) * smoothstep(0.1, -0.5, n.y);
			}
			#include <opaque_fragment>`,
		);
	};
}
