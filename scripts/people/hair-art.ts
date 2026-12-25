/** The pictures of hair and hats: flat colour, a few lines along the locks, one ring of light. */
import { randomOf } from "../../src/algorithms/random";
import type { Art } from "./piece";

type Canvas = Parameters<Art["draw"]>[0];

// Not asked.ts's dice: asked.ts reads hair.ts, and these may not read it back.
function thrown(seed: number) {
	const next = randomOf(seed);
	return {
		next,
		in: (low: number, high: number) => low + (high - low) * next(),
	};
}

/** `of` mixed with `to`, so much of the second. */
export function blend(of: string, to: string, much: number) {
	const part = (hex: string, k: number) =>
		Number.parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16);
	return `#${[0, 1, 2]
		.map((k) =>
			Math.round(part(of, k) * (1 - much) + part(to, k) * much)
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
}

const WIDE = 512;
const HIGH = 512;
/** Across the picture, where it is shade alone. */
export const SHADE = 0.2475;

/** A line that begins and ends in nothing, from (x, y) down to (x + lean, y + long). */
function sliver(
	on: Canvas,
	x: number,
	y: number,
	long: number,
	lean: number,
	wide: number,
) {
	on.beginPath();
	on.moveTo(x, y);
	on.quadraticCurveTo(x + lean / 2 + wide, y + long / 2, x + lean, y + long);
	on.quadraticCurveTo(x + lean / 2 - wide, y + long / 2, x, y);
	on.fill();
}

export interface Tones {
	base: string;
	deep: string;
	light: string;
	/** Between the colour and the light, around where that falls. */
	mild: string;
	/** Grey strands among the others, 0 to 1. */
	grey: number;
}
export function tonesOf(colour: string, grey: number): Tones {
	// Black hair in a drawing is a deep slate, so that its shade and lines are still seen.
	const value = Math.max(
		...[1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16)),
	);
	const base = blend(colour, "#4d4650", value < 56 ? 0.3 : 0);
	const mixed = blend(base, "#b9b6b2", grey * 0.55);
	const light = blend(
		mixed,
		value > 70 ? "#fff0dc" : "#cfc4c4",
		value > 150 ? 0.42 : value > 70 ? 0.34 : 0.44,
	);
	return {
		base: mixed,
		deep: blend(mixed, "#0d0907", value > 150 ? 0.26 : 0.45),
		light,
		mild: blend(mixed, light, 0.42),
		grey,
	};
}

/** A tapering wave from (x, y) down: a strand of curled hair. `flat` squeezes it across, near the pole. */
function wave(
	on: Canvas,
	[x, y]: [number, number],
	long: number,
	bow: number,
	wide: number,
	turn: number,
	flat: number,
) {
	const steps = 14;
	const side = (s: number) =>
		Array.from({ length: steps + 1 }, (_, i) => {
			const t = i / steps;
			const across =
				bow * Math.sin(turn + t * 6.4) * (0.45 + 0.55 * t) +
				s * wide * Math.sin(Math.PI * t ** 0.7);
			return [x + across * flat, y + long * t] as const;
		});
	on.beginPath();
	for (const [k, [a, b]] of [...side(1), ...side(-1).reverse()].entries())
		if (k) on.lineTo(a, b);
		else on.moveTo(a, b);
	on.fill();
}
/** Curls drawn on the mass: strands in waves from the crown outward, in bunches that lie over each other. */
function hooks(on: Canvas, tones: Tones) {
	const d = thrown(53);
	const rows = 17;
	const deep = 345;
	for (let row = 0; row < rows; row++) {
		const y0 = 6 + (deep * row) / rows;
		// Round the top there is less to go round: fewer bunches, and each drawn broader.
		const ring = Math.max(
			0.2,
			Math.sin((Math.PI * Math.min(y0 + 9, 128)) / 256),
		);
		const count = Math.round(27 * ring);
		for (let k = 0; k < count; k++) {
			const x =
				WIDE *
				(0.265 + (0.73 * (k + 0.5 * (row % 2) + d.in(0.2, 0.8))) / count);
			const y = y0 + d.in(-7, 7);
			const turn = d.in(0, 6.3);
			const long = d.in(15, 28);
			const bow = d.in(1.5, 2.8);
			const flat = Math.min(2.4, 1 / ring);
			on.fillStyle = tones.deep;
			wave(on, [x, y], long, bow, d.in(0.6, 1), turn, flat);
			if (d.next() < 0.55)
				wave(
					on,
					[x + 2.8 * flat, y + d.in(1, 5)],
					long * 0.6,
					bow,
					0.5,
					turn,
					flat,
				);
			if (d.next() < 0.6) {
				const bright = y0 > 24 && y0 < 75 && d.next() < 0.6;
				on.fillStyle = bright ? tones.light : tones.mild;
				wave(
					on,
					[x - 2.6 * flat, y + d.in(1, 6)],
					long * 0.55,
					bow,
					bright ? 0.9 : 1.1,
					turn,
					flat,
				);
			}
		}
	}
}

/**
 * The picture all locks and the mass under them share. Across: four strips for locks, then the mass
 * all round the head. Down: from the top of the head to the longest end. Smooth hair has a ring of
 * light; curls have hooks in the mass instead, and twisted locks a row of short turns.
 */
export function hairArt(
	colour: string,
	grey: number,
	grown: "smooth" | "curled" | "twisted",
): Art {
	const curled = grown === "curled";
	return {
		key: `hair ${colour} ${grey.toFixed(2)} ${grown}`,
		// Curls go round a larger mass, and are fine.
		width: curled ? WIDE * 2 : WIDE,
		height: curled ? HIGH * 2 : HIGH,
		draw(on) {
			if (curled) on.scale(2, 2);
			const tones = tonesOf(colour, grey);
			const d = thrown(11);
			on.fillStyle = tones.base;
			on.fillRect(0, 0, WIDE, HIGH);
			if (!curled) halo(on, tones);
			on.fillStyle = tones.deep;
			// Along each lock two dark lines off its middle, and the light where it bends over.
			for (let k = 0; k < 4; k++) {
				const from = (0.005 + k * 0.06) * WIDE;
				const span = 0.056 * WIDE;
				on.fillStyle = tones.base;
				on.fillRect(from - 1, 0, span + 2, HIGH);
				on.fillStyle = tones.deep;
				sliver(
					on,
					from + span * 0.24,
					30 + 20 * k,
					330 + 60 * d.next(),
					2,
					1.6,
				);
				sliver(
					on,
					from + span * 0.78,
					90 - 15 * k,
					250 + 90 * d.next(),
					-2,
					1.4,
				);
				if (curled) continue;
				for (const [tone, at, y, long, wide] of [
					["mild", 0.4, 40, 210, 4.6],
					["mild", 0.62, 62, 150, 3.2],
					["mild", 0.48, 285, 110, 3],
					["light", 0.38, 66, 120, 2.6],
					["light", 0.56, 88, 84, 2],
					["light", 0.67, 80, 50, 1.4],
					["light", 0.5, 305, 60, 1.5],
				] as const) {
					on.fillStyle = tones[tone];
					sliver(
						on,
						from + span * at,
						y + 9 * k,
						long + 40 * d.next(),
						1,
						wide,
					);
				}
			}
			on.fillStyle = tones.deep;
			on.fillRect((SHADE - 0.0035) * WIDE, 0, 0.007 * WIDE, HIGH);
			if (curled) hooks(on, tones);
			if (grown === "twisted") turns(on, tones);
			for (let k = 0; k < (curled ? 0 : 46); k++) {
				const x = 0.265 * WIDE + (0.73 * WIDE * (k + d.next())) / 46;
				sliver(
					on,
					x,
					d.in(10, 190),
					d.in(60, 230),
					d.in(-4, 4),
					d.in(0.9, 1.9),
				);
			}
			if (grey > 0.05) {
				on.fillStyle = blend(colour, "#d6d3cd", 0.75);
				for (let k = 0; k < 90 * grey; k++)
					sliver(
						on,
						d.in(0, WIDE),
						d.in(20, 300),
						d.in(50, 170),
						d.in(-4, 4),
						1.3,
					);
			}
		},
	};
}

/** A beard that is built: across it from ear to ear, down it from the cheek to its ends, which are the darkest. */
export function beardArt(colour: string, grey: number): Art {
	return {
		key: `beard ${colour} ${grey.toFixed(2)}`,
		width: WIDE,
		height: HIGH / 2,
		draw(on) {
			const { base, deep, light, mild } = tonesOf(colour, grey);
			const d = thrown(83);
			const high = HIGH / 2;
			on.fillStyle = base;
			on.fillRect(0, 0, WIDE, high);
			// White hair is grey on the cheeks yet, and down from the lip it is not.
			if (
				[1, 3, 5].every((k) => Number.parseInt(base.slice(k, k + 2), 16) > 150)
			)
				for (const [from, to] of [
					[0, 0.42],
					[1, 0.58],
				] as const) {
					const fade = on.createLinearGradient(from * WIDE, 0, to * WIDE, 0);
					fade.addColorStop(0, blend(base, "#807b78", 0.62));
					fade.addColorStop(0.45, blend(base, "#807b78", 0.4));
					fade.addColorStop(1, `${base}00`);
					on.fillStyle = fade;
					on.fillRect(Math.min(from, to) * WIDE, 0, 0.42 * WIDE, high);
				}
			const dark = deep !== base && Number.parseInt(base.slice(1, 3), 16) < 90;
			// Long strokes over all of it, more of them light where it is dark.
			for (let k = 0; k < 90; k++) {
				on.fillStyle = blend(
					base,
					dark && k % 3 ? light : deep,
					dark ? 0.6 : 0.42,
				);
				const y = d.in(-30, high * 0.7);
				sliver(
					on,
					d.in(0, WIDE),
					y,
					d.in(40, 110),
					d.in(-4, 4),
					d.in(0.7, 1.6),
				);
			}
			// Wedges of shade that stand up between its ends.
			const pale = Number.parseInt(base.slice(5, 7), 16) > 150;
			on.fillStyle = blend(base, deep, pale ? 0.42 : 0.72);
			for (let x = 0; x < WIDE; x += pale ? d.in(9, 24) : d.in(5, 15)) {
				const wide = d.in(1.6, 4.2);
				const tall =
					high * (d.next() < 0.3 ? d.in(0.45, 0.72) : d.in(0.2, 0.45));
				on.beginPath();
				on.moveTo(x - wide, high);
				on.quadraticCurveTo(x, high - tall * 0.5, x + d.in(-3, 3), high - tall);
				on.quadraticCurveTo(x + wide * 0.6, high - tall * 0.4, x + wide, high);
				on.fill();
			}
			on.fillStyle = mild;
			for (let k = 0; k < 16; k++)
				sliver(
					on,
					d.in(0.2, 0.8) * WIDE,
					d.in(0.2, 0.45) * high,
					d.in(30, 80),
					d.in(-3, 3),
					d.in(1, 2.4),
				);
		},
	};
}

/** The turns of a twisted lock: short light strokes slanting over it, a few left out. */
function turns(on: Canvas, tones: Tones) {
	const d = thrown(71);
	on.strokeStyle = blend(tones.base, "#d9cfc6", 0.24);
	on.lineCap = "round";
	on.lineWidth = 1.5;
	for (let k = 0; k < 4; k++)
		for (let y = 14 + 3 * k; y < HIGH; y += 9) {
			const from = (0.005 + k * 0.06 + 0.056 * d.in(0.16, 0.3)) * WIDE;
			const to = from + 0.056 * WIDE * d.in(0.3, 0.5);
			if (d.next() < 0.25) continue;
			on.beginPath();
			on.moveTo(from, y);
			on.lineTo(to, y - 3);
			on.stroke();
		}
}

/** The ring of light: fine upright strokes, close together and then apart, about one height round the head. */
function halo(on: Canvas, { light, mild }: Tones) {
	const d = thrown(29);
	for (let x = 0.265 * WIDE; x < WIDE;) {
		const many = Math.floor(d.in(3, 7));
		const middle = HIGH * d.in(0.112, 0.13);
		for (let k = 0; k < many && x < WIDE; k++) {
			// The longest are in the middle of their group.
			const long =
				(22 + 26 * Math.sin((Math.PI * (k + 0.5)) / many)) * d.in(0.7, 1.2);
			on.fillStyle = mild;
			sliver(on, x, middle - long, long * 2.1, 0, d.in(3, 5));
			on.fillStyle = light;
			sliver(on, x, middle - long * 0.45, long, 0, d.in(1.4, 2.8));
			x += d.in(3.2, 5.4);
		}
		x += d.in(6, 26);
	}
}
