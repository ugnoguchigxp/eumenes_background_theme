/** Reads a file of the household as a browser does, and measures it: millimetres, glTF's axes. */
import {
	Box3,
	DoubleSide,
	InstancedMesh,
	Matrix4,
	Mesh,
	type MeshStandardMaterial,
	Raycaster,
	Vector3,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MOST, specs, type Name, type Spec } from "./specs";

async function opened(bytes: Uint8Array) {
	const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
	const { scene } = await loader.parseAsync(bytes.slice().buffer, "");
	scene.updateMatrixWorld(true);
	return scene;
}
async function measured(bytes: Uint8Array) {
	const scene = await opened(bytes);
	const box = new Box3();
	const corner = new Vector3();
	const one = new Matrix4();
	const faults: string[] = [];
	let triangles = 0;
	let drawn = 0;
	const names: string[] = [];
	// (The two of a pair are one shape.)
	const seen = new Set<unknown>();
	scene.traverse((object) => {
		if (object.name) names.push(object.name);
		if (!(object instanceof Mesh)) return;
		const index = object.geometry.getIndex()!;
		const position = object.geometry.getAttribute("position");
		const normal = object.geometry.getAttribute("normal");
		const places =
			object instanceof InstancedMesh
				? Array.from({ length: object.count }, (_, i) => {
						object.getMatrixAt(i, one);
						return one.clone().premultiply(object.matrixWorld);
					})
				: [object.matrixWorld];
		if (!seen.has(index)) triangles += index.count / 3;
		seen.add(index);
		drawn += (index.count / 3) * places.length;
		for (const i of new Set<number>(Array.from(index.array))) {
			if (
				Math.abs(corner.fromBufferAttribute(normal, i).length() - 1) > 0.03 ||
				!Number.isFinite(corner.x)
			)
				faults.push(`${object.name}: a normal of ${corner.length()}`);
			for (const place of places)
				box.expandByPoint(
					corner.fromBufferAttribute(position, i).applyMatrix4(place),
				);
		}
	});
	const across = (one: Box3) => one.getSize(corner).length();
	const seems = across(new Box3().setFromObject(scene)) / across(box);
	if (seems > 1.5)
		faults.push(`a viewer takes it for ${seems.toFixed(1)} times as large`);
	return {
		faults,
		triangles,
		drawn,
		names,
		size: box.getSize(new Vector3()).multiplyScalar(1000).toArray(),
		low: box.min.clone().multiplyScalar(1000).toArray(),
		high: box.max.clone().multiplyScalar(1000).toArray(),
	};
}

/** The same, and what is wrong with it as the file of `name`. */
export async function checked(name: Name, bytes: Uint8Array) {
	const spec: Spec = specs[name];
	const found = await measured(bytes);
	const faults = [...found.faults];
	const most = spec.most ?? MOST;
	if (bytes.length > most) faults.push(`${bytes.length} bytes, over ${most}`);
	for (const [k, wanted] of spec.size.entries())
		if (Math.abs(found.size[k]! - wanted) > Math.max(0.5, wanted * 0.005))
			faults.push(
				`${found.size[k]!.toFixed(1)} mm ${["wide", "high", "deep"][k]} for ${wanted}`,
			);
	if (!spec.hung && Math.abs(found.low[1]!) > 0.15)
		faults.push(`its foot at ${found.low[1]!.toFixed(2)} mm`);
	return { ...found, faults };
}

/**
 * What is wrong with the faces of `name`: looks at it from all round, and none of it may be met from behind but what is
 * seen from both sides. (A few in a hundred are the slits between leaves or canes.)
 */
export async function turned(name: Name, bytes: Uint8Array) {
	if ((specs[name] as Spec).backless) return [];
	const scene = await opened(bytes);
	const all = new Set<MeshStandardMaterial>();
	scene.traverse((object) => {
		if (object instanceof Mesh) all.add(object.material);
	});
	const thin = new Set<unknown>(
		[...all].filter((one) => one.side === DoubleSide),
	);
	for (const material of all) material.side = DoubleSide;
	const box = new Box3().setFromObject(scene);
	const size = box.getSize(new Vector3());
	const far = 2 * size.length();
	let seed = 7;
	const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const ray = new Raycaster();
	const one = new Matrix4();
	let [met, behind] = [0, 0];
	for (let i = 0; i < 300; i++) {
		const to = new Vector3(chance(), chance(), chance())
			.multiply(size)
			.add(box.min);
		const from = new Vector3().setFromSphericalCoords(
			far,
			Math.acos(2 * chance() - 1),
			2 * Math.PI * chance(),
		);
		ray.set(from.add(to), to.sub(from).normalize());
		const hit = ray.intersectObject(scene, true)[0];
		if (!hit) continue;
		met++;
		const mesh = hit.object as Mesh;
		if (thin.has(mesh.material)) continue;
		one.identity();
		if (mesh instanceof InstancedMesh) mesh.getMatrixAt(hit.instanceId!, one);
		const looks = hit
			.face!.normal.clone()
			.transformDirection(one.premultiply(mesh.matrixWorld));
		if (looks.dot(ray.ray.direction) > 0.02) behind++;
	}
	const share = (100 * behind) / met;
	return share > 5 ? [`${share.toFixed(0)} % of it is seen from behind`] : [];
}
