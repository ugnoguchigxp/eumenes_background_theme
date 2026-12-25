/** The edge of the jaw on the standing body, in millimetres: how high it lies, so far from the middle. */
export const jawEdge = (ax: number) => {
	const t = Math.min(1, Math.max(0, (ax - 8) / 32));
	return 1488 + 3 * t * t * (3 - 2 * t) + 0.0145 * Math.max(0, ax - 20) ** 2;
};
/** The same for a shader. */
export const jawGlsl = /* glsl */ `
float jawEdge(float ax) { return 1488. + 3. * smoothstep(8., 40., ax) + .0145 * max(0., ax - 20.) * max(0., ax - 20.); }
`;
/** How far before that edge a corner may lie and still be of it: farther back is the throat. */
export const jawFront = (ax: number) => 131 - 0.019 * ax * ax;
