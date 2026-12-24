/** How bytes and shapes go into the page and out of it (./browser.ts): as text. */
import type { Shape } from "./shape";
import type { Sent } from "./stage";

export const packed = (bytes: Uint8Array | Float32Array | Uint32Array) =>
	Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString(
		"base64",
	);
export const unpacked = (text: string) =>
	new Uint8Array(Buffer.from(text, "base64"));
/** A shape with its places on a picture, as it goes into the page. */
export const sent = (shape: Shape): Sent => ({
	index: packed(shape.index),
	lists: Object.fromEntries(
		[
			["position", shape.position, 3] as const,
			["normal", shape.normal, 3] as const,
			["uv", shape.uv!, 2] as const,
			...Object.entries(shape.extra).map(
				([name, { size, data }]) => [name, data, size] as const,
			),
		].map(([name, data, size]) => [name, { size, data: packed(data) }]),
	),
});
