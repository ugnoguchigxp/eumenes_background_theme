/** Draws what is written by hand on the faces of a thing (../things/kit/thing.ts), and what was wiped off there. */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	Group,
	Matrix4,
	Mesh,
	PlaneGeometry,
	Vector2,
	Vector3,
} from "three";
import { lettersOf, writing } from "../algorithms/writing";
import { head, strokeHead, strokes, wiped } from "../parts/writing/glsl";
import { lettersFor } from "../parts/writing/load";
import type { StuffName } from "../parts/household/kinds";
import type { Face } from "../things/kit/thing";
import { painted, SHADE } from "./cel";
import { colourOf } from "./changing";
import type { Held } from "./made";

/** Metres that it lies before its face, so that it is never behind it from afar. */
const [DUST, INK] = [0.0002, 0.0004];

/** Chalk and ink are painted as the thing itself is, by a pattern of their own. */
function material(name: string, own: string, body: string, uniforms: object) {
	const material = painted({ shade: SHADE });
	Object.assign(material, {
		transparent: true,
		depthWrite: false,
		polygonOffset: true,
		polygonOffsetFactor: -1,
		polygonOffsetUnits: -1,
		// (A program is found by its words and by these.)
		defines: { [`WRITTEN_${name}`]: 1 },
	});
	const before = material.onBeforeCompile;
	const stroke = own.includes("writeOn");
	material.onBeforeCompile = (shader, renderer) => {
		before.call(material, shader, renderer);
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				`#include <common>\nvarying vec2 writeAt;${stroke ? "\nattribute vec4 on;\nattribute vec3 own;\nvarying vec4 writeOn;\nvarying vec3 writeOwn;" : ""}`,
			)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>\nwriteAt = position.xy;${stroke ? "\nwriteOn = on;\nwriteOwn = own;" : ""}`,
			);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${head}\n${own}`)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>\n{${body}}`,
			);
	};
	return material;
}

const paint = (stuff: StuffName) =>
	new Color().setRGB(...(colourOf(stuff) as [number, number, number]), "srgb");
function coloured(
	geometry: BufferGeometry,
	of: (corner: number) => Color,
): BufferGeometry {
	const { count } = geometry.getAttribute("position");
	const colours = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) of(i).toArray(colours, i * 3);
	geometry.setAttribute("color", new BufferAttribute(colours, 3));
	return geometry;
}

/** The strokes of a text as one shape, each corner in the colour of its chalk. */
async function strokesOn({ text, wide, high, ink, mark }: Face) {
	const { seed, ...own } = text!;
	const letters = await lettersFor(lettersOf(own.hand), own.words);
	const { shape } = writing({ ...own, wide, high }, letters, seed);
	if (!shape) return undefined;
	const { position, normal, index, extra } = shape;
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("normal", new BufferAttribute(normal, 3));
	for (const name of ["on", "own"] as const) {
		const { data, size } = extra[name]!;
		geometry.setAttribute(name, new BufferAttribute(data, size));
	}
	geometry.setIndex(new BufferAttribute(index, 1));
	const [usual, other] = [paint(ink), paint(mark)];
	const marked = extra.own!.data;
	return coloured(geometry, (i) => (marked[i * 3 + 2] ? other : usual));
}

/** All of it, its middle at that of the thing. `set`: so much of it is written, 0 to 1, stroke after stroke. */
export function written(
	faces: readonly Face[],
	{ placed, turned }: Pick<Held, "placed" | "turned">,
) {
	const object = new Group();
	object.matrixAutoUpdate = false;
	const much = { value: 1 };
	const gone: { dispose(): void }[] = [];
	let over = false;
	/** A shape on a face, so far before it. */
	const lay = (
		{ at, up, out }: Face,
		geometry: BufferGeometry,
		own: Mesh["material"],
		before: number,
	) => {
		const mesh = new Mesh(geometry, own);
		const [y, z] = [up, out].map((way) => new Vector3(...turned(way))) as [
			Vector3,
			Vector3,
		];
		mesh.matrixAutoUpdate = false;
		mesh.matrix
			.makeBasis(new Vector3().crossVectors(y, z), y, z)
			.premultiply(
				new Matrix4().makeTranslation(
					new Vector3(...placed(at)).addScaledVector(z, before),
				),
			);
		// (It lies flat on what throws one.)
		mesh.castShadow = false;
		mesh.receiveShadow = true;
		object.add(mesh);
	};
	const kept = <T extends { dispose(): void }>(it: T) => {
		gone.push(it);
		return it;
	};
	/** What stands on both sides of a thing is worked out once. */
	const shapes = new Map<Face["text"], ReturnType<typeof strokesOn>>();
	for (const face of faces) {
		const { wide, high, with: how, text } = face;
		if (text && !shapes.has(text)) shapes.set(text, strokesOn(face));
		const dust = how === "chalk" ? "chalk-white" : "ink-black";
		const geometry = coloured(new PlaneGeometry(wide, high), () => paint(dust));
		lay(
			face,
			kept(geometry),
			kept(
				material(
					`WIPED_${how}`,
					"uniform float writeWiped;\nuniform vec2 writeSize;",
					wiped[how],
					{
						writeWiped: { value: face.wiped },
						writeSize: { value: new Vector2(wide, high) },
					},
				),
			),
			DUST,
		);
	}
	const ready = Promise.all(
		faces.map(async (face) => {
			const geometry = await shapes.get(face.text);
			if (!geometry) return;
			if (over) return geometry.dispose();
			const { with: how } = face;
			lay(
				face,
				kept(geometry),
				kept(material(how, strokeHead, strokes[how], { writeMuch: much })),
				INK,
			);
		}),
	).then(() => {});
	return {
		object,
		...(shapes.size && { ready }),
		set(to: number) {
			much.value = to;
		},
		dispose() {
			over = true;
			for (const each of gone) each.dispose();
		},
	};
}
