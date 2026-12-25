/**
 * Light that comes and goes for a moment, as from fire that flies past: whatever gives it says where it is and how strong,
 * and whoever draws what stands near lets it fall there.
 */
export type Shine = {
	/** Where it comes from. */
	at: readonly [number, number, number];
	/** Its colour, as strong as it is on what is right before it: 1 shows a thing as noon does. */
	colour: readonly [number, number, number];
	/** So much of all other light is swallowed about there, 0 to 1. */
	dark: number;
};
/** The most that fall on anything at once: of more, the first count. */
export const SHINES = 2;

/** What a shader has to be told of them: the same values may be shared by many. */
export const createShines = () => ({
	uShineAt: { value: new Float32Array(SHINES * 3) },
	uShine: { value: new Float32Array(SHINES * 4) },
});
export function setShines(
	{ uShineAt, uShine }: ReturnType<typeof createShines>,
	shines: readonly Shine[] = [],
) {
	uShine.value.fill(0);
	for (const [i, { at, colour, dark }] of shines.slice(0, SHINES).entries()) {
		uShineAt.value.set(at, i * 3);
		uShine.value.set([...colour, dark], i * 4);
	}
}

/**
 * `shineOn(at, light, lamps, way)`: what they do to the light at a place. `light` and `lamps` get darker by what is swallowed;
 * `lamps` get what falls there besides, and `way` turns to where that comes from, as much as it is of all the lamps give.
 */
export const shineGlsl = /* glsl */ `
uniform vec3 uShineAt[${SHINES}];
uniform vec4 uShine[${SHINES}];
void shineOn(vec3 at, inout vec3 light, inout vec3 lamps, inout vec3 way) {
	for (int i = 0; i < ${SHINES}; i++) {
		vec3 to = uShineAt[i] - at;
		float far = dot(to, to);
		float left = 1.0 - uShine[i].a / (1.0 + 1.6 * far);
		light *= left;
		lamps *= left;
		vec3 more = uShine[i].rgb / (0.35 + far);
		float much = dot(more, vec3(0.33));
		way = mix(way, to / sqrt(far + 1e-4), much / (much + dot(lamps, vec3(0.33)) + 1e-3));
		lamps += more;
	}
}
`;
