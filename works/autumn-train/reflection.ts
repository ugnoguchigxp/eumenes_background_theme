import {
	Mesh,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderTarget,
	type WebGLRenderer,
} from "three";
import { paneX } from "./carriage";

/** Render the interior once through the mirror camera, then sample only inside the window. */
export function reflection(width: number, height: number, strength: number) {
	const mirror = new PerspectiveCamera();
	const image = new WebGLRenderTarget(
		Math.ceil(width / 2),
		Math.ceil(height / 2),
	);
	const pane = new Mesh(
		new PlaneGeometry(7, 0.857),
		new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: {
				inside: { value: image.texture },
				strength: { value: strength },
			},
			vertexShader: `varying vec4 screen;
    void main(){screen=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=screen;}`,
			fragmentShader: `uniform sampler2D inside;
    uniform float strength;
    varying vec4 screen;
    void main(){
     vec2 uv=screen.xy/screen.w*vec2(-.5,.5)+.5;
     gl_FragColor=vec4(texture2D(inside,uv).rgb,strength);
     #include <colorspace_fragment>
    }`,
		}),
	);
	pane.position.set(paneX, 1.188, 0);
	pane.rotation.y = -Math.PI / 2;
	pane.visible = strength > 0;
	return {
		pane,
		draw(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
			if (!pane.visible) return;
			mirror.copy(camera);
			mirror.position.x = 2 * paneX - camera.position.x;
			const direction = camera.getWorldDirection(new Vector3());
			direction.x *= -1;
			mirror.lookAt(direction.add(mirror.position));
			const before = renderer.getRenderTarget();
			try {
				renderer.setRenderTarget(image);
				renderer.render(scene, mirror);
			} finally {
				renderer.setRenderTarget(before);
			}
		},
		dispose() {
			pane.material.dispose();
			pane.geometry.dispose();
			image.dispose();
		},
	};
}
