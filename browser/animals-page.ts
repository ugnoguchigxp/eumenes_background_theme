/** Minimal browser harness for `browser/animals.spec.ts` to verify plain GLTFLoader readback. */
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

async function loadGlbCheck(url: string): Promise<{
	meshCount: number;
	boneCount: number;
	clipNames: string[];
	walkSpeed: number;
}> {
	await MeshoptDecoder.ready;
	const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
	const gltf = await loader.loadAsync(url);
	let meshCount = 0;
	const boneNames = new Set<string>();
	gltf.scene.traverse((o) => {
		if (o instanceof THREE.Mesh) meshCount++;
		if (o instanceof THREE.Bone) boneNames.add(o.name);
	});
	const walk = gltf.animations.find((c) => c.name === "walk");
	return {
		meshCount,
		boneCount: boneNames.size,
		clipNames: gltf.animations.map((c) => c.name),
		walkSpeed: Number((walk?.userData as { speed?: number })?.speed ?? 0),
	};
}

Object.assign(window, { loadGlbCheck });
