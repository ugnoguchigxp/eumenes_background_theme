/** The fronts of computers: drives that discs go into, what they are switched on with, and holes for air. */
import { block, post, raised } from "../../algorithms/solid";
import { clamp } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { DEEP, fan, vents } from "./fans";
import { type Heap, patch, ringOf, roundOf, sheet } from "./heap";
import { moved } from "./soft";
import { shineOf, type Shine } from "./shine";

/** Where a front is: how wide it is, from where to where up, and how far ahead the case ends and the front does. */
export type Front = {
	wide: number;
	low: number;
	high: number;
	from: number;
	to: number;
	stuff: StuffName;
	/** What is pressed on it. */
	other: StuffName;
	on: boolean;
};
const TALL = 0.0415;
const BROAD = 0.146;

/** Something small that shines, if it is on. */
export const led = (
	into: Heap,
	on: boolean,
	stuff: StuffName,
	x: number,
	y: number,
	far: number,
	wide = 0.005,
	high = 0.0025,
) =>
	patch(
		into.of(on ? stuff : "graphite", on ? `led-${stuff}` : "graphite"),
		[x - wide / 2, y - high / 2],
		[x + wide / 2, y + high / 2],
		far,
	);

/** A drive for discs so large that they bend: a slot across a black face, and the lever that shuts it. */
export function floppy(
	into: Heap,
	{ to, on }: Pick<Front, "to" | "on">,
	x: number,
	y: number,
	wide: number,
) {
	block(
		into.of("dark-plastic"),
		[x - wide / 2, y - TALL / 2, to - 0.002],
		[x + wide / 2, y + TALL / 2, to + 0.0035],
		0.001,
		["-z"],
	);
	const far = to + 0.0038;
	patch(
		into.of("well"),
		[x - wide * 0.45, y - 0.002],
		[x + wide * 0.45, y + 0.0025],
		far,
	);
	block(
		into.of("graphite"),
		[x - 0.013, y - 0.0075, to + 0.003],
		[x + 0.013, y + 0.009, to + 0.011],
		0.0015,
		["-z"],
	);
	led(into, on, "lit-red", x - wide * 0.4, y - 0.012, far);
}
/** One for small stiff ones. */
function small(into: Heap, { to, on, other }: Front, x: number, y: number) {
	const far = to + 0.0004;
	patch(into.of(other), [x - 0.05, y - 0.0125], [x + 0.05, y + 0.0125], far);
	patch(
		into.of("well"),
		[x - 0.046, y + 0.001],
		[x + 0.046, y + 0.005],
		far + 0.0003,
	);
	patch(
		into.of("well"),
		[x - 0.012, y - 0.004],
		[x + 0.012, y + 0.0095],
		far + 0.0003,
	);
	block(
		into.of(other),
		[x + 0.03, y - 0.0095, to],
		[x + 0.043, y - 0.004, to + 0.003],
		0.0006,
		["-z"],
	);
	led(into, on, "lit-green", x - 0.038, y - 0.0065, far + 0.0003);
}
/** One for discs that light reads: a tray, and the button that sends it out. */
function tray(
	into: Heap,
	{ to, on, stuff, other }: Front,
	x: number,
	y: number,
	wide: number,
	slim: boolean,
) {
	const tall = slim ? 0.016 : TALL;
	block(
		into.of(stuff),
		[x - wide / 2, y - tall / 2, to - 0.002],
		[x + wide / 2, y + tall / 2, to + 0.002],
		0.0008,
		["-z"],
	);
	const far = to + 0.0023;
	const up = slim ? 0 : TALL * 0.16;
	const well = into.of("well");
	for (const side of [-1, 1])
		patch(
			well,
			[x - wide * 0.46, y + up + side * tall * 0.24 - 0.0005],
			[x + wide * 0.46, y + up + side * tall * 0.24 + 0.0005],
			far,
		);
	const low = slim ? y : y - TALL * 0.3;
	block(
		into.of(other),
		[x + wide * 0.36, low - 0.0025, to],
		[x + wide * 0.44, low + 0.0025, to + 0.0036],
		0.0005,
		["-z"],
	);
	led(into, on, "lit-green", x + wide * 0.31, low, far);
	if (!slim) sheet(well, [ringOf([x - wide * 0.42, low], 0.0025, 8)], far);
}

