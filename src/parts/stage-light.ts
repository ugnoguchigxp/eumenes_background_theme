/**
 * Directed dramatic lighting and post-grading types shared between the player, stages, and post-processing.
 * Pure TypeScript (no three.js) so parts boundary rules stay clean.
 */

/** Screen-space mood adjustment applied in the final composite pass (`./post.ts`). */
export type PostGrade = {
	/** Blend weight (0 = untouched, 1 = full effect). */
	active: number;
	/** Brightness multiplier (1 = unchanged). */
	exposure: number;
	/** Saturation multiplier (1 = unchanged). */
	saturation: number;
	/** Contrast multiplier around 0.5 (1 = unchanged). */
	contrast: number;
	/** RGB colour tint multiplier ([1, 1, 1] = unchanged). */
	tint: readonly [number, number, number];
	/** Vignette focus in screen UVs (0..1 from bottom-left) and darkening strength (0..0.85). */
	vignette: readonly [x: number, y: number, strength: number];
	/** Extra selective bloom strength added on top of the stage's own bloom (0..1). */
	bloom?: number;
	/** Threshold for the extra bloom (lower lets rims and halos glow in rooms too). */
	bloomThreshold?: number;
};

/** One directed dramatic light affecting actors and props in `./actors.ts`. */
export type CueLight = {
	/** Source position in stage coordinates. */
	at: readonly [number, number, number];
	/** Unit direction the beam shines toward (from source toward subject). */
	dir: readonly [number, number, number];
	/** RGB colour multiplier. */
	colour: readonly [number, number, number];
	/** Overall blend weight (0 = off, 1 = full). */
	active: number;
	/** How strongly ambient/other light is dimmed outside the beam (0..0.9). */
	dim: number;
	/** Extra backlight rim strength added to silhouette edges. */
	rim: number;
	/** Inner and outer cone cosines (`cos(angle)`); `[-1, -1]` means omnidirectional/wide. */
	cone: readonly [inner: number, outer: number];
	/** Soft frontal fill added to lit faces so `radiant` erases harsh shadows. */
	fill: number;
	/** Minimum face brightness floor (0..0.45) to keep expressions readable during `gloom`. */
	faceFloor: number;
	/**
	 * Optional localization sphere `[x, y, z, radius]` (radius > 0).
	 * Used by subjective `radiant` so only the beloved subject shines even in a 2-shot.
	 */
	target?: readonly [number, number, number, number];
	/** The sphere is an upright pillar instead: all of somebody from head to foot, and nobody beside them. */
	upright?: true;
	/**
	 * How bright the strongest of red, green and blue may become. What would be brighter keeps its hue: were red alone
	 * cut off, as it is first on skin, brown skin would turn yellow, and then white. Without it nothing is held back.
	 */
	most?: number;
};

/** A ground-projected pool of light drawn under a spotlight or radiant subject. */
export type SpotPool = {
	at: readonly [number, number, number];
	radius: number;
	colour: readonly [number, number, number];
	strength: number;
};

/** All dramatic lighting instructions for one frame of a stage. */
export type StageCue = {
	light?: CueLight;
	spot?: SpotPool;
	grade?: PostGrade;
};

/** Uniform objects shared across actor materials for the cue light. */
export const createCueLight = () => ({
	uCueAt: { value: new Float32Array(4) },
	uCueDir: { value: new Float32Array(4) },
	uCueCol: { value: new Float32Array(4) },
	uCueSpot: { value: new Float32Array(4) },
	uCueTarget: { value: new Float32Array(4) },
	uCueMost: { value: 0 },
});

