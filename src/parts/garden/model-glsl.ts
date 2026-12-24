import { Stuff } from "../models/read";
import { rockNoiseGlsl } from "../rocks/glsl";

const is = (...names: (keyof typeof Stuff)[]) =>
	names.map((name) => `stuff == ${Stuff[name]}`).join(" || ");

/**
 * What the garden's models (./load.ts) are of, seen close to. Their files hold only the broad shades: what is finer
 * than a hand is worked out here.
 *
 *     Made madeOf(int stuff, float shines, vec4 paint, vec3 p, vec3 n, vec3 face, vec2 bed, float open, float pixel)
 *
 * shines: how much it does so by itself; paint.a: how sharp its edges are, 0 to 1, so that no corner needs to be written twice for them (of a fish: how much
 * of a pattern it takes; of straw plaited flat: whether its rushes run from side to side); p: metres on the thing itself; n: the way its face looks there, smoothed, and `face`: as its
 * triangle does;
 * bed.x: metres square to a schist's beds; bed.y: a number of the thing's own, less than 0 for one without beds;
 * pixel: metres a pixel covers there. Needs `reliefNormal` (../climate/glsl.ts) and `varying vec3 vWorld`, the place in
 * the scene.
 */
export const modelGlsl = /* glsl */ `
${rockNoiseGlsl}
/** Bunches of straw to a sixth of the way round. */
#define STRANDS 24.0
struct Made {
	vec3 colour;
	vec3 normal;
	/** How much it shines, how much moss may grow on it, and how much light from all round finds its way there. */
	float gloss;
	float moss;
	float open;
	/** The place on the thing that its patterns go by: no two of one model have the same ones. */
	vec3 at;
	/** How much of a light within it one sees there. */
	float glow;
};
Made madeOf(int stuff, float shines, vec4 paint, vec3 p, vec3 n, vec3 face, vec2 bed, float open, float pixel) {
	vec3 colour = paint.rgb;
	bool fish = ${is("plastic")} || (${is("leaf")} && paint.a > 0.0);
	if (!fish) n = normalize(mix(n, face, paint.a));
	float gloss = 0.0;
	float moss = 0.0;
	float glow = 0.0;
	/** Metres that it stands out there, and how that goes up from a pixel to the next, of what is known better than so. */
	float high = 0.0;
	vec2 rises = vec2(0.0);
	// (How all goes from a pixel to the next is asked for here, where every pixel comes by.)
	vec3 right = dFdx(p);
	vec3 up = dFdy(p);
	vec2 bedding = vec2(dFdx(bed.x), dFdy(bed.x));
	// (A number of the whole thing's: as it comes from between its corners it is not quite that.)
	bed.y = floor(bed.y + 0.5);
	float mid = 1.0 - smoothstep(0.03, 0.12, pixel);
	float close = 1.0 - smoothstep(0.004, 0.018, pixel);
	vec3 q = p + fract(abs(bed.y) * vec3(0.137, 0.271, 0.413)) * 61.0;
	if (${is("stone")}) {
		vec4 broad = rockNoise(q * 1.7);
		vec4 lumps = rockNoise(q * 7.0 + 17.0);
		vec4 fine = rockNoise(q * 27.0 + 31.0);
		moss = 0.55;
		// (The hollow in a lantern: by night all of it shines.)
		glow = smoothstep(0.1, 0.4, shines);
		if (bed.y >= 0.0) {
			// Schist: beds of a finger to a hand, a pale vein along some, and leaves as thin as paper. It breaks along them.
			float at = bed.x + 0.02 * broad.x + 0.009 * lumps.x + 0.003 * fine.x;
			float row = at * 9.0 + 1.3 * rockNoise(vec3(at * 2.0, bed.y, 0.5)).x;
			float own = rockHash(vec3(floor(row), bed.y, 3.0));
			float next = rockHash(vec3(floor(row) + 1.0, bed.y, 3.0));
			float here = fract(row);
			colour *= 0.88 + 0.22 * mix(own, next, smoothstep(0.6, 1.0, here)) * mid + 0.12 * broad.x + 0.07 * lumps.x * mid;
			float vein = step(0.62, own) * smoothstep(0.08, 0.2, here) * smoothstep(0.6, 0.42, here) * smoothstep(-0.35, 0.15, broad.x + 0.6 * lumps.x + 0.3 * fine.x);
			colour = mix(colour, vec3(0.5, 0.49, 0.46), 0.75 * vein * mid);
			// Its broken face: flakes that lie along the beds, one over the other, and splits here and there between them.
			vec4 flakes = rockNoise(vec3(q.x * 5.0, at * 21.0, q.z * 5.0) + 9.0);
			vec4 chips = rockNoise(vec3(q.x * 14.0, at * 52.0, q.z * 14.0) + 23.0);
			vec3 bends = 0.034 * broad.yzw + 0.063 * lumps.yzw + 0.081 * fine.yzw;
			vec2 climbs = bedding + vec2(dot(bends, right), dot(bends, up));
			// (Beds finer than the picture there are not seen.)
			float finer = length(bedding);
			float flaky = mid * (1.0 - smoothstep(0.2, 0.6, finer * 21.0));
			float chippy = close * (1.0 - smoothstep(0.2, 0.6, finer * 52.0));
			float leaves = rockNoise(vec3(q.x * 3.0, at * 130.0, q.z * 3.0)).x * (1.0 - smoothstep(0.0012, 0.003, pixel));
			// (Only where a face goes across the beds: on one that lies along them there is nothing to split.)
			float across = clamp(finer / pixel, 0.0, 1.0);
			float line = 0.07 + pixel * 12.0;
			float split = (1.0 - smoothstep(0.0, line, abs(here - 0.5 - 0.3 * own + 0.05 * chips.x))) * 0.1 / line * smoothstep(-0.05, 0.45, lumps.x + 0.8 * broad.x) * mid * smoothstep(0.35, 0.8, across);
			colour *= 1.0 - 0.5 * split + 0.13 * chips.x * chippy + (0.07 * leaves + 0.08 * fine.x) * close;
			rises = 0.042 * mid * vec2(dot(lumps.yzw, right), dot(lumps.yzw, up));
			rises += 0.011 * flaky * sign(flakes.x) * vec2(dot(flakes.yzw, vec3(5.0 * right.x, 21.0 * climbs.x, 5.0 * right.z)), dot(flakes.yzw, vec3(5.0 * up.x, 21.0 * climbs.y, 5.0 * up.z)));
			rises += 0.0045 * chippy * sign(chips.x) * vec2(dot(chips.yzw, vec3(14.0 * right.x, 52.0 * climbs.x, 14.0 * right.z)), dot(chips.yzw, vec3(14.0 * up.x, 52.0 * climbs.y, 14.0 * up.z)));
		} else {
			// Granite: dark flecks and pale ones, in two grids so that neither shows.
			colour *= 1.0 + 0.1 * broad.x + 0.07 * lumps.x * mid;
			float crystals = 1.0 - smoothstep(0.002, 0.009, pixel);
			float fleck = rockNoise(q * 190.0).x + rockNoise(rockTurn * q * 277.0).x;
			// (Of one dark mineral: on a dark stone they show less.)
			colour = mix(colour, vec3(0.2, 0.2, 0.19), 0.45 * smoothstep(0.3, 1.0, fleck) * crystals);
			colour *= 1.0 + 0.16 * smoothstep(0.2, 0.9, -fleck) * crystals;
			// Lichen, in rounds.
			vec4 spots = rockNoise(q * 9.0 + 53.0);
			colour = mix(colour, vec3(0.52, 0.52, 0.47), 0.2 * smoothstep(0.34, 0.6, spots.x + 0.3 * fine.x) * mid);
			vec3 slope = (0.081 * fine.yzw + 0.085 * rockNoise(q * 71.0).yzw * (1.0 - smoothstep(0.003, 0.008, pixel))) * close + 0.035 * lumps.yzw * mid;
			rises = vec2(dot(slope, right), dot(slope, up));
		}
	} else if (${is("wood", "woodUp")}) {
		// Grain along its length: x, or up.
		vec2 g = ${is("wood")} ? vec2(p.x, p.y + p.z * 1.3) : vec2(p.y, p.x + p.z * 1.3);
		// (What is finer than the picture there fades, first where the face turns away.)
		float across = ${is("wood")} ? abs(right.y + right.z * 1.3) + abs(up.y + up.z * 1.3) : abs(right.x + right.z * 1.3) + abs(up.x + up.z * 1.3);
		float seen = 1.0 - smoothstep(0.25, 0.7, across * 210.0);
		float lines = rockNoise(vec3(g.x * 3.0, g.y * 210.0, bed.y)).x * seen;
		float broad = rockNoise(vec3(g.x * 1.6, g.y * 38.0, bed.y + 4.0)).x;
		colour *= 1.0 + 0.16 * broad * mid + 0.2 * lines;
		high = 0.0007 * lines;
		gloss = 0.08;
	} else if (${is("leaf")} && !fish) {
		// Straw and twigs, bound about an upright line: strands that run down from it.
		float round_ = atan(p.z, p.x);
		float out_ = length(p.xz);
		vec2 r = vec2(cos(round_), sin(round_)) * STRANDS;
		// (They crowd together towards the line: what is finer than the picture there fades.)
		float turns = length(vec2(p.x * right.z - p.z * right.x, p.x * up.z - p.z * up.x)) / max(out_ * out_, 1e-6);
		vec3 seen = 1.0 - smoothstep(vec3(0.3), vec3(0.8), turns * STRANDS * vec3(1.0, 2.7, 7.0));
		float along = p.y - out_;
		float bunch = rockNoise(vec3(r, along * 2.0 + bed.y)).x * seen.x;
		float strands = rockNoise(vec3(r * 2.7, along * 4.0 + bed.y)).x * seen.y;
		float thin = rockNoise(vec3(r * 7.0, along * 9.0 + bed.y)).x * seen.z;
		// (Seen from above one looks on the cut ends of them.)
		float ends = smoothstep(0.6, 0.9, n.y) * mid;
		colour *= 1.0 + (0.3 * bunch + 0.42 * strands + 0.42 * thin) * (1.0 - ends) + 0.5 * ends * rockNoise(p * 210.0).x;
		high = (0.003 * bunch + 0.002 * strands + 0.001 * thin) * (1.0 - ends);
	} else if (${is("cloth")} && paint.a > 0.5) {
		// Rushes from side to side, each over one cord and under the next.
		vec2 at = vec2(p.x * 62.0, p.z * 150.0);
		float row = floor(at.y);
		float over = sin(3.14159265 * (at.x + mod(row, 2.0)));
		float gap = smoothstep(0.32, 0.5, abs(fract(at.y) - 0.5));
		float hairs = rockNoise(vec3(p.x * 40.0, p.z * 520.0, row)).x;
		colour *= 1.0 + (0.12 * over - 0.34 * gap + 0.1 * hairs) * close + 0.07 * rockNoise(vec3(p.xz * 22.0, 2.0)).x * mid;
		high = (0.0006 * over - 0.0009 * gap) * close;
	} else if (${is("cloth")}) {
		// Rope, wound or coiled about an upright line: its strands go aslant, more of them to a wider round. Lying flat it
		// is one long coil, whose rounds one tells apart.
		float out_ = length(p.xz);
		float round_ = atan(p.z, p.x);
		float lies = smoothstep(0.6, 0.85, n.y);
		float rounds = out_ * 45.0 - lies * round_ / 6.2831853;
		float strands = sin(round_ * (8.0 + 5.0 * floor(rounds)) + p.y * 330.0 * (1.0 - lies) + out_ * mix(160.0, 420.0, lies));
		// (Each round ends before the next one starts.)
		float lane = abs(fract(rounds) - 0.5);
		strands *= smoothstep(0.5, 0.4, lane);
		float hairs = rockNoise(p * 320.0).x;
		colour *= 1.0 + (0.17 * strands + 0.12 * hairs) * close;
		colour *= 1.0 - 0.45 * lies * smoothstep(0.3, 0.5, lane) * mid;
		high = (0.001 * strands - 0.004 * lies * lane * lane) * close;
	} else if (${is("glass")}) {
		// A pane of openwork: bars 2 mm wide every 9 mm, and behind them the dark of the thing's inside.
		vec3 out_ = cross(right, up);
		vec2 at = vec2(dot(p, normalize(vec3(out_.z, 0.0, -out_.x) + vec3(1e-9))), p.y) / 0.009;
		vec2 off = abs(fract(at) - 0.5);
		vec2 bars = smoothstep(vec2(0.38) - pixel * 60.0, vec2(0.4) + pixel * 60.0, off);
		float bar = mix(0.4, max(bars.x, bars.y), 1.0 - smoothstep(0.002, 0.005, pixel));
		colour = mix(colour * 0.12, colour, bar);
		gloss = 0.3 * bar;
		glow = 1.0 - bar;
	} else if (${is("metal")}) {
		// Bronze gone dark, green where water stands.
		vec4 patches = rockNoise(q * 21.0);
		colour *= 1.0 + 0.16 * patches.x * mid;
		colour = mix(colour, vec3(0.34, 0.42, 0.38), 0.45 * smoothstep(0.15, 0.6, patches.x + 0.4 * (0.75 - open)) * mid);
		gloss = 0.35;
	} else if (${is("paint")}) {
		// Smoked tile: grey with a dull silver sheen, paler in clouds.
		vec4 clouds = rockNoise(q * 11.0);
		colour *= 1.0 + 0.13 * clouds.x * mid + 0.06 * rockNoise(q * 60.0).x * close;
		gloss = 0.25;
		moss = 0.08;
	} else if (${is("plastic")}) {
		// A fish's skin: scales in rows, each over the next one's edge; none on its head.
		vec2 at = vec2(p.z * 62.0, atan(p.x, p.y - 0.115) * 5.1);
		at.y += 0.5 * mod(floor(at.x), 2.0);
		vec2 in_ = vec2(fract(at.x), fract(at.y) - 0.5);
		float edge = smoothstep(0.16, 0.0, abs(length(vec2(in_.x, in_.y * 1.3)) - 0.62)) * (1.0 - smoothstep(0.2, 0.215, p.z)) * close;
		colour *= 1.0 - 0.17 * edge;
		// Its gills close behind the head in a curve.
		colour *= 1.0 - 0.3 * smoothstep(0.0025, 0.0, abs(p.z - 0.205 - 7.0 * (p.y - 0.118) * (p.y - 0.118))) * smoothstep(0.045, 0.02, abs(p.y - 0.118)) * close;
		high = -0.0006 * edge;
		gloss = 0.4;
	}
	return Made(colour, reliefNormal(n, dFdx(vWorld), dFdy(vWorld), rises.x + dFdx(high), rises.y + dFdy(high), 1.0), gloss, moss, open, q, glow);
}
`;
