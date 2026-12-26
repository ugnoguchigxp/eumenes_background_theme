import {
	BufferGeometry,
	Color,
	CustomBlending,
	DoubleSide,
	DynamicDrawUsage,
	Float32BufferAttribute,
	Frustum,
	GreaterDepth,
	Group,
	HalfFloatType,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	type IUniform,
	LinearFilter,
	Matrix4,
	Mesh,
	type Object3D,
	OneFactor,
	OneMinusSrcAlphaFactor,
	PerspectiveCamera,
	Plane,
	ShaderMaterial,
	Sphere,
	Vector2,
	Vector3,
	Vector4,
	type WebGLRenderer,
	WebGLRenderTarget,
	ZeroFactor,
} from "three";
import { overMetal } from "../vision/metal-three";
import type { Atmosphere } from "../climate/atmosphere";
import type { V } from "../vector";
import { onlyPrepares } from "../compile-ahead";
import { CARP, carpOf } from "./carp";
import type { Pond } from "./standing";
import {
	carpFragment,
	carpVertex,
	waterFragment,
	waterVertex,
} from "./pond-glsl";
import { shoreHigh, WATER } from "./pond-shape";

/** Where water may lie, and metres between the corners it is given at. */
export const [L0, L1, V0, V1] = [6, 42, -20, 26];
const STEP = 0.4;
/** The water's face by the pond's own places, with how deep it is at each corner: less than 0 on land. */
function face() {
	const [across, down] = [(L1 - L0) / STEP, (V1 - V0) / STEP].map(
		Math.round,
	) as [number, number];
	const position: number[] = [];
	const deep: number[] = [];
	const index: number[] = [];
	for (let j = 0; j <= down; j++)
		for (let i = 0; i <= across; i++) {
			const [l, v] = [L0 + i * STEP, V0 + j * STEP];
			position.push(l, 0, v);
			deep.push(WATER - shoreHigh(l, v, 0));
			if (!i || !j) continue;
			const d = j * (across + 1) + i;
			const four = [d - across - 2, d - across - 1, d - 1, d] as const;
			if (four.every((k) => deep[k]! < -0.02)) continue;
			index.push(four[0], four[2], four[1], four[1], four[2], four[3]);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
	geometry.setAttribute("aDeep", new Float32BufferAttribute(deep, 1));
	geometry.setIndex(index);
	return geometry;
}

/** Of how many ponds the fish are drawn at once. */
const PONDS = 3;
/** Further off a fish is not seen. */
const SEEN = 34;

/** What the water shows is drawn with so many times fewer texels to a side. */
const COARSER = 2;
/** From further off than this the water shows but the sky and a wood's dark: nothing is drawn for it. */
const REACH = 75;

type Laid = {
	pond: Pond;
	water: Mesh;
	middle: Vector3;
	fish: ReturnType<typeof carpOf>;
};

/**
 * The water of ponds (./pond-shape.ts) and their carp, for a garden's scene: `group` goes into it. The water throws back
 * all of `scene` that is not `hidden` then. `carp`: its model; it stays the caller's. `uniforms`, `light` and `base` as
 * in ./three.ts.
 */
export function createPonds(options: {
	uniforms: Record<string, IUniform>;
	light: string;
	base: Vector2;
	carp: BufferGeometry;
	scene: Object3D;
}) {
	const { light, base, carp, scene } = options;
	const target = new WebGLRenderTarget(4, 4, {
		type: HalfFloatType,
		minFilter: LinearFilter,
		magFilter: LinearFilter,
	});
	const uniforms = {
		...options.uniforms,
		uWind: { value: 0 },
		uRain: { value: 0 },
		uMirror: { value: target.texture },
		uMirrored: { value: new Matrix4() },
		uMirrorReach: { value: new Vector2(1, 1) },
	};
	/** Over what lies under it: what it throws back is added, and that covers the rest by so much. */
	const over = {
		transparent: true,
		blending: CustomBlending,
		blendSrc: OneFactor,
		blendDst: OneMinusSrcAlphaFactor,
	} as const;
	const water = new ShaderMaterial({
		uniforms,
		vertexShader: waterVertex,
		fragmentShader: waterFragment(light),
		// (A pond on the way's left is this one turned over.)
		side: DoubleSide,
		...over,
	});
	const fishy = new ShaderMaterial({
		uniforms,
		vertexShader: carpVertex,
		fragmentShader: carpFragment(light),
		side: DoubleSide,
		...over,
	});
	overMetal(water);
	overMetal(fishy);
	const shape = face();
	const school = new InstancedBufferGeometry();
	for (const name of ["position", "normal"])
		school.setAttribute(name, carp.getAttribute(name));
	school.setIndex(carp.getIndex());
	const [places, swims] = [0, 1].map(() => {
		const one = new InstancedBufferAttribute(
			new Float32Array(CARP * PONDS * 4),
			4,
		);
		one.setUsage(DynamicDrawUsage);
		return one;
	}) as [InstancedBufferAttribute, InstancedBufferAttribute];
	school.setAttribute("aFish", places);
	school.setAttribute("aSwims", swims);
	school.instanceCount = 0;
	const fish = new Mesh(school, fishy);
	fish.frustumCulled = false;
	fish.renderOrder = 12;
	fish.visible = false;
	const group = new Group();
	group.add(fish);
	// (Kept in the scene from the first, unseen: the card has made what it is drawn with before one comes to a pond.)
	const spare = new Mesh(shape, water);
	spare.visible = false;
	spare.frustumCulled = false;
	group.add(spare);

	// Leaves leave behind how much of a pixel they cover, for the picture itself: in what the water shows they would let the
	// sky through. So wherever something stands there, all of it is made to: only what is still as far as can be stays open.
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

	const ponds = new Set<Laid>();
	const lie = ({ pond, water: one, middle }: Laid) => {
		const zero = pond.place(0, 0, WATER);
		const [l, v] = [pond.place(1, 0, WATER), pond.place(0, 1, WATER)];
		const [ox, oz] = [pond.origin[0] - base.x, pond.origin[1] - base.y];
		one.matrixAutoUpdate = false;
		one.matrix.set(
			...([l[0] - zero[0], 0, v[0] - zero[0], zero[0] + ox] as const),
			...([0, 1, 0, WATER] as const),
			...([l[2] - zero[2], 0, v[2] - zero[2], zero[2] + oz] as const),
			...([0, 0, 0, 1] as const),
		);
		one.matrixWorldNeedsUpdate = true;
		middle.set(26, 0, 2).applyMatrix4(one.matrix);
	};

	/** Where each fish is at `clock`, for those near `eye`. */
	function swim(clock: number, eye: Vector3) {
		let many = 0;
		for (const { pond, middle, fish: all } of ponds) {
			if (middle.distanceTo(eye) > SEEN + 20 || many >= CARP * PONDS) continue;
			for (const { at, size, deep, kind, beat, own } of all) {
				const [a, b] = [at(clock), at(clock + 0.25)].map(([l, v]) =>
					pond.place(l, v, 0),
				) as [V, V];
				places.setXYZW(
					many,
					a[0] + pond.origin[0] - base.x,
					a[2] + pond.origin[1] - base.y,
					deep + 0.02 * Math.sin(clock * 0.31 + own * 40),
					Math.atan2(b[2] - a[2], b[0] - a[0]),
				);
				swims.setXYZW(many, size, clock * beat + own * 40, kind, own);
				many++;
			}
		}
		school.instanceCount = many;
		fish.visible = many > 0;
		places.needsUpdate = swims.needsUpdate = true;
	}

	const mirror = new PerspectiveCamera();
	mirror.matrixAutoUpdate = false;
	const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];
	const at = new Vector3();
	const plane = new Plane();
	const clip = new Vector4();
	const corner = new Vector4();
	const frustum = new Frustum();
	const seen = new Matrix4();
	const about = new Sphere(new Vector3(), 28);
	const cleared = new Color();
	const size = new Vector2();
	const half = new Matrix4().set(
		...([0.5, 0, 0, 0.5] as const),
		...([0, 0.5, 0, 0.5] as const),
		...([0, 0, 0.5, 0.5] as const),
		...([0, 0, 0, 1] as const),
	);
	/** Draws what the water throws back to `camera`, if one sees any of it. */
	function reflect(
		renderer: WebGLRenderer,
		camera: PerspectiveCamera,
		hidden: readonly Object3D[],
	) {
		at.setFromMatrixPosition(camera.matrixWorld);
		frustum.setFromProjectionMatrix(
			seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
		);
		let any = onlyPrepares(renderer);
		for (const { water: one, middle } of ponds) {
			about.center.copy(middle);
			const own =
				middle.distanceTo(at) < REACH && frustum.intersectsSphere(about);
			one.visible = middle.distanceTo(at) < 2 * REACH;
			any ||= own;
		}
		if (!any) return;
		renderer.getDrawingBufferSize(size);
		const [wide, high] = [size.x, size.y].map((n) =>
			Math.max(4, Math.round(n / COARSER)),
		) as [number, number];
		if (target.width !== wide || target.height !== high)
			target.setSize(wide, high);

		// The eye under the water, as far below it as it is above, turned over: so its picture is no mirror's.
		camera.matrixWorld.extractBasis(x, y, z);
		for (const way of [x, y, z]) way.y = -way.y;
		y.negate();
		at.y = 2 * WATER - at.y;
		mirror.matrix.makeBasis(x, y, z).setPosition(at);
		mirror.projectionMatrix.copy(camera.projectionMatrix);
		mirror.updateMatrixWorld(true);
		// Nothing under the water is thrown back: the near plane lies along its face.
		const { elements } = mirror.projectionMatrix;
		plane.normal.set(0, 1, 0);
		plane.constant = -(WATER + 0.01);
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
		uniforms.uMirrored.value
			.copy(half)
			.multiply(camera.projectionMatrix)
			.multiply(mirror.matrixWorldInverse);
		uniforms.uMirrorReach.value.set(
			camera.projectionMatrix.elements[0]!,
			camera.projectionMatrix.elements[5]!,
		);

		const shown = [group, ...hidden].filter((one) => one.visible);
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
	}

	return {
		group,
		/** Lets water in where `pond` lies; answers how to let it out again. */
		fill(pond: Pond) {
			const one: Laid = {
				pond,
				water: new Mesh(shape, water),
				middle: new Vector3(),
				fish: carpOf(pond.seed),
			};
			one.water.frustumCulled = false;
			one.water.renderOrder = 10;
			lie(one);
			ponds.add(one);
			group.add(one.water);
			return () => {
				ponds.delete(one);
				group.remove(one.water);
			};
		},
		/** The scene's origin has moved. */
		rebase() {
			for (const one of ponds) lie(one);
		},
		/** Before each picture from `camera`: its fish go on, and what it throws back is drawn. */
		light(
			renderer: WebGLRenderer,
			day: Atmosphere,
			clock: number,
			camera: PerspectiveCamera,
			hidden: readonly Object3D[],
		) {
			uniforms.uWind.value = Math.min(1, day.wind / 12);
			uniforms.uRain.value = day.rain;
			swim(clock, camera.position);
			reflect(renderer, camera, hidden);
		},
		/** For tests: how many fish are drawn. */
		get fish() {
			return school.instanceCount;
		},
		dispose() {
			ponds.clear();
			group.clear();
			scene.remove(solid);
			for (const one of [
				water,
				fishy,
				shape,
				school,
				target,
				solid.geometry,
				solid.material,
			])
				one.dispose();
		},
	};
}
