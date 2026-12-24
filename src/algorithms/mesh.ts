/** What else each corner knows, by name: so many numbers a corner. */
export type Extra = { size: 1 | 2 | 3 | 4; data: Float32Array<ArrayBuffer> };

/** A shape: metres, +y up, three corners to a triangle, going round as seen from outside. */
export type Mesh = {
	position: Float32Array<ArrayBuffer>;
	normal: Float32Array<ArrayBuffer>;
	index: Uint32Array<ArrayBuffer>;
	uv?: Float32Array<ArrayBuffer>;
	extra: Record<string, Extra>;
};
