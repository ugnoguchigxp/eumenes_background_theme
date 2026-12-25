import { createAerial } from "../src/themes/flight";
import {
	defaultFlightChoice,
	flightCountries,
	type FlightCountry,
} from "../src/themes/flight/environment";
import { createMont } from "../src/themes/mont";
import { createSpace } from "../src/themes/space";
import { createSubmarine } from "../src/themes/submarine";
import { createTrain } from "../src/themes/train";
import { createWalk } from "../src/themes/walk";
import {
	defaultWalkChoice,
	walkLands,
	type WalkLand,
} from "../src/themes/walk/environment";

const SEED = 3;
/** The themes are drawn so often a second, and no more. */
const PACE = 1000 / 24;
const now = () => new Date(2026, 5, 15, 12);

type Layer = {
	render(seconds: number, still: boolean): boolean;
	resize(): void;
	readonly lost: boolean;
	dispose(): void;
};
const scenes: Record<string, (host: HTMLElement) => Layer> = {
	space: (host) => createSpace(host, undefined, SEED),
	train: (host) => createTrain(host, undefined, { seed: SEED, now }),
	submarine: (host) => createSubmarine(host, undefined, { seed: SEED, now }),
	// (Metres along its way: out on the bridge, among the trees at the rock's foot, on the great stairs, in the church and
	// in the gardens under the abbey.)
	...Object.fromEntries(
		Object.entries({
			bridge: 0,
			foot: 260,
			stairs: 575,
			nave: 820,
			gardens: 1565,
		}).map(([name, start]) => [
			`mont-${name}`,
			(host: HTMLElement) =>
				createMont(host, undefined, { seed: SEED, start, now }),
		]),
	),
	...Object.fromEntries(
		flightCountries.map((land: FlightCountry) => [
			`flight-${land}`,
			(host: HTMLElement) => {
				const layer = createAerial(host, undefined, { seed: SEED, now });
				layer.environment({ ...defaultFlightChoice, land });
				return layer;
			},
		]),
	),
	...Object.fromEntries(
		walkLands.map((land: WalkLand) => [
			`walk-${land}`,
			(host: HTMLElement) => {
				const layer = createWalk(host, undefined, { seed: SEED, now });
				layer.environment({ ...defaultWalkChoice, land });
				return layer;
			},
		]),
	),
};

/** Whether anything was drawn onto a canvas itself, and not into a picture kept for later. */
let shown = false;
/** The one last drawn with. */
let last: WebGL2RenderingContext | undefined;
const drawnWith = (gl: WebGL2RenderingContext) => {
	last = gl;
};
{
	const gl = WebGL2RenderingContext.prototype;
	const into = new WeakMap<WebGL2RenderingContext, unknown>();
	const bind = gl.bindFramebuffer;
	gl.bindFramebuffer = function (target, buffer) {
		if (target !== this.READ_FRAMEBUFFER) into.set(this, buffer);
		bind.call(this, target, buffer);
	};
	for (const name of [
		"drawArrays",
		"drawElements",
		"drawArraysInstanced",
		"drawElementsInstanced",
	] as const) {
		const draw = gl[name] as (...given: number[]) => void;
		gl[name] = function (this: WebGL2RenderingContext, ...given: number[]) {
			drawnWith(this);
			if (!into.get(this)) shown = true;
			draw.apply(this, given);
		} as never;
	}
}

const wait = (ms: number) => new Promise((resume) => setTimeout(resume, ms));
const pixel = new Uint8Array(4);
/** Milliseconds from the call until the card has the picture done: a pixel read back waits for it. */
function timed(gl: () => WebGL2RenderingContext, draw: () => void) {
	const began = performance.now();
	draw();
	const card = gl();
	card.readPixels(0, 0, 1, 1, card.RGBA, card.UNSIGNED_BYTE, pixel);
	return performance.now() - began;
}
/** Work that is always the same: what it takes longer than at best, other programs are taking away. */
function createYardstick() {
	const canvas = Object.assign(document.createElement("canvas"), {
		width: 1920,
		height: 1080,
	});
	const gl = canvas.getContext("webgl2")!;
	const program = gl.createProgram();
	for (const [type, source] of [
		[
			gl.VERTEX_SHADER,
			"#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4.0 - 1.0, 0.0, 1.0); }",
		],
		[
			gl.FRAGMENT_SHADER,
			"#version 300 es\nprecision highp float; out vec4 o; void main() { vec2 p = gl_FragCoord.xy * 0.001; for (int i = 0; i < 160; i++) p = sin(p.yx * 1.7 + vec2(0.3, float(i))); o = vec4(p, 0.0, 1.0); }",
		],
	] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	gl.useProgram(program);
	return () =>
		timed(
			() => gl,
			() => gl.drawArrays(gl.TRIANGLES, 0, 3),
		);
}
let yardstick: ReturnType<typeof createYardstick> | undefined;

let layer: Layer | undefined;
/** The card's side of the scene: the last one there was before the fixed work. */
let own: WebGL2RenderingContext | undefined;
let begun = 0;
const picture = () =>
	timed(
		() => own!,
		() => layer!.render((performance.now() - begun) / 1000, false),
	);

const speed = {
	/** Opens a scene over the whole page. Returns the milliseconds until its first picture is seen. */
	async open(name: string) {
		const host = document.body.appendChild(document.createElement("div"));
		host.style.cssText = "position: fixed; inset: 0";
		begun = performance.now();
		layer = scenes[name]!(host);
		layer.resize();
		const canvas = host.querySelector("canvas")!;
		canvas.style.cssText += "; width: 100%; height: 100%";
		for (;;) {
			shown = false;
			layer.render((performance.now() - begun) / 1000, false);
			if (layer.lost) throw new Error(`${name} is lost`);
			if (shown && canvas.style.opacity !== "0") {
				own = last;
				return performance.now() - begun;
			}
			await wait(PACE);
		}
	},
	/**
	 * Pictures at the themes' own pace for `length` ms. (Drawn without a rest, a card runs faster.) How long
	 * each took, and between them how long the fixed work did.
	 */
	async pictures(length: number) {
		yardstick ??= createYardstick();
		const took: { pictures: number[]; fixed: number[] } = {
			pictures: [],
			fixed: [],
		};
		const until = performance.now() + length;
		for (let next = performance.now(); next < until;) {
			took.pictures.push(picture());
			if (took.pictures.length % 3 === 0) took.fixed.push(yardstick());
			next = Math.max(next + PACE, performance.now() + 1);
			await wait(next - performance.now());
		}
		return took;
	},
	/** What the canvas shows now, and how many pixels it has. */
	look() {
		picture();
		const { canvas } = own!;
		const { width, height } = canvas;
		return {
			size: [width, height],
			url: (canvas as HTMLCanvasElement).toDataURL("image/webp", 0.8),
		};
	},
	card() {
		const gl = own!;
		const told = gl.getExtension("WEBGL_debug_renderer_info");
		return String(
			gl.getParameter(told?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
		);
	},
};
declare global {
	interface Window {
		speed: typeof speed;
	}
}
window.speed = speed;
