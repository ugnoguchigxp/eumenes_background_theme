/** Puts code before or after one of three.js's own pieces; a piece that is gone is an error, not a clean thing. */
export function pieced(
	shader: string,
	pieces: Record<string, (piece: string) => string>,
) {
	let out = shader;
	for (const [name, put] of Object.entries(pieces)) {
		const piece = `#include <${name}>`;
		if (!out.includes(piece)) throw new Error(`three.js has no ${piece}`);
		out = out.replace(piece, () => put(piece));
	}
	return out;
}
