/** The ground that horses are looked at on, under a sun, and what draws them there. */
import {
	AmbientLight,
	Color,
	DirectionalLight,
	Fog,
	Mesh,
	MeshLambertMaterial,
	PCFSoftShadowMap,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	WebGLRenderer,
	type WebGLRendererParameters,
} from "three";

export function stand(asked: WebGLRendererParameters) {
	const renderer = new WebGLRenderer({ antialias: true, ...asked });
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFSoftShadowMap;
	const scene = new Scene();
	scene.background = new Color("#b9b6ae");
	scene.fog = new Fog("#b9b6ae", 14, 30);
	const ground = new Mesh(
		new PlaneGeometry(80, 80),
		new MeshLambertMaterial({ color: "#a39f95" }),
	);
	ground.rotation.x = -Math.PI / 2;
	ground.receiveShadow = true;
	const sun = new DirectionalLight("#fff6e8", 2.6);
	sun.position.set(3.2, 6, 4.2);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.normalBias = 0.02;
	Object.assign(sun.shadow.camera, {
		left: -2.6,
		right: 2.6,
		top: 2.6,
		bottom: -2.6,
	});
	scene.add(ground, sun, sun.target, new AmbientLight("#cfd6e0", 1.1));
	return { renderer, scene, camera: new PerspectiveCamera(26, 1, 0.05, 60) };
}
