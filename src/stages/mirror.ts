/** What a level face throws back, as water does or a wet ground: the scene drawn once more from under it. */
import {
	BackSide,
	BufferGeometry,
	Color,
	CustomBlending,
	Float32BufferAttribute,
	GreaterDepth,
	HalfFloatType,
	LinearFilter,
	LinearMipmapLinearFilter,
	type Material,
	Matrix4,
	Mesh,
	type Object3D,
	OneFactor,
	PerspectiveCamera,
	Plane,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4,
	WebGLRenderTarget,
	type WebGLRenderer,
	ZeroFactor,
} from "three";

/** The dark line round those who act: a second drawing of all of them. */
const isLine = (one: Object3D) =>
	one instanceof Mesh && (one.material as Material).side === BackSide;

/** `soft`: also ever more blurred, for a face that is rough; `lines`: with the lines round those who act. */
export function createMirror(
	scene: Scene,
	{ soft = false, lines = false }: { soft?: boolean; lines?: boolean } = {},
) {
	const target = new WebGLRenderTarget(4, 4, {
		type: HalfFloatType,
		minFilter: soft ? LinearMipmapLinearFilter : LinearFilter,
		magFilter: LinearFilter,
		generateMipmaps: soft,
	});
	// Leaves leave behind how much of a pixel they cover, for the picture itself: in what the water shows they would
	// let the sky through. So wherever something stands there, all of it is made to.
	const solid = new Mesh(
		new BufferGeometry().setAttribute(
			"position",
			new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
		),
		new ShaderMaterial({
			vertexShader:
				"void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }",
			fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
			depthFunc: GreaterDepth,
			depthWrite: false,
			transparent: true,
			blending: CustomBlending,
			blendSrc: ZeroFactor,
			blendDst: OneFactor,
			blendSrcAlpha: OneFactor,
			blendDstAlpha: ZeroFactor,
		}),
	);
	solid.frustumCulled = false;
	solid.renderOrder = 1e6;
	solid.visible = false;
	scene.add(solid);

	const mirror = new PerspectiveCamera();
	mirror.matrixAutoUpdate = false;
	const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];
	const at = new Vector3();
	const plane = new Plane();
	const [clip, corner] = [new Vector4(), new Vector4()];
	const cleared = new Color();
	const size = new Vector2();
	const half = new Matrix4().set(
		...([0.5, 0, 0, 0.5] as const),
		...([0, 0.5, 0, 0.5] as const),
		...([0, 0, 0.5, 0.5] as const),
		...([0, 0, 0, 1] as const),
	);
	/** From a place of the scene to where it is in the picture, and how large a metre is there a metre off. */
	const [seen, reach] = [new Matrix4(), new Vector2(1, 1)];
	return {
		texture: target.texture,
		seen,
		reach,
		/** Draws what a face at this `level` throws back to `camera`, but for what is `hidden` then; with so many times fewer texels to a side, as it is `coarser`. */
		draw(
			renderer: WebGLRenderer,
			camera: PerspectiveCamera,
			{ level, coarser }: { level: number; coarser: number },
			hidden: readonly Object3D[],
		) {
			renderer.getDrawingBufferSize(size);
			const [wide, high] = [size.x, size.y].map((n) =>
				Math.max(4, Math.round(n / coarser)),
			) as [number, number];
			if (target.width !== wide || target.height !== high)
				target.setSize(wide, high);
			// The eye under the water, as far below it as it is above, turned over: so its picture is no mirror's.
			camera.matrixWorld.extractBasis(x, y, z);
			for (const way of [x, y, z]) way.y = -way.y;
			y.negate();
			at.setFromMatrixPosition(camera.matrixWorld);
			at.y = 2 * level - at.y;
			mirror.matrix.makeBasis(x, y, z).setPosition(at);
			mirror.projectionMatrix.copy(camera.projectionMatrix);
			mirror.updateMatrixWorld(true);
			// Nothing under the water is thrown back: the near plane lies along its face.
			const { elements } = mirror.projectionMatrix;
			plane.normal.set(0, 1, 0);
			plane.constant = -(level + 0.004);
			plane.applyMatrix4(mirror.matrixWorldInverse);
			clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
			corner.set(
				(Math.sign(clip.x) + elements[8]!) / elements[0]!,
				(Math.sign(clip.y) + elements[9]!) / elements[5]!,
				-1,
				(1 + elements[10]!) / elements[14]!,
			);
			clip.multiplyScalar(2 / clip.dot(corner));
			elements[2] = clip.x;
			elements[6] = clip.y;
			elements[10] = clip.z + 1;
			elements[14] = clip.w;
			mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
			seen
				.copy(half)
				.multiply(camera.projectionMatrix)
				.multiply(mirror.matrixWorldInverse);
			reach.set(
				camera.projectionMatrix.elements[0]!,
				camera.projectionMatrix.elements[5]!,
			);
			const shown = hidden.filter((one) => one.visible);
			if (!lines)
				scene.traverseVisible((one) => {
					if (isLine(one)) shown.push(one);
				});
			for (const one of shown) one.visible = false;
			solid.visible = true;
			const before = renderer.getRenderTarget();
			const alpha = renderer.getClearAlpha();
			renderer.getClearColor(cleared);
			renderer.setClearColor(0x000000, 0);
			renderer.setRenderTarget(target);
			renderer.clear();
			renderer.render(scene, mirror);
			renderer.setRenderTarget(before);
			renderer.setClearColor(cleared, alpha);
			for (const one of shown) one.visible = true;
			solid.visible = false;
		},
		dispose() {
			solid.removeFromParent();
			solid.geometry.dispose();
			solid.material.dispose();
			target.dispose();
		},
	};
}
