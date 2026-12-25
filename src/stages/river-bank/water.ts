import {
	BufferAttribute,
	BufferGeometry,
	Color,
	CustomBlending,
	Float32BufferAttribute,
	GreaterDepth,
	HalfFloatType,
	type IUniform,
	LinearFilter,
	Matrix4,
	Mesh,
	type Object3D,
	OneFactor,
	OneMinusSrcAlphaFactor,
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
import { flowAt, type Grid, landAt, shoreAt, WATER } from "./land";
import { clamp } from "../../parts/vector";
import type { Bulk } from "../../player/drawn";
import { lighting } from "../open-light";
import { WADING, waterFragment, waterVertex } from "./water-glsl";

/** A shin is told as thick as it is with what hangs about it: at the ankle, where the water is, it is so much of that. */
const ANKLE = 0.55;
/** Where the water's face goes round something: along which line on it, and how far off that. */
function rimOf({ from, to, round }: Bulk) {
	const [low, high] = from[1] < to[1] ? [from, to] : [to, from];
	const [a, b] = [low[1] - WATER, high[1] - WATER];
	if (a > round || b < -round) return [];
	const along = (y: number) => {
		const t = b - a < 1e-6 ? +(y > 0) : clamp((y - a) / (b - a), 0, 1);
		return [low[0] + (high[0] - low[0]) * t, low[2] + (high[2] - low[2]) * t];
	};
	const [start, end] = [along(-round), along(round)] as [number[], number[]];
	const off = Math.max(a, -b, 0);
	const up = b - a > Math.hypot(high[0] - low[0], high[2] - low[2]);
	const far = Math.sqrt(round ** 2 - off ** 2) * (up ? ANKLE : 1);
	return [{ line: [...start, ...end], far }];
}
/** What the water throws back is drawn with so many times fewer texels to a side. */
const COARSER = 2;

/** The river's face, where it is water: on the ground's own grid near by, so that its shore is where the ground comes up. */
function face({ xs, zs, high }: Grid) {
	const position: number[] = [];
	const water: number[] = [];
	const index: number[] = [];
	/** A net `wide` by `tall` places; `place` says where each is, and how high the ground there. */
	function net(
		wide: number,
		tall: number,
		far: number,
		place: (i: number, j: number) => readonly [x: number, z: number, y: number],
	) {
		const known = new Map<number, number>();
		const deep = new Float32Array(wide * tall);
		for (let j = 0; j < tall; j++)
			for (let i = 0; i < wide; i++)
				deep[j * wide + i] = WATER - place(i, j)[2];
		const corner = (k: number) => {
			let own = known.get(k);
			if (own !== undefined) return own;
			own = position.length / 3;
			known.set(k, own);
			const [x, z] = place(k % wide, Math.floor(k / wide));
			position.push(x, WATER, z);
			const e = 0.2;
			const dx = shoreAt(x + e, z).along - shoreAt(x - e, z).along;
			const dz = shoreAt(x, z + e).along - shoreAt(x, z - e).along;
			const speed = flowAt(shoreAt(x, z)) / (Math.hypot(dx, dz) || 1);
			water.push(deep[k]!, dx * speed, dz * speed, far);
			return own;
		};
		for (let j = 1; j < tall; j++)
			for (let i = 1; i < wide; i++) {
				const d = j * wide + i;
				const four = [d - wide - 1, d - wide, d - 1, d];
				if (four.every((k) => deep[k]! <= 0)) continue;
				const [a, b, c, e] = four.map(corner) as [
					number,
					number,
					number,
					number,
				];
				index.push(a, c, b, b, c, e);
			}
	}
	net(xs.length, zs.length, 0, (i, j) => [
		xs[i]!,
		zs[j]!,
		high[j * xs.length + i]!,
	]);
	const around = 360;
	net(around + 1, 34, 1, (i, j) => {
		// (The other way round: seen from above it has to face up.)
		const angle = (-i / around) * 2 * Math.PI;
		const off = 56 * 1.08 ** j;
		const [x, z] = [Math.cos(angle) * off, Math.sin(angle) * off];
		return [x, z, landAt(x, z)];
	});
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
	geometry.setAttribute("aWater", new Float32BufferAttribute(water, 4));
	geometry.setIndex(new BufferAttribute(new Uint32Array(index), 1));
	return geometry;
}

/**
 * The river in `scene`, and what it throws back: the bank, all that stands on it and whoever is on the stage, drawn
 * once more from under the water before each picture.
 */
export function createWater(
	scene: Scene,
	shared: Record<string, IUniform>,
	grid: Grid,
) {
	const target = new WebGLRenderTarget(4, 4, {
		type: HalfFloatType,
		minFilter: LinearFilter,
		magFilter: LinearFilter,
	});
	const { xs, zs } = grid;
	const uniforms = {
		...shared,
		uMirror: { value: target.texture },
		uMirrored: { value: new Matrix4() },
		uMirrorReach: { value: new Vector2(1, 1) },
		uNearBy: { value: new Vector4(xs[0], zs[0], xs.at(-1), zs.at(-1)) },
		uWading: { value: Array.from({ length: WADING }, () => new Vector4()) },
		uWadingRound: { value: Array.from({ length: WADING }, () => 0) },
	};
	const river = new Mesh(
		face(grid),
		new ShaderMaterial({
			uniforms,
			vertexShader: waterVertex,
			fragmentShader: waterFragment(lighting),
			// Over what lies under it: what it throws back is added, and that covers the rest by so much.
			transparent: true,
			depthWrite: false,
			blending: CustomBlending,
			blendSrc: OneFactor,
			blendDst: OneMinusSrcAlphaFactor,
		}),
	);
	river.frustumCulled = false;
	river.renderOrder = 20;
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
	scene.add(river, solid);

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
	return {
		/** Rings and an edge about whatever of all this goes through its face. */
		wade(all: readonly Bulk[]) {
			const rims = all.flatMap(rimOf);
			for (let k = 0; k < WADING; k++) {
				const rim = rims[k];
				uniforms.uWadingRound.value[k] = rim?.far ?? 0;
				if (rim) uniforms.uWading.value[k]!.fromArray(rim.line);
			}
		},
		/** Draws what the water throws back to `camera`, but for what is `hidden` then. */
		reflect(
			renderer: WebGLRenderer,
			camera: PerspectiveCamera,
			hidden: readonly Object3D[],
		) {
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
			at.setFromMatrixPosition(camera.matrixWorld);
			at.y = 2 * WATER - at.y;
			mirror.matrix.makeBasis(x, y, z).setPosition(at);
			mirror.projectionMatrix.copy(camera.projectionMatrix);
			mirror.updateMatrixWorld(true);
			// Nothing under the water is thrown back: the near plane lies along its face.
			const { elements } = mirror.projectionMatrix;
			plane.normal.set(0, 1, 0);
			plane.constant = -(WATER + 0.004);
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
			const shown = [river, ...hidden].filter((one) => one.visible);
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
			for (const one of [river, solid]) {
				one.removeFromParent();
				one.geometry.dispose();
				one.material.dispose();
			}
			target.dispose();
		},
	};
}
