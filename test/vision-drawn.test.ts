/**
 * The backdrops' last pass and its visions, drawn by the real renderer on the stand-in card: which pictures
 * each look is made from, what they keep from frame to frame, and that all of it is given back.
 */
import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	BoxGeometry,
	Mesh,
	MeshBasicMaterial,
	OrthographicCamera,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { createBackdropPost, type Finish } from "../src/parts/post";
import { overMetal } from "../src/parts/vision/metal-three";
import { visions, type Look, type Vision } from "../src/parts/vision/kinds";
import {
	createVisionPass,
	depthOf,
	type VisionView,
} from "../src/parts/vision/three";
import { standIn, type Draw } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	page = standIn();
});
afterEach(() => page.restore());

const shown = visions.filter((one) => one !== "none");

function stage(prepare?: (gl: WebGL2RenderingContext) => void) {
	const canvas = document.createElement("canvas");
	canvas.width = 160;
	canvas.height = 90;
	const gl = canvas.getContext("webgl2")!;
	prepare?.(gl);
	const renderer = new WebGLRenderer({ canvas });
	renderer.setSize(160, 90, false);
	const card = page.cards.at(-1)!;
	/** What three.js holds for itself before anything is drawn. */
	const empty = card.held();
	const box = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
	const scene = new Scene().add(box);
	const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 100);
	camera.position.set(3, 2, 5);
	camera.updateMatrixWorld();
	/** What `by` draws. */
	function drawing(by: () => void) {
		const from = card.draws.length;
		by();
		return card.draws.slice(from);
	}
	function dispose() {
		box.geometry.dispose();
		box.material.dispose();
		renderer.dispose();
		const left = card.held();
		for (const kind of ["Framebuffer", "Renderbuffer"] as const)
			expect(left[kind]).toBe(empty[kind]);
		expect(left.Buffer).toBeUndefined();
		expect(left.Program).toBeUndefined();
	}
	return { renderer, card, scene, camera, drawing, dispose };
}

/** The uniforms of the last program drawn that has this one. */
const uniformsOf = (draws: Draw[], name: string) =>
	draws.findLast(({ program }) =>
		program.inputs.some((one) => one.name === name),
	)?.program.uniforms;
const textsOf = (draws: Draw[]) =>
	new Set(
		draws.map(({ program }) =>
			program.shaders.map(({ source }) => source).join(),
		),
	);

function backdrop(finish?: Finish) {
	const set = stage();
	const look: Look = { vision: "none" };
	const post = createBackdropPost(set.renderer, look, finish);
	post.resize(160, 90, 1);
	let clock = 0;
	const picture = (
		still: boolean,
		at = (clock += 0.05),
		view: Partial<VisionView> = {},
	) =>
		set.drawing(() =>
			post.render(() => set.renderer.render(set.scene, set.camera), {
				bloomStrength: 0.3,
				bloomThreshold: 0.7,
				still,
				view: { camera: set.camera, clock: at, painted: [1, 0], ...view },
			}),
		);
	return {
		...set,
		look,
		post,
		picture,
		dispose() {
			post.dispose();
			set.dispose();
		},
	};
}

test("metal draws clear material once over the scene, and gives the layers and shader back", () => {
	const { renderer, scene, camera, look, post, drawing, dispose } = backdrop();
	const material = overMetal(
		new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			fragmentShader:
				"uniform float uWindow; void main() {gl_FragColor=vec4(uWindow);}",
		}),
	);
	const glass = new Mesh(new BoxGeometry(), material);
	glass.layers.enable(3);
	scene.add(glass);
	const draw = () =>
		drawing(() =>
			post.render(() => renderer.render(scene, camera), {
				bloomStrength: 0,
				bloomThreshold: 1,
				still: true,
				view: { camera, clock: 0 },
				metalScene: scene,
			}),
		);
	const plain = textsOf(draw());
	look.vision = "metal";
	const draws = draw();
	const code = draws.map((d) => d.program.shaders.map((s) => s.source).join());
	const pane = code.findIndex((s) => s.includes("uWindow"));
	const scenePass = code.findIndex((s) => s.includes("uMetalReach"));
	expect(scenePass).toBeGreaterThan(0);
	expect(pane).toBeGreaterThan(scenePass);
	expect(code[pane]).toContain("#define POLISHED");
	expect(code.filter((s) => s.includes("uWindow"))).toHaveLength(1);
	expect(glass.layers.mask).toBe(9);
	expect(glass.material).toBe(material);
	expect(renderer.autoClear).toBe(true);
	look.vision = "none";
	expect(textsOf(draw())).toEqual(plain);
	glass.geometry.dispose();
	material.dispose();
	dispose();
});

