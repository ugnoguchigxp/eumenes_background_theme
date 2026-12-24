import {
	BufferGeometry,
	Float32BufferAttribute,
	type IUniform,
	Mesh,
	ShaderMaterial,
	Vector4,
} from "three";
import type { Garden } from "./compose";
import { fenceLines } from "./fences";
import { heapOf } from "./heap";
import { hedge, nothing, rounded } from "./hedges";
import { asItIs, type Place } from "./kinds";
import {
	besideFragment,
	besideVertex,
	clippedFragment,
	clippedVertex,
	heapFragment,
	heapVertex,
	leaves,
} from "./open-glsl";
import { type WaterFace, waterFace } from "./rim";
import { skinned, skins, surfaceOf } from "./surfaces";

/** What a court has besides sand, moss and stones: clipped shrubs, a cone of sand, and water beside it. */
export function createBeyond({
	uniforms,
	light,
}: {
	uniforms: Record<string, IUniform>;
	light: string;
}) {
	const heapy = new ShaderMaterial({
		uniforms,
		vertexShader: heapVertex,
		fragmentShader: heapFragment(light),
	});
	const leafy = [0, 1].map(
		(sort) =>
			new ShaderMaterial({
				uniforms: { ...uniforms, uSort: { value: sort } },
				vertexShader: clippedVertex,
				fragmentShader: clippedFragment(light),
				// (Its leaves' edges are as smooth as the picture's own samples make them.)
				alphaToCoverage: true,
			}),
	);
	/** Water that runs so many metres a second; `own`: which way its places lie in the land. */
	const flowing = (own: Record<string, IUniform>, runs: number) =>
		new ShaderMaterial({
			uniforms: { ...uniforms, ...own, uRuns: { value: runs } },
			vertexShader: besideVertex,
			fragmentShader: besideFragment(light),
		});
	const faceOf = ({ places, index, deep, on }: WaterFace, place: Place) => {
		const face = surfaceOf(places, index, place);
		face.setAttribute("aDeep", new Float32BufferAttribute(deep, 1));
		if (on) face.setAttribute("aAt", new Float32BufferAttribute(on.flat(), 3));
		return face;
	};
	/** The streams by a path, those that run the one way and those that run the other. */
	const streams = new Map<number, ShaderMaterial>();
	return {
		/** A stream by a path, its face's places those of the land. */
		stream({ runs, face }: { runs: number; face: WaterFace }) {
			let water = streams.get(runs);
			if (!water)
				streams.set(
					runs,
					(water = flowing(
						{ uCourt: { value: new Vector4(1, 0, 0, 1) } },
						runs,
					)),
				);
			return new Mesh(faceOf(face, asItIs), water);
		},
		/** `own`: the numbers that the court's own shaders go by. */
		of(garden: Garden, place: Place, own: Record<string, IUniform>) {
			const { groups, bushes, seed, fence, water } = garden;
			const meshes: Mesh[] = [];
			const casters: Mesh[] = [];
			const clipped = nothing();
			if (fence === "hedge")
				for (const [k, [a, b]] of fenceLines().entries())
					hedge(clipped, a, b, { high: garden.hedge, thick: 0.8 }, seed + k);
			for (const [k, bush] of bushes.entries())
				rounded(clipped, bush, seed + k);
			if (clipped.index.length) {
				const skin = surfaceOf(
					clipped.places,
					clipped.index,
					place,
					skins(leaves.layers),
				);
				const mesh = skinned(skin, leafy[seed % 2]!);
				meshes.push(mesh);
				// (Its shadow needs none of the skins.)
				const once = new BufferGeometry();
				once.setAttribute("position", skin.getAttribute("position"));
				once.setIndex(skin.getIndex());
				casters.push(new Mesh(once, mesh.material));
			}
			for (const { heap, right, away } of groups) {
				if (!heap) continue;
				const { places, index } = heapOf(heap, right, away);
				const cone = skinned(surfaceOf(places, index, place), heapy);
				meshes.push(cone);
				casters.push(cone);
			}
			let flows: ShaderMaterial | undefined;
			if (water) {
				flows = flowing(own, water.runs);
				meshes.push(new Mesh(faceOf(waterFace(water), place), flows));
			}
			return {
				meshes,
				casters,
				clear() {
					flows?.dispose();
					for (const { geometry } of casters) geometry.dispose();
				},
			};
		},
		dispose() {
			for (const one of [heapy, ...leafy, ...streams.values()]) one.dispose();
		},
	};
}
