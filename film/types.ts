import type { WebGLRenderer } from "three";

/** All times in seconds. The renderer belongs to the host, the scene to the shot. */
export type Moment = { frame: number; time: number };
export type Context = {
	renderer: WebGLRenderer;
	width: number;
	height: number;
	seed: number;
};
export type Soundtrack = {
	mix(samples: number): Promise<void>;
	/** Interleaved stereo float32, 48 kHz, in base64. */
	pcm(start: number, count: number): string;
};
export type Shot = {
	draw(at: Moment): void | Promise<void>;
	dispose(): void;
	inspect?(): Record<string, unknown>;
	/** A composite image (for example, a subtitled theater frame). */
	canvas?: HTMLCanvasElement;
	audio?: Soundtrack;
};
export type Format = {
	fps: number;
	size: readonly [number, number];
	seed: number;
};
export type Film = Format & {
	duration: number;
	create(ctx: Context): Shot | Promise<Shot>;
	validate?(): void | Promise<void>;
	subtitle?(at: Moment): string | undefined;
};
/** Optional edit list. Files relative to this entry, cut lengths and offsets in frames.
 * Each source owns its seed, clock and sound. */
export type Cut = {
	name: string;
	file: string;
	frames: number;
	offset?: number;
	take?: string;
};
export type Edit = {
	fps: number;
	size: readonly [number, number];
	cuts: readonly Cut[];
};
