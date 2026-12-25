/** Browser side of a single locally built work. No wall clock controls drawing. */
import { WebGLRenderer } from "three";
import type { Film, Edit, Shot } from "../../film/types";
import { caption } from "../play/capture";
import type { Meta } from "./clock";
type Source = Film | Edit;
type Entry = { default: Source; takes?: Record<string, Film> };
declare global {
	interface Window {
		film: ReturnType<typeof page>;
	}
}
export function page(entry: Entry) {
	const pick = (name: string) => {
		if (name === "default") return entry.default;
		if (!entry.takes || !Object.hasOwn(entry.takes, name))
			throw new Error(`候補 ${name} がありません。`);
		return entry.takes[name]!;
	};
	let active: Shot | undefined, renderer: WebGLRenderer | undefined;
	const surface = document.createElement("canvas");
	const pixels = surface.getContext("2d", {
		alpha: false,
		willReadFrequently: true,
	})!;
	const words = caption(pixels, (id) => id);
	let film: Film;
	let shaderError = "";
	function close() {
		try {
			active?.dispose();
		} finally {
			active = undefined;
			renderer?.dispose();
			renderer?.forceContextLoss();
			renderer = undefined;
		}
	}
	return {
		async info(take: string) {
			const choice = pick(take);
			if (!choice) throw new Error("作品を export default してください。");
			const { size, fps } = choice;
			let meta: Meta;
			if ("cuts" in choice) meta = { size, fps, cuts: choice.cuts };
			else {
				if (typeof choice.create !== "function")
					throw new Error("作品に create がありません。");
				await choice.validate?.();
				meta = { size, fps, duration: choice.duration, seed: choice.seed };
			}
			return { meta, takes: Object.keys(entry.takes ?? {}) };
		},
		close,
		async start(take: string, width: number, height: number) {
			close();
			const selected = pick(take);
			if ("cuts" in selected)
				throw new Error("カットの参照先には単独の作品を指定してください。");
			film = selected;
			surface.width = width;
			surface.height = height;
			const gl = new WebGLRenderer({
				antialias: true,
				powerPreference: "high-performance",
			});
			renderer = gl;
			gl.info.autoReset = false;
			gl.setSize(width, height, false);
			shaderError = "";
			gl.debug.onShaderError = (context, program, v, f) => {
				shaderError =
					[
						context.getProgramInfoLog(program),
						context.getShaderInfoLog(v),
						context.getShaderInfoLog(f),
					]
						.filter(Boolean)
						.join(" ") || "GLSL error";
			};
			active = await film.create({
				renderer: gl,
				width,
				height,
				seed: film.seed,
			});
			return Boolean(active.audio);
		},
		async mix(count: number) {
			await active!.audio!.mix(count);
		},
		pcm(start: number, n: number) {
			return active!.audio!.pcm(start, n);
		},
		async draw(frame: number) {
			const now = performance.now();
			const gl = renderer!;
			gl.info.reset();
			const at = { frame, time: frame / film.fps };
			const shot = active!;
			await shot.draw(at);
			if (shaderError || gl.getContext().isContextLost())
				throw new Error(shaderError || "WebGL context lost");
			const canvas = shot.canvas ?? gl.domElement;
			if (canvas.width !== surface.width || canvas.height !== surface.height)
				throw new Error("描いた画面の寸法が指定と異なります。");
			pixels.drawImage(canvas, 0, 0);
			const text = film.subtitle?.(at);
			if (text) words({ text });
			const state = shot.inspect?.() ?? {};
			const { calls, triangles } = gl.info.render;
			const data = pixels.getImageData(
				0,
				0,
				surface.width,
				surface.height,
			).data;
			const ms = performance.now() - now;
			// Transfer lossless pixels, compressed before crossing the browser pipe.
			const compressed = new Blob([data])
				.stream()
				.pipeThrough(new CompressionStream("deflate-raw"));
			const bytes = new Uint8Array(
				await new Response(compressed).arrayBuffer(),
			);
			return {
				data: bytes.toBase64(),
				info: {
					...at,
					ms,
					calls,
					triangles,
					state,
					hasSound: Boolean(shot.audio),
					subtitle: text,
				},
			};
		},
	};
}
