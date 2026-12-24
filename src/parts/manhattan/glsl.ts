import { FAR_BLOCK } from "../../algorithms/manhattan";

/** How the island takes its colours. Each piece sets `diffuseColor.rgb`, `own_rough`, `own_metal`, and `own_open`: how much of the sky's light comes there. */

const chanceGlsl = /* glsl */ `float chance(vec2 cell) {
	return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
}
`;
/** Deep in a street among tall houses there is little sky. */
export const crowdGlsl = /* glsl */ `
uniform sampler2D uCrowd;
uniform vec2 uCrowdFrom;
uniform vec2 uCrowdSize;
float openAt(vec3 place) {
	vec2 own = texture2D(uCrowd, (place.xz - uCrowdFrom) / uCrowdSize).rg;
	float over = max(0.0, place.y - own.y);
	return 1.0 - 0.6 * own.x / (own.x + 16.0) * (1.0 - smoothstep(0.0, 1.0, over / (own.x * 1.6 + 2.0)));
}
${chanceGlsl}`;

export const buildingGlsl = (wide: number) => ({
	vary: /* glsl */ `
varying vec2 vBays;
flat varying float vSort;
flat varying vec4 vWall;
flat varying vec4 vGlass;
flat varying vec3 vCut;
`,
	vertex: /* glsl */ `
attribute vec2 bays;
attribute float own;
uniform sampler2D uLooks;
//main
	int first = int(own + 0.5) * 3;
	ivec2 cell = ivec2(first % ${wide}, first / ${wide});
	vWall = texelFetch(uLooks, cell, 0);
	vGlass = texelFetch(uLooks, cell + ivec2(1, 0), 0);
	vCut = texelFetch(uLooks, cell + ivec2(2, 0), 0).rgb;
	vBays = bays;
	// A roof, a wall with windows, or a bare one.
	vSort = normal.y > 0.5 ? 0.0 : (bays.y != 0.0 ? 1.0 : 2.0);
`,
	colour: /* glsl */ `
//main
	vec3 wall = pow(vWall.rgb, vec3(2.2));
	float own_open = openAt(vPlace);
	float own_rough = 0.9;
	float own_metal = 0.0;
	float seed = vGlass.a;
	if (vSort < 0.5) {
		// Tar, gravel and silver paint, in patches.
		float sort = fract(seed * 31.0);
		vec3 roof = sort < 0.4 ? vec3(0.13, 0.125, 0.12) : sort < 0.75 ? vec3(0.24, 0.235, 0.22) : vec3(0.4, 0.4, 0.39);
		vec2 patches = floor(vPlace.xz / 5.0);
		float far = smoothstep(0.3, 1.5, length(fwidth(vPlace.xz)) / 5.0);
		diffuseColor.rgb = roof * mix(0.88 + 0.24 * chance(patches), 1.0, far);
	} else if (vSort > 1.5) {
		diffuseColor.rgb = wall * 0.94;
	} else {
		vec2 cell = fract(vBays);
		vec2 soft = max(fwidth(vBays), 1e-4);
		bool shop = vBays.y < 1.0;
		vec3 cut = shop ? vec3(max(vCut.x, 0.8), 0.12, 0.8) : vCut;
		float side = abs(cell.x - 0.5) * 2.0;
		float across = 1.0 - smoothstep(cut.x - soft.x, cut.x + soft.x, side);
		float up = smoothstep(cut.y - soft.y, cut.y + soft.y, cell.y) * (1.0 - smoothstep(cut.z - soft.y, cut.z + soft.y, cell.y));
		// From afar a wall has the colour of wall and windows together.
		float mean = cut.x * (cut.z - cut.y);
		float pane = mix(across, cut.x, smoothstep(0.35, 0.9, soft.x)) * mix(up, cut.z - cut.y, smoothstep(0.35, 0.9, soft.y));
		float blur = smoothstep(0.35, 0.9, max(soft.x, soft.y));
		vec2 window = floor(vBays);
		float lit = mix(0.62 + 0.76 * chance(window + seed * 91.0), 1.0, blur);
		vec3 glass = pow(vGlass.rgb, vec3(2.2)) * lit;
		// Under the head of a window, and at its side, it is dark: it lies back in the wall.
		float depth = vWall.a > 0.5 ? 0.0 : 0.45 * (1.0 - blur) * smoothstep(cut.z - 0.16, cut.z, cell.y);
		glass *= 1.0 - depth;
		// A line at every floor, faint.
		float line = 1.0 - 0.1 * (1.0 - blur) * step(cell.y, 0.06);
		diffuseColor.rgb = mix(wall * line, glass, pane);
		own_metal = vWall.a * 0.35 * (1.0 - pane) + 0.12 * pane;
		own_rough = mix(mix(0.88, 0.5, vWall.a), mix(0.14, 0.22, mean), pane);
	}
`,
});