test("each vision paints the picture by programs of its own, and none of them stays for the next", () => {
	const { look, post, picture, card, dispose } = backdrop();
	const plain = textsOf(picture(true));
	const before = card.held();
	const seen = new Map<Vision, string>();
	for (const vision of shown) {
		look.vision = vision;
		const draws = picture(true);
		expect(post.vision).toBe(vision);
		const own = [...textsOf(draws)].filter((text) => !plain.has(text));
		expect(own.length).toBeGreaterThan(0);
		seen.set(vision, own.sort().join());
		// The last draw is the one to the screen.
		expect(draws.at(-1)!.into).toBeNull();
		// Only the cubes are put down in a table, a point for each.
		expect(draws.some(({ count }) => count > 1000)).toBe(vision === "voxel");
	}
	expect(new Set(seen.values()).size).toBe(shown.length);
	look.vision = "none";
	expect(textsOf(picture(true))).toEqual(plain);
	expect(post.vision).toBe("none");
	// Its pictures are gone; three.js keeps one empty texture of the whole-number kind that was made.
	expect(card.held().Framebuffer).toBe(before.Framebuffer);
	expect(card.held().Renderbuffer).toBe(before.Renderbuffer);
	dispose();
});

test("while the picture moves a new vision waits until it is ready, and one given up never shows", async () => {
	const { look, post, picture, dispose } = backdrop();
	picture(false);
	/** Draws until the vision is up; says which were seen on the way. */
	async function until(vision: Vision) {
		look.vision = vision;
		const passed = new Set<Vision>();
		for (let i = 0; i < 2000 && post.vision !== vision; i++) {
			picture(false);
			passed.add(post.vision);
			await new Promise((resume) => setTimeout(resume, 1));
		}
		expect(post.vision).toBe(vision);
		passed.delete(vision);
		return [...passed];
	}
	expect(await until("flame")).toEqual(["none"]);
	// The one before stays until the next is ready, and keeps what it has: the fire burns on.
	expect(await until("voxel")).toEqual(["flame"]);
	expect(await until("manga")).toEqual(["voxel"]);
	expect(await until("anime")).toEqual(["manga"]);
	expect(await until("pixel")).toEqual(["anime"]);
	// Asked for and given up again before it was ready.
	look.vision = "rust";
	picture(false);
	look.vision = "pixel";
	for (let i = 0; i < 60; i++) {
		picture(false);
		await new Promise((resume) => setTimeout(resume, 2));
	}
	expect(post.vision).toBe("pixel");
	// Back to none, nothing has to be made: it is there at once.
	look.vision = "none";
	picture(false);
	expect(post.vision).toBe("none");
	dispose();
}, 30_000);

