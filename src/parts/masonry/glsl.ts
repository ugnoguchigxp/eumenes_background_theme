/**
 * How old stonework looks: hewn walls and vaults, rubble, roofs of slate or shingle, and paved ground. It knows
 * of no light: what draws it lights it. Needs `common` and `groundNoise` (../climate/glsl.ts).
 *
 * A place is given in metres along the courses and up across them (as a vault's `uv` has it, ../../algorithms/vault),
 * and `px` is how many metres a picture element covers there: what is finer than that gives way to its mean, and
 * is not worked out at all.
 */
export const masonryGlsl = /* glsl */ `
/** The colour of its face, how much of a joint it is (0 to 1), and metres that it stands out there. */
struct Masonry { vec3 colour; float joint; float relief; };
/** One stone of many: how much of a joint is there, a number of its own (0 to 1), and how far in from its edge (0 to 1). */
struct Block { float joint; float own; float inside; };

const vec3 MORTAR = vec3(0.47, 0.45, 0.405);
const vec3 GRANITE = vec3(0.477, 0.461, 0.427);

/** How much is left to see of marks that come every \`wave\` metres. */
float distinct(float wave, float px) { return 1.0 - smoothstep(0.18, 0.55, px / wave); }

/** What the joints take of all there is, for stones of a common length (or none) and height. */
float jointed(vec2 size, float joint) {
	return min(1.0, joint * ((size.x == 0.0 ? 0.0 : 1.0 / size.x) + 1.0 / size.y));
}
/**
 * Stones laid in courses, neither equally high nor equally long: \`size\` is a common one's length and height.
 * 0 long, each course is one stone, as of a column or a rib.
 */
Block coursed(vec2 p, vec2 size, float joint, float px) {
	float edges = min(0.035, 0.22 * size.y);
	bool one = size.x == 0.0;
	// (Far off, a joint is only what it takes of the whole.)
	float share = jointed(size, joint);
	size *= 2.0;
	float row = p.y / size.y;
	float r = floor(row);
	float at = row - r;
	// Two courses to a row, that share its height as chance has it.
	float cut = 0.5 + (hash(vec3(r, 1.5, 7.0)) - 0.5) * 0.34;
	float high = size.y;
	if (at > cut) {
		r += 0.5;
		at = (at - cut) / (1.0 - cut);
		high *= 1.0 - cut;
	} else {
		at /= cut;
		high *= cut;
	}
	float breadth = one ? 1e4 : size.x * (0.75 + 0.6 * hash(vec3(r * 2.0, 3.5, 7.0)));
	float x = p.x / breadth + hash(vec3(r * 2.0, 5.5, 7.0)) * 9.0;
	float b = floor(x);
	float along = x - b;
	// And two stones to a length of it.
	float part = 0.5 + (hash(vec3(b, r * 2.0, 8.0)) - 0.5) * 0.5;
	if (along > part) {
		b += 0.5;
		along = (along - part) / (1.0 - part);
		breadth *= 1.0 - part;
	} else {
		along /= part;
		breadth *= part;
	}
	vec2 edge = vec2(min(along, 1.0 - along) * breadth, min(at, 1.0 - at) * high);
	float in_ = one ? edge.y : min(edge.x, edge.y);
	float rough = distinct(0.06, px);
	if (rough > 0.0) in_ += (noise2(p * 17.0) - 0.5) * 0.012 * rough;
	float soft = max(px, 0.004);
	// (\`size\` is twice a common one's here. Where this comes to nothing, those below ask for no blocks at all.)
	float seen = distinct(min(joint * 14.0, size.y * 0.8), px);
	return Block(
		mix(share, 1.0 - smoothstep((joint - soft) * 0.5, (joint + soft) * 0.5, in_), seen),
		hash(vec3(one ? 0.0 : b * 2.0, r * 2.0, 9.0)),
		smoothstep(0.0, edges, in_) * seen
	);
}

/** Granite as the block \`own\` has it: grey, one warmer and another greener, mottled and flecked. */
vec3 granite(float own, vec2 p, float px) {
	vec3 c = mix(vec3(0.49, 0.468, 0.43), vec3(0.445, 0.445, 0.43), smoothstep(0.2, 0.8, own));
	c = mix(c, vec3(0.56, 0.5, 0.42), step(0.82, own) * 0.7);
	c *= 0.91 + 0.18 * hash(vec3(own * 91.7, 2.5, 3.0));
	float mottled = distinct(0.38, px);
	if (mottled > 0.0) c *= 1.0 + 0.2 * (fbm2(p * 2.6 + own * 31.0) - 0.5) * mottled;
	float flecked = distinct(0.016, px);
	if (flecked > 0.0) c *= 1.0 + (noise2(p * 190.0) - 0.5) * 0.22 * distinct(0.0055, px) + (noise2(p * 61.0) - 0.5) * 0.12 * flecked;
	return c;
}

/** Hewn blocks, closely set: a wall, a vault's web, a rib or a column. */
Masonry ashlar(vec2 p, vec2 size, float joint, float px) {
	float near = distinct(size.y * 1.6, px);
	if (near <= 0.0) {
		float share = jointed(size, joint);
		return Masonry(mix(GRANITE, MORTAR, share * 0.75), share, 0.0);
	}
	Block block = coursed(p, size, joint, px);
	vec3 c = mix(GRANITE, granite(block.own, p + block.own * vec2(31.0, 17.0), px), near);
	float dressed = distinct(0.026, px);
	if (dressed > 0.0) dressed *= fbm2(p * 9.0 + block.own * 20.0) * 0.007 + noise2(p * 38.0) * 0.003;
	return Masonry(mix(c, MORTAR, block.joint * 0.75), block.joint, block.inside * (0.008 + dressed));
}

/** Stones as they were found, in thick mortar. */
Masonry rubble(vec2 p, float px) {
	const vec2 size = vec2(0.26, 0.18);
	// (Near by, the stones' edges turn away from the light: so far off they are darker than their mean.)
	const vec3 mean = GRANITE * vec3(0.905, 0.875, 0.83);
	// (The joints are seen from further off than the stones between them.)
	if (distinct(size.y * 1.6, px) <= 0.0) {
		float share = jointed(size, 0.024);
		return Masonry(mix(mean, MORTAR * 0.92, share * 0.75), share, 0.0);
	}
	vec2 bent = p + (vec2(noise2(p * 3.1), noise2(p * 3.1 + 40.0)) - 0.5) * 0.09 * distinct(0.32, px);
	Block block = coursed(bent, size, 0.024, px);
	vec3 c = granite(block.own, p + block.own * vec2(13.0, 29.0), px);
	c *= mix(vec3(0.84, 0.8, 0.74), vec3(1.06, 1.04, 1.0), hash(vec3(block.own * 57.0, 4.5, 3.0)));
	c = mix(mean, c, distinct(0.15, px));
	float lumps = distinct(0.14, px);
	if (lumps > 0.0) lumps *= fbm2(p * 7.0 + block.own * 9.0) * 0.014;
	return Masonry(mix(c, MORTAR * 0.92, block.joint * 0.75), block.joint, block.inside * (0.009 + lumps));
}

/** A roof's covering, \`p\` along the eaves and up the slope: slates at 0, wooden shingles at 1. */
Masonry roofing(vec2 p, float shingle, float px) {
	vec2 size = mix(vec2(0.2, 0.17), vec2(0.13, 0.15), shingle);
	vec3 means = mix(vec3(0.2415, 0.2485, 0.258), vec3(0.3385, 0.296, 0.25), shingle);
	float seen = distinct(size.y, px);
	if (seen <= 0.0) return Masonry(means * (1.0 - 0.055), 0.0, 0.0);
	float row = floor(p.y / size.y);
	float along = p.x / size.x + 0.5 * mod(row, 2.0) + 0.12 * hash(vec3(row, 1.5, 11.0));
	float own = hash(vec3(floor(along), row, 11.0));
	// Each hangs a little higher or lower than the next: over its foot one sees the shade under the row above.
	float up = fract(p.y / size.y) + (own - 0.5) * 0.09;
	float side = min(fract(along), 1.0 - fract(along)) * size.x;
	float gap = 1.0 - smoothstep(0.001, 0.003 + px, side);
	float shade = smoothstep(0.86, 1.0, up);
	vec3 slates = mix(vec3(0.215, 0.225, 0.238), vec3(0.268, 0.272, 0.278), own);
	vec3 shingles = mix(vec3(0.305, 0.258, 0.212), vec3(0.372, 0.334, 0.288), own);
	float grain = shingle * distinct(0.007, px);
	if (grain > 0.0) shingles *= 1.0 + (noise2(p * vec2(140.0, 6.0)) - 0.5) * 0.3 * distinct(0.007, px);
	vec3 c = mix(means, mix(slates, shingles, shingle), seen);
	float dark = mix(0.055, max(0.5 * shade, 0.4 * gap), seen);
	return Masonry(c * (1.0 - dark), max(shade, gap) * seen, (1.0 - up) * 0.007 * seen);
}

/** Ground laid with stones of \`size\`, trodden smooth: earth and grit in the joints. */
Masonry paving(vec2 p, vec2 size, float px) {
	float near = distinct(size.y * 1.6, px);
	Block block = Block(jointed(size, 0.018), 0.0, 0.0);
	vec3 c = GRANITE;
	if (near > 0.0) {
		block = coursed(p, size, 0.018, px);
		c = mix(c, granite(block.own, p + block.own * vec2(7.0, 23.0), px), near);
	}
	c = mix(c, vec3(0.4, 0.385, 0.36), 0.55);
	float mottled = distinct(1.4, px);
	if (mottled > 0.0) c *= 1.0 + 0.16 * (fbm2(p * 0.7) - 0.5) * mottled;
	float worn = distinct(0.2, px);
	if (worn > 0.0) worn *= fbm2(p * 5.0 + block.own * 20.0) * 0.005;
	return Masonry(mix(c, vec3(0.235, 0.222, 0.19), block.joint * 0.8), block.joint, block.inside * (0.012 + worn));
}

/** What the weather has done to it out of doors: black drawn down by the rain, and lichen where it stays damp. \`upright\`: 1 for a wall, 0 lying. */
Masonry aged(Masonry stone, vec2 p, float upright, float px) {
	float run = 0.2;
	float drawn = distinct(0.55, px);
	if (drawn > 0.0) run = mix(run, smoothstep(0.42, 0.75, fbm2(p * vec2(1.9, 0.16)) * 0.6 + fbm2(p * 0.5 + 11.0) * 0.4), drawn);
	stone.colour *= 1.0 - 0.2 * run * upright;
	float lichen = 0.07;
	float patches = distinct(3.0, px);
	if (patches > 0.0) {
		float much = smoothstep(0.55, 0.8, fbm2(p * 0.33 + 5.0));
		float rough = distinct(0.11, px);
		if (much > 0.0) much *= 0.7 + (rough > 0.0 ? 0.6 * (noise2(p * 9.0) - 0.5) * rough : 0.0);
		lichen = mix(lichen, much, patches);
	}
	stone.colour = mix(stone.colour, vec3(0.42, 0.405, 0.3), mix(0.34, 0.2, upright) * lichen);
	return stone;
}
`;
