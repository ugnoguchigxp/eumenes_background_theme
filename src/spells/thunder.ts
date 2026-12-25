import { bolt, type Streak } from "../algorithms/bolt";
import { randomOf } from "../algorithms/random";
import {
	add,
	anyway,
	mix,
	scale,
	smooth,
	sub,
	unit,
} from "../algorithms/vector";
import { DoubleSide } from "three";
import { spell } from "./kit/spell";
import { geometryOf, order } from "./kit/tools";
import { plans } from "./plans";

/** Seconds after it lands from which it takes another way; it only grows fainter meanwhile, and does not flash again. */
const WAYS = [0, 0.09, 0.22] as const;
const GONE = 0.55;
/** Metres that the bright line itself is wide, and one that plays about the hand. */
const WIDE = { bolt: 0.016, small: 0.005 };
/** How many of those there are, and how often in a second others come. */
const SMALL = { many: 6, often: 9 };

/** Ribbons along the lines that are turned to the eye. */
function ribbons(streaks: readonly Streak[]) {
	const [position, way, side, index] = [[], [], [], []] as number[][] as [
		number[],
		number[],
		number[],
		number[],
	];
	for (const { line, thick, ends } of streaks) {
		const first = position.length / 3;
		line.forEach((p, i) => {
			const along = unit(sub(line[i + 1] ?? p, line[i - 1] ?? p));
			const much = mix(thick, ends, i / (line.length - 1));
			for (const s of [-1, 1]) {
				position.push(...p);
				way.push(...along);
				side.push(s, much);
			}
			if (!i) return;
			const a = first + (i - 1) * 2;
			index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
		});
	}
	return geometryOf(position, index, { aWay: [3, way], aSide: [2, side] });
}

const vertex = /* glsl */ `
attribute vec3 aWay;
attribute vec2 aSide;
uniform float uWide;
varying float vSide;
varying float vThick;
void main() {
	vSide = aSide.x;
	vThick = aSide.y;
	vec4 seen = viewMatrix * vec4(position, 1.0);
	vec2 way = (mat3(viewMatrix) * aWay).xy;
	seen.xy += normalize(vec2(-way.y, way.x) + 1e-5) * aSide.x * uWide * (0.25 + 0.75 * aSide.y) * 11.0;
	gl_Position = projectionMatrix * seen;
}
`;
const fragment = /* glsl */ `
varying float vSide;
varying float vThick;
uniform float uMuch;
void main() {
	float off = abs(vSide);
	float line = smoothstep(0.13, 0.05, off);
	float round_ = exp(-off * 5.0) * (1.0 - off);
	vec3 colour = vec3(0.97, 0.97, 1.0) * line * 1.25 + vec3(0.40, 0.45, 0.76) * round_ * 0.7;
	gl_FragColor = vec4(colour, max(line, 0.55 * round_)) * uMuch * (0.35 + 0.65 * vThick);
}
`;

export const thunder = spell(plans.thunder, (tools) => {
	const { asked, size, from, to, seed, chance } = tools;
	/** Some lines, and how bright they are now: 0 to 1. */
	const put = (
		streaks: readonly Streak[],
		wide: number,
		much: Parameters<typeof tools.mesh>[1]["shown"] extends (
			now: infer N,
		) => boolean
			? (now: N) => number
			: never,
	) => {
		const uMuch = { value: 0 };
		tools.mesh(ribbons(streaks), {
			uniforms: { uMuch, uWide: { value: wide * size } },
			vertex,
			fragment,
			at: order.bits,
			more: { side: DoubleSide },
			shown: (now) => much(now) > 0.03,
		});
		tools.each((now) => {
			uMuch.value = much(now);
		});
	};
	const left = (after: number) =>
		after > 0 ? 1 - smooth(0.08, GONE, after) : 0;
	WAYS.forEach((begins, k) => {
		const ends = WAYS[k + 1] ?? GONE;
		put(
			bolt({ from, to, branches: 12 * asked.forks }, seed * 8 + k),
			WIDE.bolt,
			({ after }) => (after > begins && after <= ends ? left(after) : 0),
		);
	});
	// While it gathers, small ones play about the hand by turns.
	for (let i = 0; i < SMALL.many; i++) {
		const end = add(from, anyway(chance), 0.1 * size);
		put(
			bolt({ from, to: end, branches: 0, rough: 0.35 }, seed * 8 + 100 + i),
			WIDE.small,
			({ second, gather, after }) => {
				const turn = Math.floor(second * SMALL.often + i * 0.37);
				// (One of them is always there.)
				const plays =
					Math.floor(second * SMALL.often) % SMALL.many === i ||
					randomOf(seed, turn, i)() < 0.45 * gather;
				return after <= 0 && gather > 0.1 && plays ? 0.8 : 0;
			},
		);
	}
	tools.bits({
		many: 50,
		since: ({ after }) => after,
		from: to,
		aside: 3 * size,
		up: 2.4 * size,
		falls: 7,
		wide: 0.011,
		lasts: 0.8,
		colour: [0.86, 0.9, 1],
		glows: 1,
	});
	tools.stain(
		[0.03, 0.028, 0.03],
		0.7 * size,
		({ after }) => ({
			much: 0.6 * smooth(0, 0.1, after) * (1 - smooth(0.8, 1.4, after)),
			wide: 0.5 * size,
		}),
		"much = smoothstep(wide, wide * 0.1, length(on) + 0.4 * (vFbm(vec3(on * 7.0, 1.0)) - 0.5));",
	);
	tools.gives(({ gather, after, at }) => {
		const flash = left(after) * size;
		return {
			at: after > 0 ? add(to, [0, 0.3, 0]) : at,
			colour: scale(
				[0.8, 0.88, 1.08],
				after > 0 ? 0.75 * flash : 0.16 * gather,
			),
			// (By day, too, it is the brightest there: to the eye all else is darker then.)
			dark: 0.4 * Math.min(1, flash),
		};
	});
});