/** Digits as they were on the fronts of the nineties, for how fast it is: each of seven bars. */
const BARS = { 1: "bc", 3: "abgcd", 6: "afgedc" } as const;
function digits(
	into: Heap,
	on: boolean,
	all: readonly (keyof typeof BARS)[],
	x: number,
	y: number,
	tall: number,
	far: number,
) {
	const [half, broad] = [tall * 0.26, tall * 0.13];
	const places = {
		a: [-half, tall / 2 - broad, half, tall / 2],
		g: [-half, -broad / 2, half, broad / 2],
		d: [-half, -tall / 2, half, broad - tall / 2],
		f: [-half - broad * 0.3, 0, broad - half, tall / 2],
		b: [half - broad, 0, half + broad * 0.3, tall / 2],
		e: [-half - broad * 0.3, -tall / 2, broad - half, 0],
		c: [half - broad, -tall / 2, half + broad * 0.3, 0],
	} as const;
	for (const [i, digit] of all.entries())
		for (const bar of BARS[digit]) {
			const [a, b, c, d] = places[bar as keyof typeof places];
			const own = x + (i - (all.length - 1) / 2) * tall * 0.85;
			patch(
				into.of(
					on ? "lit-amber" : "graphite",
					on ? "led-lit-amber" : "graphite",
				),
				[own + a, y + b],
				[own + c, y + d],
				far,
			);
		}
}
/** Places that something is plugged into. */
export const ports = (
	into: Heap,
	x: number,
	y: number,
	many: number,
	far: number,
) => {
	for (let i = 0; i < many; i++) {
		const [a, b] = [0.0065, 0.0028];
		const at = i * 0.019;
		patch(into.of("well"), [x + at - a, y - b], [x + at + a, y + b], far);
		patch(
			into.of("lit-blue", "tongues"),
			[x + at - a * 0.7, y - b * 0.2],
			[x + at + a * 0.7, y + b * 0.35],
			far + 0.0002,
		);
	}
};

/** The slab that a front of plastic is, a little larger than the case behind it. */
const plastic = (
	into: Heap,
	{ wide, low, high, from, to, stuff }: Front,
	bevel: number,
) =>
	block(
		into.of(stuff),
		[-wide / 2 - 0.0012, low - 0.001, from - 0.001],
		[wide / 2 + 0.0012, high, to],
		bevel,
	);

/** Of one that lies flat under its monitor: drives to the right, and on the left its name and holes for air. */
export function lying(into: Heap, front: Front, drives: number) {
	const { wide, low, high, to, on, other } = front;
	plastic(into, front, 0.004);
	const tall = high - low;
	const rows = clamp(Math.floor((tall - 0.02) / (TALL + 0.003)), 1, 2);
	const broad = Math.min(BROAD, (wide - 0.1) / 2);
	const y = (i: number) =>
		high - (tall - rows * (TALL + 0.003)) / 2 - (TALL + 0.003) * (i + 0.5);
	const columns = Math.ceil(clamp(drives, 0, rows * 2) / rows);
	for (let i = 0; i < Math.min(drives, rows * 2); i++) {
		const x =
			wide / 2 - 0.018 - broad / 2 - Math.floor(i / rows) * (broad + 0.006);
		floppy(into, front, x, y(i % rows), broad);
	}
	const right = wide / 2 - 0.018 - columns * (broad + 0.006) - 0.006;
	const left = -wide / 2 + 0.018;
	const far = to + 0.0004;
	const room = right - left;
	patch(
		into.of("steel"),
		[left, high - 0.03],
		[left + Math.min(0.05, room * 0.6), high - 0.018],
		far,
	);
	if (tall > 0.075 && room > 0.03)
		vents(
			into,
			[(left + right) / 2, low + tall * 0.46],
			[room, tall * 0.26],
			far,
			{ each: 0.0075 },
		);
	const foot = low + Math.min(0.018, tall * 0.16);
	block(
		into.of(other),
		[left, foot - 0.007, to - 0.001],
		[left + 0.026, foot + 0.007, to + 0.005],
		0.0015,
		["-z"],
	);
	if (room > 0.075) {
		block(
			into.of("ink-red"),
			[left + 0.036, foot - 0.004, to - 0.001],
			[left + 0.046, foot + 0.004, to + 0.003],
			0.001,
			["-z"],
		);
		led(into, on, "lit-green", left + 0.057, foot, far);
		led(into, on, "lit-amber", left + 0.067, foot, far);
	}
}