export function setCueLight(
	uniforms: ReturnType<typeof createCueLight>,
	cue?: CueLight,
) {
	if (!cue || cue.active <= 0.001) {
		uniforms.uCueCol.value[3] = 0;
		uniforms.uCueAt.value[3] = 0;
		uniforms.uCueSpot.value[3] = 0;
		uniforms.uCueTarget.value[3] = 0;
		uniforms.uCueMost.value = 0;
		return;
	}
	uniforms.uCueAt.value.set([...cue.at, cue.dim]);
	uniforms.uCueDir.value.set([...cue.dir, cue.rim]);
	uniforms.uCueCol.value.set([...cue.colour, cue.active]);
	uniforms.uCueSpot.value.set([...cue.cone, cue.fill, cue.faceFloor]);
	const [x, y, z, radius] = cue.target ?? [0, 0, 0, 0];
	uniforms.uCueTarget.value.set([x, y, z, cue.upright ? -radius : radius]);
	uniforms.uCueMost.value = cue.most ?? 0;
}

/**
 * GLSL snippet declaring `cueLightOn(...)` and `uCue*` uniforms.
 * When `uCueCol.w <= 0.001`, nothing is modified at all.
 */
export const cueLightGlsl = /* glsl */ `
uniform vec4 uCueAt;
uniform vec4 uCueDir;
uniform vec4 uCueCol;
uniform vec4 uCueSpot;
/** (Its last is the radius: below 0 for a pillar.) */
uniform vec4 uCueTarget;
uniform float uCueMost;
/** Has a colour in that light no brighter than it may become, its hue as it is. */
vec3 cueHeld(vec3 colour, vec3 light) {
	if (uCueMost <= 0.0 || uCueCol.w <= 0.001) return light;
	vec3 lit = colour * light;
	float top = max(max(lit.r, lit.g), lit.b);
	return light * mix(1.0, min(1.0, uCueMost / max(top, 1e-3)), uCueCol.w);
}
void cueLightOn(
	vec3 at,
	vec3 n,
	vec3 eye,
	float face,
	inout vec3 light,
	inout vec3 lamps,
	inout vec3 way,
	out vec3 extraRim
) {
	extraRim = vec3(0.0);
	float cueAmount = uCueCol.w;
	if (cueAmount <= 0.001) return;
	float local = 1.0;
	float reach = abs(uCueTarget.w);
	if (reach > 0.001) {
		vec3 off = at - uCueTarget.xyz;
		if (uCueTarget.w < 0.0) off.y = 0.0;
		local = 1.0 - smoothstep(reach * 0.55, reach, length(off));
	}
	vec3 fromSrc = at - uCueAt.xyz;
	float dist = max(length(fromSrc), 0.05);
	vec3 toSrc = -fromSrc / dist;
	float cone = 1.0;
	if (uCueSpot.x > -0.95) {
		float align = dot(fromSrc / dist, normalize(uCueDir.xyz));
		cone = smoothstep(uCueSpot.y, uCueSpot.x, align);
	}
	float inside = cone * local * cueAmount;
	// Dim ambient light outside the spotlight pool; keep faces readable inside.
	float dim = uCueAt.w * cueAmount * (1.0 - 0.85 * cone * local);
	light *= max(1.0 - dim, 0.18);
	lamps *= max(1.0 - dim * 0.8, 0.2);
	// Directed anime-style key addition (2-step cel feel with soft face edge).
	float ndl = dot(n, toSrc);
	float band = mix(smoothstep(-0.08, 0.14, ndl), smoothstep(-0.35, 0.35, ndl), face);
	vec3 added = uCueCol.rgb * inside * (0.28 + 0.92 * band);
	lamps += added;
	float amt = dot(added, vec3(0.33));
	way = mix(way, toSrc, amt / (amt + dot(lamps, vec3(0.33)) + 0.02));
	// Frontal soft fill (used by radiant to erase harsh facial shadows).
	light += uCueCol.rgb * uCueSpot.z * local * cueAmount * (0.65 + 0.35 * max(dot(n, eye), 0.0));
	// Backlight silhouette rim.
	float fresnel = smoothstep(0.45, 0.72, 1.0 - max(dot(n, eye), 0.0));
	float backSide = smoothstep(-0.35, 0.55, dot(n, -uCueDir.xyz)) * 0.65 + 0.35;
	extraRim = uCueCol.rgb * uCueDir.w * inside * fresnel * backSide;
}
`;
