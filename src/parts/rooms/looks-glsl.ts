/**
 * What shows of a floor, a wall or a ceiling from across a room: `laid(colour, look, up)` gives the colour of a place, for
 * the looks of ./kinds.ts. It goes by where the place lies on its stuff (`vOn`, millimetres), and wants what
 * ../household/skin-glsl.ts brings: `vOn`, `skinPixel`, `seen` and `noiseOf`.
 */
import { laidLooks } from "./kinds";

const { planks, herring, slabs, checks, brick, stripes, pavers } = laidLooks;
const { stars, paint, boards, stone, tiles, tatami } = laidLooks;
const { ribs, blocks, cast } = laidLooks;

export const laidGlsl = /* glsl */ `
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
/** Millimetres to the nearest edge of a field of that size, each way. */
vec2 toEdge(vec2 at, vec2 size) { vec2 in_ = fract(at / size); return min(in_, 1.0 - in_) * size; }
/** Blocks of one by five, laid to and fro. */
vec3 herring_(vec3 colour, vec2 on, float fine) {
	const float W = 90.0;
	vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * on / W;
	vec2 cell = floor(p);
	float k = mod(cell.x - cell.y, 10.0);
	bool lies = k < 5.0;
	float at = lies ? k : k - 5.0;
	vec2 first = lies ? vec2(cell.x - at, cell.y) : vec2(cell.x, cell.y - (4.0 - at));
	vec2 in_ = p - first;
	vec2 size = lies ? vec2(5.0, 1.0) : vec2(1.0, 5.0);
	vec2 off = min(in_, size - in_) * W;
	float joint = 1.0 - smoothstep(0.5, 0.6 + 1.2 * fine, min(off.x, off.y));
	float own = hash2(first);
	vec2 run = lies ? p : p.yx;
	float grain = noiseOf(vec3(run.x * W * 0.06, own * 900.0, run.y * W), 14.0, 3, 0.6);
	return colour * mix(0.8, 1.2, own) * mix(0.82, 1.18, grain) * (1.0 - 0.45 * joint * seen(10.0));
}
/** Mats of one by two, laid round one another, bound with dark cloth along their long sides. */
vec3 tatami_(vec3 colour, vec2 on, float fine) {
	const float M = 910.0;
	vec2 p = on / M, cell = floor(p / 3.0) * 3.0, q = p - cell;
	vec2 first = vec2(1.0), size = vec2(1.0);
	if (q.y < 1.0 && q.x < 2.0) { first = vec2(0.0); size = vec2(2.0, 1.0); }
	else if (q.x >= 2.0 && q.y < 2.0) { first = vec2(2.0, 0.0); size = vec2(1.0, 2.0); }
	else if (q.y >= 2.0 && q.x >= 1.0) { first = vec2(1.0, 2.0); size = vec2(2.0, 1.0); }
	else if (q.x < 1.0 && q.y >= 1.0) { first = vec2(0.0, 1.0); size = vec2(1.0, 2.0); }
	vec2 in_ = q - first, off = min(in_, size - in_) * M;
	bool wide = size.x > size.y;
	float hem = wide ? off.y : off.x;
	float reed = noiseOf(vec3(wide ? on.y : on.x, 0.0, (wide ? on.x : on.y) * 0.04), 5.0, 2, 0.6);
	vec3 mat_ = colour * mix(0.93, 1.05, hash2(cell + first)) * mix(0.9, 1.08, mix(0.5, reed, seen(5.0)));
	if (size.x != size.y) mat_ = mix(mat_, vec3(0.05, 0.065, 0.055), 1.0 - smoothstep(26.0 - fine, 26.0 + fine, hem));
	return mat_ * (1.0 - 0.4 * (1.0 - smoothstep(0.8, 1.0 + 1.2 * fine, min(off.x, off.y))));
}
/** Tiles that are stars of eight points, with crosses between them. */
vec3 stars_(vec3 colour, vec2 on, float fine, float size) {
	vec2 cell = floor(on / size), p = abs(fract(on / size) - 0.5);
	// (How far out of the two squares that a star is made of.)
	float out_ = min(max(p.x, p.y) - 0.3536, (p.x + p.y) * 0.7071 - 0.3536) * size;
	float own = hash2(cell);
	vec3 glazes = mod(cell.x + cell.y, 2.0) < 0.5 ? vec3(0.062, 0.115, 0.165) : mix(vec3(0.115, 0.185, 0.14), vec3(0.36, 0.23, 0.11), step(0.5, hash2(cell + 7.0)));
	vec3 tile = mix(glazes * mix(0.85, 1.15, own), colour, smoothstep(-0.5 * fine, 0.5 * fine, out_));
	// (Within a star lies a smaller one.)
	float in_ = min(max(p.x, p.y) - 0.15, (p.x + p.y) * 0.7071 - 0.15) * size;
	tile = mix(colour * 0.95, tile, smoothstep(-0.5 * fine, 0.5 * fine, in_));
	float joint = 1.0 - smoothstep(0.8, 1.0 + fine, min(abs(out_), abs(in_)));
	return mix(tile, vec3(0.42, 0.38, 0.31), joint * 0.7 * seen(6.0)) * mix(0.94, 1.05, noiseOf(vec3(on, 0.0), 60.0, 2, 0.6));
}
vec3 laid(vec3 colour, int look, float up) {
	vec2 on = vOn.xy;
	float fine = max(1.0, skinPixel);
	if (look == ${paint}) return colour * mix(0.97, 1.03, noiseOf(vec3(on, 0.0), 380.0, 2, 0.55));
	if (look == ${planks}) {
		vec2 size = vec2(1300.0, 128.0);
		float row = floor(on.y / size.y);
		vec2 at = vec2(on.x + fract(row * 0.381966) * size.x, on.y);
		vec2 off = toEdge(at, size);
		float own = hash2(vec2(row, floor(at.x / size.x)));
		float joint = 1.0 - smoothstep(0.6, 0.6 + 1.2 * fine, min(off.x, off.y));
		float grain = noiseOf(vec3(on.x * 0.05, own * 900.0, on.y), 16.0, 3, 0.6);
		return colour * mix(0.78, 1.18, own) * mix(0.78, 1.2, grain) * (1.0 - 0.5 * joint * seen(12.0));
	}
	if (look == ${herring}) return herring_(colour, on, fine);
	if (look == ${tatami}) return tatami_(colour, on, fine);
	if (look == ${stars}) return stars_(colour, on, fine, abs(up) > 0.5 ? 300.0 : 150.0);
	if (look == ${slabs}) {
		vec2 off = toEdge(on + 1200.0, vec2(2400.0));
		float joint = 1.0 - smoothstep(2.0, 3.0 + 1.2 * fine, min(off.x, off.y));
		vec3 at = vec3(on, 0.0);
		float stain = noiseOf(at, 900.0, 3, 0.55);
		return colour * mix(0.8, 1.14, stain) * mix(0.96, 1.04, noiseOf(at, 24.0, 2, 0.6)) * (1.0 - 0.4 * joint);
	}
	if (look == ${checks}) {
		vec2 off = toEdge(on, vec2(330.0)), c = floor(on / 330.0);
		float joint = 1.0 - smoothstep(1.0, 1.2 + fine, min(off.x, off.y));
		return mix(colour, vec3(0.045, 0.05, 0.052), mod(c.x + c.y, 2.0)) * mix(0.92, 1.06, noiseOf(vec3(on, 0.0), 160.0, 2, 0.6)) * (1.0 - 0.3 * joint);
	}
	if (look == ${pavers}) {
		vec2 size = vec2(400.0), off = toEdge(on, size);
		float joint = 1.0 - smoothstep(1.6, 2.4 + fine, min(off.x, off.y));
		return colour * mix(0.86, 1.12, hash2(floor(on / size))) * mix(0.9, 1.08, noiseOf(vec3(on, 0.0), 90.0, 3, 0.6)) * (1.0 - 0.45 * joint);
	}
	if (look == ${brick}) {
		vec2 cell = vec2(215.0, 75.0);
		vec2 at = on + vec2(0.5 * cell.x * mod(floor(on.y / cell.y), 2.0), 0.0);
		vec2 off = toEdge(at, cell);
		float joint = 1.0 - smoothstep(4.0, 5.5 + fine, min(off.x, off.y));
		vec3 one = colour * mix(0.72, 1.24, hash2(floor(at / cell))) * mix(0.86, 1.12, noiseOf(vec3(on, 0.0), 40.0, 2, 0.6));
		return mix(one, vec3(0.42, 0.39, 0.35), joint * 0.85);
	}
	if (look == ${stripes}) {
		float s = abs(fract(on.x / 110.0) - 0.5) * 110.0;
		float band = smoothstep(26.0 - fine, 26.0 + fine, s);
		return colour * mix(1.0, 1.16, band * seen(60.0)) * mix(0.97, 1.03, noiseOf(vec3(on, 0.0), 380.0, 2, 0.55));
	}
	if (look == ${boards}) {
		float x = on.x / 140.0, own = hash2(vec2(floor(x), 3.0));
		float off = min(fract(x), 1.0 - fract(x)) * 140.0;
		return colour * mix(0.9, 1.06, own) * (1.0 - 0.5 * (1.0 - smoothstep(1.6, 2.2 + 1.2 * fine, off))) * mix(0.92, 1.07, noiseOf(vec3(on.x, on.y * 0.05, own * 700.0), 18.0, 2, 0.6));
	}
	if (look == ${tiles}) {
		vec2 cell = vec2(150.0, 75.0);
		vec2 at = on + vec2(0.5 * cell.x * mod(floor(on.y / cell.y), 2.0), 0.0);
		vec2 off = toEdge(at, cell);
		return colour * mix(0.93, 1.04, hash2(floor(at / cell))) * (1.0 - 0.3 * (1.0 - smoothstep(1.0, 1.2 + fine, min(off.x, off.y))));
	}
	if (look == ${ribs}) {
		// (Under a roof they are twice as far apart, and lie across what bears them.)
		bool over = abs(up) > 0.5;
		float each = over ? 300.0 : 150.0;
		float x = over ? on.y : on.x;
		float p = fract(x / each), soft_ = fine / each;
		// A rib that stands out, with a side that is lit and one in shade, and its shadow beside it.
		float rib = smoothstep(0.30 - soft_, 0.36 + soft_, p) * (1.0 - smoothstep(0.64 - soft_, 0.70 + soft_, p));
		float lit_ = smoothstep(0.26 - soft_, 0.32, p) * (1.0 - smoothstep(0.32, 0.38 + soft_, p));
		float dark_ = smoothstep(0.62 - soft_, 0.68, p) * (1.0 - smoothstep(0.70, 0.84 + soft_, p));
		float much = seen(each * 0.35);
		vec3 sheet = colour * mix(0.96, 1.04, noiseOf(vec3(on, 0.0), 700.0, 2, 0.55));
		sheet *= 1.0 + much * (0.05 * rib + 0.10 * lit_ - 0.30 * dark_);
		// (One sheet laps over the next.)
		float lap = min(fract(x / 900.0), 1.0 - fract(x / 900.0)) * 900.0;
		return sheet * (1.0 - 0.22 * (1.0 - smoothstep(1.0, 1.6 + fine, lap)) * seen(6.0));
	}
	if (look == ${blocks}) {
		vec2 cell = vec2(400.0, 200.0);
		vec2 at = on + vec2(0.5 * cell.x * mod(floor(on.y / cell.y), 2.0), 0.0);
		vec2 off = toEdge(at, cell);
		float joint = 1.0 - smoothstep(4.0, 5.5 + fine, min(off.x, off.y));
		vec3 one = colour * mix(0.9, 1.08, hash2(floor(at / cell))) * mix(0.9, 1.08, noiseOf(vec3(on, 0.0), 22.0, 3, 0.65));
		return one * mix(1.0, 0.74, joint);
	}
	if (look == ${cast}) {
		// Boards of 0.9 by 1.8 m, with the dimples of six ties in each.
		vec2 size = vec2(1800.0, 900.0), off = toEdge(on, size);
		float joint = 1.0 - smoothstep(1.4, 2.4 + fine, min(off.x, off.y));
		vec2 tie = (fract(on / vec2(600.0, 450.0)) - 0.5) * vec2(600.0, 450.0);
		float hole = 1.0 - smoothstep(12.0 - fine, 14.0 + fine, length(tie));
		float cloud = noiseOf(vec3(on, 0.0), 620.0, 3, 0.55);
		vec3 one = colour * mix(0.94, 1.05, hash2(floor(on / size))) * mix(0.82, 1.14, cloud) * mix(0.96, 1.04, noiseOf(vec3(on, 0.0), 18.0, 2, 0.6));
		return one * (1.0 - 0.32 * joint) * (1.0 - 0.4 * hole * seen(24.0));
	}
	if (look == ${stone}) {
		// Blocks in courses, each course as long as it likes.
		float row = floor(on.y / 290.0), long_ = mix(420.0, 640.0, hash2(vec2(row, 5.0)));
		vec2 at = vec2(on.x / long_ + hash2(vec2(row, 1.0)), on.y / 290.0);
		vec2 off = min(fract(at), 1.0 - fract(at)) * vec2(long_, 290.0);
		off += 5.0 * (noiseOf(vec3(on, 0.0), 60.0, 2, 0.5) - 0.5);
		float joint = 1.0 - smoothstep(3.5, 6.0 + fine, min(off.x, off.y));
		vec3 block = colour * mix(0.84, 1.14, hash2(floor(at))) * mix(0.84, 1.14, noiseOf(vec3(on, row * 77.0), 120.0, 3, 0.6));
		return mix(block, colour * 0.72, joint * 0.7);
	}
	return colour;
}
`;