test("fire, sketches and cubes go on from the frame before, and begin anew after a jump", () => {
	const { look, picture, dispose } = backdrop();

	look.vision = "flame";
	const since = (draws: Draw[]) =>
		uniformsOf(draws, "uSince")!.get("uSince") as number;
	picture(true, 10);
	// With the clock standing still it is lit anew, many steps at once: a still picture is always the same.
	const still = picture(true, 10);
	const on = picture(true, 10.04);
	expect(still.length).toBeGreaterThan(on.length);
	expect(since(on)).toBeGreaterThan(0);
	expect(since(on)).toBeLessThanOrEqual(0.04);
	// After a rest it goes on as if there had been none.
	const rested = picture(true, 500);
	expect(rested).toHaveLength(on.length);
	expect(since(rested)).toBeLessThan(0.1);

	look.vision = "manga";
	const follows = (at: number) =>
		uniformsOf(picture(true, at), "uFollows")!.get("uFollows");
	expect(follows(20)).toBe(0);
	expect(follows(20.04)).toBe(1);
	expect(follows(90)).toBe(0);

	look.vision = "voxel";
	const cubes = (at: number, eye: [number, number, number]) =>
		picture(true, at, { eye });
	/** The cubes that are told, not those only shown. */
	const told = (draws: Draw[]) => uniformsOf(draws, "uEra")!;
	const first = cubes(30, [0, 0, 0]);
	const era = told(first).get("uEra");
	const next = cubes(30.04, [0, 0, -1]);
	expect(told(next).get("uEra")).toBe(era);
	// Known cubes are told once more, new ones over several turns.
	expect(next.length).toBeLessThan(first.length);
	expect(told(next).get("uPast")).not.toEqual([0, 0, 0]);
	expect(told(cubes(300, [0, 0, -1])).get("uEra")).not.toBe(era);
	dispose();
});

test("finer pictures have larger dots, and a new size new pictures", () => {
	const { look, post, picture, card, renderer, dispose } = backdrop();
	const sized = (pixels: number) => {
		renderer.setSize(160 * pixels, 90 * pixels, false);
		post.resize(160, 90, pixels);
		return picture(true);
	};
	const block = (pixels: number) =>
		uniformsOf(sized(pixels), "uBlock")!.get("uBlock") as number[];
	look.vision = "pixel";
	const [across, up] = block(1) as [number, number];
	const held = card.held().Framebuffer;
	const fine = block(2);
	// Twice as many pixels, and each dot twice as many of them.
	expect(fine[0]! / across).toBeCloseTo(1);
	expect(fine[1]! / up).toBeCloseTo(1);
	expect(card.held().Framebuffer).toBe(held);
	// Going back and forth between sizes piles up nothing.
	for (const vision of ["flame", "anime", "voxel"] as const) {
		look.vision = vision;
		sized(1);
		sized(2);
		const at = card.held();
		sized(1);
		sized(2);
		expect(card.held()).toEqual(at);
	}
	dispose();
});

test("a thing by itself is laid over what is behind it, and burns round its edges", () => {
	const set = stage();
	const passes = {
		apart: createVisionPass(set.renderer, true),
		figure: createVisionPass(set.renderer, "figure"),
	};
	const target = new WebGLRenderTarget(160, 90, { depthBuffer: true });
	target.depthTexture = depthOf(160, 90);
	const flat = new OrthographicCamera(-1.6, 1.6, 0.9, -0.9, 0.1, 10);
	flat.position.z = 3;
	flat.updateMatrixWorld();
	const figure = { keen: 2, level: true, away: 4 };
	const painted = (kind: keyof typeof passes, view: VisionView) =>
		set.drawing(() => passes[kind].paint("flame", target, view));

	/** Read at once: the same program may be drawn again. */
	const level = (draws: Draw[]) => uniformsOf(draws, "uLevel")!.get("uLevel");
	const near = painted("figure", { camera: flat, clock: 1, figure });
	// Seen flat, its places are reached by how far off it is said to stand, not by the camera's own depth.
	expect(level(near)).toBe(1);
	const far = painted("figure", { camera: set.camera, clock: 9, figure });
	expect(level(far)).toBe(0);
	const whole = painted("apart", { camera: flat, clock: 1, figure });
	expect(textsOf(whole)).not.toEqual(textsOf(near));
	// Cubes of a thing are cut by it too.
	const cut = set.drawing(() =>
		passes.figure.paint("voxel", target, { camera: flat, clock: 1, figure }),
	);
	expect(uniformsOf(cut, "uKeen")!.get("uKeen")).toBe(2);

	passes.figure.rest();
	passes.apart.dispose();
	passes.figure.dispose();
	target.depthTexture.dispose();
	target.dispose();
	set.dispose();
});

