import {
	type BufferGeometry,
	CustomBlending,
	type IUniform,
	Mesh,
	type Object3D,
	OneFactor,
	OneMinusSrcAlphaFactor,
	type PerspectiveCamera,
	type Scene,
	ShaderMaterial,
	Vector4,
	type WebGLRenderer,
} from "three";
import { clamp } from "../parts/vector";
import type { Bulk } from "../player/drawn";
import { createMirror } from "./mirror";
import { lighting } from "./open-light";
import { WADING, waterFragment, waterVertex } from "./open-water-glsl";

/** A shin is told as thick as it is with what hangs about it: at the ankle, where the water is, it is so much of that. */
const ANKLE = 0.55;
/** Where the water's face goes round something: along which line on it, and how far off that. */
function rimOf({ from, to, round }: Bulk, level: number) {
	const [low, high] = from[1] < to[1] ? [from, to] : [to, from];
	const [a, b] = [low[1] - level, high[1] - level];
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
/** What the water throws back is drawn with so many times fewer texels to a side; and when rain falls on it. */
const [COARSER, ROUGH] = [2, 3] as const;

/** The face of a river or a pond near by. */
export type Face = {
	/** Where it is, each corner with `aWater`: how deep it is there, how fast it goes along x and along z, and 1 if it is of the net for far off. */
	geometry: BufferGeometry;
	/** How high it stands. */
	level: number;
	/** The ground near by, along x and z: there the net for far off is not drawn. */
	near: readonly [x0: number, z0: number, x1: number, z1: number];
};

/**
 * The water in `scene`, and what it throws back: the bank, all that stands on it and whoever is on the stage, drawn
 * once more from under the water before each picture; `lines`: with the lines round them.
 */
export function createMirrorWater(
	scene: Scene,
	shared: Record<string, IUniform>,
	{ geometry, level, near }: Face,
	lines = false,
) {
	const mirror = createMirror(scene, { lines });
	const uniforms = {
		...shared,
		uMirror: { value: mirror.texture },
		uMirrored: { value: mirror.seen },
		uMirrorReach: { value: mirror.reach },
		uNearBy: { value: new Vector4(...near) },
		uWading: { value: Array.from({ length: WADING }, () => new Vector4()) },
		uWadingRound: { value: Array.from({ length: WADING }, () => 0) },
	};
	const river = new Mesh(
		geometry,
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
	scene.add(river);
	return {
		face: river,
		/** Rings and an edge about whatever of all this goes through its face. */
		wade(all: readonly Bulk[]) {
			const rims = all.flatMap((one) => rimOf(one, level));
			for (let k = 0; k < WADING; k++) {
				const rim = rims[k];
				uniforms.uWadingRound.value[k] = rim?.far ?? 0;
				if (rim) uniforms.uWading.value[k]!.fromArray(rim.line);
			}
		},
		/** Draws what the water throws back to `camera`, but for what is `hidden` then; `rough`: rain falls on it. */
		reflect(
			renderer: WebGLRenderer,
			camera: PerspectiveCamera,
			hidden: readonly Object3D[],
			rough = false,
		) {
			mirror.draw(
				renderer,
				camera,
				{ level, coarser: rough ? ROUGH : COARSER },
				[river, ...hidden],
			);
		},
		dispose() {
			river.removeFromParent();
			river.geometry.dispose();
			river.material.dispose();
			mirror.dispose();
		},
	};
}
