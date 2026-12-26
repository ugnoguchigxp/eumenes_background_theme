/**
 * A stage along a way, for whoever goes a long way on foot: twenty-four metres of it along x, with places in a row by its
 * one edge, a lane past them all, and a lens before, behind and beside whoever goes there.
 */
import type { StagePlan } from "../play";
import { lane } from "./lane";

type Shots = StagePlan["shots"];
/**
 * Where along the way the places are, by what they are called after the way: a pair at either end and one in its middle, and
 * two metres before two of these, for whoever talks with them from there, a place by itself.
 */
const PLACES = {
	start: -12,
	"start-beside": -11.05,
	quarter: -6,
	middle: -0.5,
	"middle-beside": 0.45,
	"middle-across": 2.6,
	further: 6,
	"end-across": 8.9,
	"end-beside": 11.05,
	end: 12,
} as const;
/** Metres from a place to the spot before it. */
const BEFORE = 0.6;
/** Metres from the way's middle to where all of it is looked along from, and to a lens near one of its pairs. */
const [ALL, PAIR] = [17.6, 2.9];
/** Half of how high the picture of a pair is where they stand: down to their hips. */
const HALF = 1.2;

export type LongWay = Pick<StagePlan, "version" | "means"> & {
	/** What its places are called after, and what it is, as it is told to whoever writes. */
	called: string;
	way: string;
	/** The side of the way that it is looked at from: that of +z, or of -z. */
	side: 1 | -1;
	/** Metres from the way's middle to those who stand by it, on the side away from who watches, and to the lane past them. */
	row: number;
	lane: number;
	/** How far off its middle a lens may be, and how high one that sees all of it from above. */
	out: number;
	over: number;
	/** Where its middle lies at each x, if it bends. */
	bends?: (x: number) => number;
};

const cm = (it: number) => Math.round(it * 100) / 100;

export function longWay({
	version,
	means,
	called,
	way,
	side,
	row,
	lane: past,
	out,
	over,
	bends,
}: LongWay): StagePlan {
	const at = (x: number, off: number) =>
		[x, cm((bends?.(x) ?? 0) + side * off)] as const;
	const told: Record<keyof typeof PLACES, string> = {
		start: `Where ${way} begins`,
		"start-beside": `There too, within reach of whoever is at \`${called}-start\``,
		quarter: `Six metres on from \`${called}-start\``,
		middle: `Half way along ${way}`,
		"middle-beside": `There too, within reach of whoever is at \`${called}-middle\``,
		"middle-across": `Two metres on from \`${called}-middle-beside\`, to talk with whoever is there from`,
		further: `Six metres on from \`${called}-middle\``,
		"end-across": `Two metres before \`${called}-end-beside\`, to talk with whoever is there from`,
		"end-beside": `Within reach of whoever is at \`${called}-end\``,
		end: `Where ${way} ends, twenty-four metres on from \`${called}-start\``,
	};
	const marks = Object.fromEntries(
		Object.entries(PLACES).map(([name, x]) => [
			`${called}-${name}`,
			{
				means: told[name as keyof typeof PLACES],
				at: at(x, -row),
				spot: at(x, BEFORE - row),
				open: true as const,
			},
		]),
	);
	const eye = (x: number, off: number, up: number): Shots["wide"]["eye"] => {
		const [, z] = at(x, off);
		return [x, up, z];
	};
	/** A pair from near, by a lens on the inner side of them. */
	const pair = (x: number, inwards: number) => ({
		eye: eye(x + inwards * PAIR, out, 1.5),
		to: eye(x, -row, 1.15),
		fov: cm((Math.atan(HALF / Math.hypot(PAIR, out + row)) * 360) / Math.PI),
	});
	return {
		version,
		means,
		marks,
		ways: lane(marks, bends ? (x) => at(x, -past)[1] : -side * past),
		reach: ["start", "middle", "end"].map(
			(it) => [`${called}-${it}`, `${called}-${it}-beside`] as const,
		),
		streams: {},
		around: true,
		roam: {
			walls: [-1, 1].flatMap((edge) =>
				[-19, -12, -6, 0, 6, 12, 19].map((x) =>
					at(edge * x, edge < 0 ? out + 0.5 : -past - 0.9),
				),
			),
			stands: [],
		},
		shots: {
			wide: {
				means: `All along ${way}, from where it begins: whoever goes towards its end goes away from one`,
				eye: eye(-ALL, out / 2, 2.2),
				to: eye(-4, 0, 1),
				fov: 40,
			},
			medium: {
				means: `Close to those half way along ${way}`,
				...pair(0, 1),
			},
			[`from-the-${called}-end`]: {
				means: `All along ${way}, from where it ends: whoever goes towards its end comes towards one`,
				eye: eye(ALL, out / 2, 1.8),
				to: eye(4, 0, 1.1),
				fov: 40,
			},
			[`at-the-${called}-start`]: {
				means: `Close to those where ${way} begins`,
				...pair(-11.5, 1),
			},
			[`at-the-${called}-end`]: {
				means: `Close to those where ${way} ends`,
				...pair(11.5, -1),
			},
			// (Whoever talks with a pair from before it is seen from beside that pair: not from behind them, past their heads.)
			[`facing-the-${called}-middle`]: {
				means: `Close to whoever is at \`${called}-middle-across\`, as those half way along see them`,
				...pair(PLACES["middle-across"], -1),
			},
			[`facing-the-${called}-end`]: {
				means: `Close to whoever is at \`${called}-end-across\`, as those at the end see them`,
				...pair(PLACES["end-across"], 1),
			},
			above: {
				means: "All the marks from high up: who is where",
				eye: eye(-ALL - 3.4, out / 3, over),
				to: eye(-5, 0, 0),
				fov: 42,
			},
		},
		opening: "wide",
	};
}
