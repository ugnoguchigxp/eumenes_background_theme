import {
	EqualDepth,
	ShaderMaterial,
	type Camera,
	type Scene,
	type WebGLRenderer,
	type Mesh,
	type Material,
} from "three";
import { metalLight } from "./metal";

const overlays = new WeakMap<Material, () => ShaderMaterial>();

/** Mark glass and water to be drawn over the metal scene. A lamp can keep its own shader. */
export function overMetal(source: ShaderMaterial, polish = true) {
	let metal: ShaderMaterial | undefined;
	overlays.set(source, () => {
		if (!polish) return source;
		if (!metal) {
			metal = new ShaderMaterial({
				defines: { ...source.defines, POLISHED: 1 },
				vertexShader: source.vertexShader,
				fragmentShader: metalLight + source.fragmentShader,
				uniforms: source.uniforms,
				transparent: source.transparent,
				side: source.side,
				blending: source.blending,
				blendSrc: source.blendSrc,
				blendDst: source.blendDst,
				depthWrite: source.depthWrite,
				depthFunc: source.transparent ? source.depthFunc : EqualDepth,
				polygonOffset: source.polygonOffset,
				polygonOffsetFactor: source.polygonOffsetFactor,
				polygonOffsetUnits: source.polygonOffsetUnits,
			});
			source.addEventListener("dispose", () => metal?.dispose());
		}
		return metal;
	});
	return source;
}

/** Draw the opaque scene, then return just the second draw. Keep parents, transforms, sort
 * order and depth tests intact, including for a pond and whatever is swimming under it. */
export function metalLayers(
	renderer: WebGLRenderer,
	scene: Scene,
	camera: Camera,
) {
	const top = new Map<Mesh, Material>();
	const rest = new Map<Mesh, number>();
	scene.traverseVisible((object) => {
		const mesh = object as Mesh;
		if (!mesh.material || !camera.layers.test(mesh.layers)) return;
		const original = mesh.material;
		if (!Array.isArray(original) && overlays.has(original))
			top.set(mesh, original);
		else rest.set(mesh, mesh.layers.mask);
	});
	const draw = () => renderer.render(scene, camera);
	if (!top.size) {
		draw();
		return;
	}
	const hidden = new Map<Mesh, number>();
	for (const [mesh, mat] of top) {
		// Opaque water keeps its original depth, replaced only where it was visible.
		if (!mat.transparent) continue;
		hidden.set(mesh, mesh.layers.mask);
		mesh.layers.disableAll();
	}
	try {
		draw();
	} finally {
		for (const [mesh, mask] of hidden) mesh.layers.mask = mask;
	}
	return () => {
		const background = scene.background;
		try {
			scene.background = null;
			for (const mesh of rest.keys()) mesh.layers.disableAll();
			for (const [mesh, mat] of top) mesh.material = overlays.get(mat)!();
			draw();
		} finally {
			scene.background = background;
			for (const [mesh, mask] of rest) mesh.layers.mask = mask;
			for (const [mesh, mat] of top) mesh.material = mat;
		}
	};
}