/** Of a tower of the nineties: drives and blank covers from its top down, then what is pressed, and holes for air at its foot. */
export function stacked(into: Heap, front: Front, drives: number) {
	const { wide, low, high, to, on, other } = front;
	plastic(into, front, 0.005);
	const broad = Math.min(BROAD, wide - 0.024);
	const step = TALL + 0.0025;
	const tall = high - low;
	const places = clamp(Math.floor((tall * 0.52) / step), 1, 4);
	const far = to + 0.0004;
	const kinds = [
		["tray"],
		["tray", "floppy"],
		["tray", "tray", "floppy"],
	] as const;
	const large = kinds[clamp(drives - 2, 0, 2)]!;
	for (let i = 0; i < places; i++) {
		const y = high - 0.016 - step * (i + 0.5);
		const kind = drives > 0 ? large[i] : undefined;
		if (kind === "tray") tray(into, front, 0, y, broad, false);
		else if (kind === "floppy") floppy(into, front, 0, y, broad);
		else {
			// (A cover over nothing.)
			for (const s of [-1, 1])
				patch(
					into.of(other),
					[-broad / 2, y + (s * TALL) / 2 - 0.0006],
					[broad / 2, y + (s * TALL) / 2 + 0.0006],
					far,
				);
			patch(
				into.of(other),
				[-broad * 0.12, y - 0.004],
				[broad * 0.12, y + 0.004],
				far,
			);
		}
	}
	let y = high - 0.016 - step * places - 0.02;
	if (drives > 1) {
		small(into, front, broad / 2 - 0.054, y);
		y -= 0.022;
	}
	const under = y - 0.02;
	const x = wide / 2;
	const button = into.of(other);
	block(
		button,
		[x - 0.044, under - 0.013, to - 0.001],
		[x - 0.016, under + 0.013, to + 0.005],
		0.002,
		["-z"],
	);
	for (const [i, stuff] of (
		["lit-green", "lit-amber", "lit-red"] as const
	).entries())
		led(
			into,
			on && i < 2,
			stuff,
			x - 0.056,
			under + 0.009 - 0.009 * i,
			far,
			0.007,
			0.003,
		);
	if (wide > 0.15) {
		patch(
			into.of("ink"),
			[-x + 0.018, under - 0.012],
			[-x + 0.056, under + 0.012],
			far,
		);
		digits(into, on, [1, 3, 3], -x + 0.037, under, 0.0135, far + 0.0003);
		for (const up of [-0.008, 0.004])
			block(
				button,
				[-x + 0.064, under + up, to - 0.001],
				[-x + 0.076, under + up + 0.006, to + 0.003],
				0.0008,
				["-z"],
			);
	}
	const rest = under - 0.022 - (low + 0.018);
	if (rest > 0.02)
		vents(into, [0, low + 0.018 + rest / 2], [broad * 0.86, rest], far, {
			each: 0.011,
			stuff: "beige-deep" === other ? "graphite" : "well",
		});
}