const smoothGlsl = /* glsl */ `
${chanceGlsl}float smooth2(vec2 at) {
	vec2 cell = floor(at);
	vec2 t = smoothstep(0.0, 1.0, at - cell);
	return mix(
		mix(chance(cell), chance(cell + vec2(1, 0)), t.x),
		mix(chance(cell + vec2(0, 1)), chance(cell + vec2(1, 1)), t.x),
		t.y);
}
`;
/** What lies among the island's houses. */
const crowded = ["shores", "parks", "waters", "roads", "leaves"];
const [cos, sin] = [Math.cos(FAR_BLOCK.turn), Math.sin(FAR_BLOCK.turn)].map(
	(v) => v.toFixed(5),
);
/** What else there is by name: only some have more to them than their colour. */
export function landGlsl(name: string, rough: number) {
	const own: Record<string, string> = {
		parks: /* glsl */ `
	diffuseColor.rgb *= 0.86 + 0.28 * chance(floor(vPlace.xz / 9.0)) * (1.0 - smoothstep(2.0, 9.0, length(fwidth(vPlace.xz))));`,
		leaves: /* glsl */ `
	vec2 cell = floor(vPlace.xz / 14.0);
	diffuseColor.rgb = mix(vec3(0.07, 0.09, 0.042), vec3(0.13, 0.145, 0.07), chance(cell));`,
		// Streets, yards and roofs too small to be told apart, as light and shade; from farther still, one tone.
		beyond: /* glsl */ `
	vec2 turned = mat2(${cos}, ${sin}, -${sin}, ${cos}) * vPlace.xz;
	vec2 block = turned / vec2(${FAR_BLOCK.long.toFixed(1)}, ${FAR_BLOCK.deep.toFixed(1)});
	vec2 soft = fwidth(block);
	float far = smoothstep(0.1, 0.42, max(soft.x, soft.y));
	// Two rows of roofs to a block, as those that stand nearer (housesBeyond).
	vec2 cell = fract(block);
	float roof = step(cell.x, 0.86) * max(step(abs(cell.y - 0.19), 0.15), step(abs(cell.y - 0.57), 0.15));
	float lot = chance(floor(vec2(block.x * 6.0, block.y * 2.0 + 0.24)));
	vec3 tint = mix(vec3(0.18, 0.15, 0.13), vec3(0.17, 0.17, 0.165), step(0.5, lot)) * (0.75 + 0.5 * fract(lot * 7.0));
	float land = smooth2(turned / 700.0) * 0.6 + smooth2(turned / 260.0) * 0.4;
	vec3 town = mix(mix(diffuseColor.rgb * 0.62, tint, roof), vec3(0.128, 0.122, 0.112), far);
	town *= 0.85 + 0.3 * smooth2(turned / 1900.0);
	diffuseColor.rgb = mix(town, vec3(0.1, 0.115, 0.065), smoothstep(0.66, 0.72, land));`,
		towns: /* glsl */ `
	float own = vLot;
	diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.17, 0.165), step(0.5, own)) * (0.75 + 0.5 * fract(own * 7.0));`,
	};
	return /* glsl */ `
${crowded.includes(name) ? "" : smoothGlsl}
//main
	float own_rough = ${rough.toFixed(2)};
	float own_metal = 0.0;
	float own_open = ${crowded.includes(name) ? "openAt(vPlace)" : "1.0"};
${own[name] ?? ""}
`;
}

export const bridgeGlsl = {
	vary: "flat varying float vStuff;",
	vertex: /* glsl */ `
attribute float stuff;
//main
	vStuff = stuff;
`,
	// Road, steel, stone and cable (bridgeStuffs).
	colour: /* glsl */ `
//main
	float own_rough = 0.85;
	float own_metal = 0.0;
	float own_open = 1.0;
	diffuseColor.rgb = vStuff < 0.5 ? vec3(0.1) : vStuff < 1.5 ? vec3(0.2, 0.225, 0.24) : vStuff < 2.5 ? vec3(0.33, 0.3, 0.26) : vec3(0.27, 0.27, 0.265);
`,
};

export const waterGlsl = {
	/** Small waves near by; far away only the light on them, spread out. */
	colour: /* glsl */ `
${smoothGlsl}
//main
	float far = smoothstep(0.4, 5.0, length(fwidth(vPlace.xz)));
	float own_rough = mix(0.16, 0.36, far);
	float own_metal = 0.0;
	float own_open = 1.0;
	diffuseColor.rgb *= 0.9 + 0.2 * smooth2(vPlace.xz / 900.0);
`,
	normal: /* glsl */ `
	vec2 wave = vPlace.xz / 7.0;
	vec2 slope = vec2(smooth2(wave) - smooth2(wave + vec2(0.35, 0.0)), smooth2(wave + 40.0) - smooth2(wave + vec2(40.0, 40.35)));
	normal = normalize(normal + (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz * 0.22 * (1.0 - far));
`,
};