test("corners are shaded by the depth of the scene, except in a vision or where nothing tells the place of the eye", () => {
	const shade = { strength: 0.6, wide: 2, reach: 50, even: true };
	const { look, picture, post, camera, drawing, renderer, scene, dispose } =
		backdrop({ knee: 0.6, peak: 0.9, halvings: 3, glow: 1, veil: 0.1, shade });
	/** What the shading pass was last told. */
	const shading = (draws: Draw[]) =>
		draws.findLast(({ program }) =>
			["uShade", "uRange"].every((name) =>
				program.inputs.some((one) => one.name === name),
			),
		)!.program.uniforms;
	const lit = shading(picture(true));
	expect((lit.get("uShade") as number[])[0]).toBe(0.6);
	expect(lit.get("uRange")).toEqual([camera.near, camera.far]);
	const blind = drawing(() =>
		post.render(() => renderer.render(scene, camera), {
			bloomStrength: 0,
			bloomThreshold: 1,
		}),
	);
	expect((shading(blind).get("uShade") as number[])[0]).toBe(0);
	// No glow asked for: none is made, only the scene, its shade and the way to the screen.
	expect(blind).toHaveLength(3);
	look.vision = "wireframe";
	// A vision has its own lines where things meet: the shading is left out of it.
	const seen = picture(true);
	expect(post.vision).toBe("wireframe");
	expect((shading(seen).get("uShade") as number[])[0]).toBe(0);
	// Paper stays white.
	look.vision = "manga";
	expect(uniformsOf(picture(true), "uTone")!.get("uTone")).toEqual([1, 1, 0]);
	dispose();
});

test("over the page a scene is drawn straight to it, until a vision needs a picture of it", () => {
	const set = stage();
	const look: Look = { vision: "none" };
	let straight = 0;
	let framed = 0;
	const plain = () => straight++;
	const post = createBackdropPost(set.renderer, look, undefined, plain);
	const view = { camera: set.camera, clock: 1 };
	const picture = () =>
		set.drawing(() =>
			post.render(
				() => {
					framed++;
					set.renderer.render(set.scene, set.camera);
				},
				{ bloomStrength: 0.3, bloomThreshold: 0.7, still: true, view },
			),
		);
	// Before it has a size there is nothing to draw into.
	picture();
	expect([straight, framed]).toEqual([1, 0]);
	post.resize(160, 90, 1);
	picture();
	expect([straight, framed]).toEqual([2, 0]);
	look.vision = "hologram";
	const seen = picture();
	expect([straight, framed]).toEqual([2, 1]);
	expect(seen.at(-1)!.into).toBeNull();
	look.vision = "none";
	picture();
	expect([straight, framed]).toEqual([3, 1]);
	post.dispose();
	set.dispose();
});

test("a card that will not have the finer picture gets a coarser one, and one with none draws straight", () => {
	/** A card that finds its pictures incomplete the first `times` it is asked. */
	function refusing(times: number) {
		let asked = 0;
		const set = stage((gl) => {
			const complete = gl.checkFramebufferStatus.bind(gl);
			Object.assign(gl, {
				checkFramebufferStatus: (target: number) =>
					asked++ < times ? 0 : complete(target),
			});
		});
		const post = createBackdropPost(set.renderer);
		post.resize(160, 90, 1);
		const draws = set.drawing(() =>
			post.render(() => set.renderer.render(set.scene, set.camera), {
				bloomStrength: 0.3,
				bloomThreshold: 0.7,
			}),
		);
		post.dispose();
		set.dispose();
		return draws;
	}
	// Without multisampling it serves: the scene into a picture, and that to the screen.
	const coarser = refusing(1);
	expect(coarser[0]!.into).not.toBeNull();
	expect(coarser.length).toBeGreaterThan(2);
	const none = refusing(Infinity);
	expect(none).toHaveLength(1);
	expect(none[0]!.into).toBeNull();
});
