/** What a room's walls and things throw on one another, worked out on the graphics card, a few layers to a picture. */
import {
	BufferGeometry,
	Float32BufferAttribute,
	HalfFloatType,
	LinearFilter,
	Mesh,
	NoBlending,
	OrthographicCamera,
	RGBAFormat,
	Scene,
	ShaderMaterial,
	WebGL3DRenderTarget,
	type WebGLRenderer,
} from "three";
import { onlyPrepares } from "../../../parts/compile-ahead";
import { GLOW } from "./rays-glsl";
import { firstFragment, glowFragment, smoothFragment } from "./room-glsl";

type Uniforms = Record<string, { value: unknown }>;
const LAYERS = GLOW[2] * 6;
/** So often the light has to go round: after that it hardly changes. */
const ROUNDS = 3;

const cells = () => {
	const target = new WebGL3DRenderTarget(GLOW[0], GLOW[1], LAYERS, {
		type: HalfFloatType,
		format: RGBAFormat,
		minFilter: LinearFilter,
		magFilter: LinearFilter,
		depthBuffer: false,
	});
	return target;
};

/** Draws one layer after another into cells. */
export function createGlowMaker(renderer: WebGLRenderer) {
	const quad = new BufferGeometry();
	quad.setAttribute(
		"position",
		new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
	);
	const scene = new Scene();
	const mesh = new Mesh<BufferGeometry, ShaderMaterial>(quad);
	mesh.frustumCulled = false;
	scene.add(mesh);
	const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
	const passOf = (fragmentShader: string, uniforms: Uniforms) =>
		new ShaderMaterial({
			vertexShader: "void main() { gl_Position = vec4(position, 1.0); }",
			fragmentShader,
			uniforms: {
				...uniforms,
				uLayer: { value: 0 },
				uDeep: { value: GLOW[2] },
			},
			depthTest: false,
			depthWrite: false,
			blending: NoBlending,
		});

	/** The first room's: with the last pass its program is gone too, and would be made anew for the next house. */
	let kept: readonly ShaderMaterial[] | undefined;

	return {
		/** The glow of a room whose shaders have `uniforms`; its cells are put in there. */
		of(uniforms: Uniforms) {
			const first = cells();
			const glow = cells();
			// (Many a picture goes by until it is full: no other room may write there meanwhile.)
			const rough = cells();
			// (The cells that are written may not be read meanwhile: each pass has its own.)
			const own = {
				...uniforms,
				uFirst: { value: first.texture as unknown },
				uGlow: { value: glow.texture as unknown },
			};
			uniforms.uFirst = { value: first.texture };
			uniforms.uGlow = { value: glow.texture };
			const nothing = {
				...own,
				uFirst: { value: null },
				uGlow: { value: null },
			};
			const passes = [
				passOf(firstFragment, nothing),
				passOf(glowFragment, own),
				passOf(smoothFragment, {
					...nothing,
					uRough: { value: rough.texture },
				}),
			] as const;
			kept ??= passes;
			const targets = [first, rough, glow] as const;
			/** The layer that is next: at first those of what falls in straight, then those of a round, and of it again when it is smoothed. */
			let at = 0;
			/** What falls in straight is to be worked out (again), and so many rounds. */
			let straight = true;
			let left = ROUNDS;
			const draw = (which: number) => {
				const kind = Math.floor(which / LAYERS);
				const pass = passes[kind]!;
				pass.uniforms.uLayer!.value = which % LAYERS;
				mesh.material = pass;
				renderer.setRenderTarget(targets[kind]!, which % LAYERS);
				renderer.render(scene, camera);
			};
			const layer = () => {
				if (!at && !straight) at = LAYERS;
				if (!at) straight = false;
				draw(at);
				if (++at < 3 * LAYERS) return;
				at = 0;
				left--;
			};
			return {
				/** Whether it is all worked out, for the light that there is. */
				get done() {
					return !left;
				},
				/** Other light falls in from now on; the sun's from another side, if it has `turned`. */
				changes(turned: boolean) {
					straight ||= turned;
					// (The round that has begun is half of the light before.)
					left = at ? ROUNDS + 1 : ROUNDS;
				},
				/** Goes on by so many layers, or until it is done. */
				go(layers = Infinity) {
					const before = renderer.getRenderTarget();
					const { autoClear } = renderer;
					renderer.autoClear = false;
					if (onlyPrepares(renderer))
						for (const kind of passes.keys()) draw(kind * LAYERS);
					// (To smooth one is next to nothing.)
					else
						for (let i = 0; i < layers && left; i += at < 2 * LAYERS ? 1 : 0.2)
							layer();
					renderer.autoClear = autoClear;
					renderer.setRenderTarget(before);
				},
				dispose() {
					if (passes !== kept) for (const pass of passes) pass.dispose();
					first.dispose();
					glow.dispose();
					rough.dispose();
				},
			};
		},
		dispose() {
			for (const pass of kept ?? []) pass.dispose();
			quad.dispose();
		},
	};
}
export type GlowMaker = ReturnType<typeof createGlowMaker>;
export type Glow = ReturnType<GlowMaker["of"]>;