/** Of one for the office: a slim drive at its top, places to plug something in, and a grille below. */
export function sober(into: Heap, front: Front, drives: number) {
	const { wide, low, high, to, on, other } = front;
	plastic(into, front, 0.004);
	const far = to + 0.0004;
	const broad = Math.min(0.132, wide - 0.022);
	let y = high - 0.022;
	if (drives > 0) {
		tray(into, front, 0, y, broad, true);
		y -= 0.024;
	}
	if (drives > 1) {
		for (const [x, a] of [
			[-0.03, 0.013],
			[0.012, 0.016],
		] as const)
			patch(into.of("well"), [x - a, y - 0.002], [x + a, y + 0.002], far);
		y -= 0.018;
	}
	sheet(
		into.of(on ? "lit-white" : other, "ring"),
		[
			ringOf([wide / 2 - 0.026, y - 0.006], 0.0105, 20),
			ringOf([wide / 2 - 0.026, y - 0.006], 0.0085, 20),
		],
		far + 0.0002,
	);
	post(
		into.of(other),
		[wide / 2 - 0.026, y - 0.006, to - 0.001],
		[wide / 2 - 0.026, y - 0.006, to + 0.0015],
		[0.016, 0.015],
		{ sides: 16, bevel: 0.0005 },
	);
	ports(into, -wide / 2 + 0.022, y - 0.006, wide > 0.14 ? 4 : 2, far);
	const top = y - 0.034;
	block(
		into.of("alu"),
		[-wide / 2 + 0.002, top, to - 0.001],
		[wide / 2 - 0.002, top + 0.003, to + 0.0008],
		0.0004,
		["-z"],
	);
	sheet(
		into.of("alu"),
		[ringOf([0, top - 0.02], 0.007, 18), ringOf([0, top - 0.02], 0.0052, 18)],
		far,
	);
	const rest = top - 0.04 - (low + 0.02);
	if (rest > 0.03)
		vents(into, [0, low + 0.02 + rest / 2], [broad * 0.9, rest], far, {
			each: 0.0085,
		});
}

/** Of one for those who play: a frame, and in it a net, glass or slats, with fans behind. */
export function airy(
	into: Heap,
	front: Front,
	kind: "mesh" | "glass" | "slats" | "plain",
	fans: number,
	shine: Shine,
) {
	const { wide, low, high, from, to, stuff } = front;
	const [middle, tall] = [(low + high) / 2, high - low];
	const edge = Math.min(0.013, wide * 0.08);
	if (kind === "plain") {
		plastic(into, front, 0.004);
		patch(
			into.of("steel"),
			[-0.012, low + 0.03],
			[0.012, low + 0.034],
			to + 0.0004,
		);
		// (Its air comes in at both sides, through a gap behind the front.)
		block(
			into.of("well"),
			[-wide / 2 - 0.0016, low + 0.02, from - 0.004],
			[wide / 2 + 0.0016, high - 0.02, from + 0.004],
			0,
		);
		return;
	}
	raised(
		into.of(stuff),
		[
			roundOf([0, middle], [wide, tall], 0.006, 2),
			roundOf([0, middle], [wide - 2 * edge, tall - 2 * edge], 0.004, 1),
		],
		[from - 0.001, to],
		{ bevel: 0.002, flush: true },
	);
	// From the edge of the frame inwards, and what is dark behind the fans.
	const [a, b] = [wide / 2 - edge + 0.001, tall / 2 - edge + 0.001];
	patch(into.of("well"), [-a, middle - b], [a, middle + b], from + 0.0005);
	const lit = shineOf(shine);
	const many = clamp(Math.min(fans, Math.floor((2 * b) / 0.08)), 1, 3);
	const size = Math.min(0.14, 2 * a - 0.004, (2 * b) / many - 0.002);
	for (let i = 0; i < many; i++)
		fan(
			into,
			size,
			moved(0, middle + b - ((2 * b) / many) * (i + 0.5), from + DEEP + 0.002),
			shine === "none" ? {} : { lit: ["shine", lit] },
		);
	if (kind === "slats") {
		const count = Math.max(4, Math.round((2 * a) / 0.021));
		const step = (2 * a) / count;
		for (let i = 0; i < count; i++) {
			const x = -a + step * (i + 0.5);
			block(
				into.of("walnut-up"),
				[x - step * 0.3, middle - b, to - 0.014],
				[x + step * 0.3, middle + b, to - 0.002],
				0.001,
				["-y", "+y", "-z"],
			);
		}
	} else
		patch(
			into.of(kind === "mesh" ? "mesh-black" : "tinted-glass"),
			[-a, middle - b],
			[a, middle + b],
			to - 0.004,
		);
}
