/** What is pushed into a rack: faces so many units high, about the middle of the lower edge of each, looking along +z. */
import { block } from "../../algorithms/solid";
import { clamp, type V } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { cord, type Heap, patch, ringOf, sheet } from "./heap";

/** Metres: how high a unit is, and how wide what is in a rack is. */
export const UNIT = 0.04445;
export const ACROSS = 0.45;
/** So far before a face is what is drawn on it: in a file of a rack, places are counted in steps nearly as large. */
export const OVER = 0.002;

export type UnitKind =
	"server" | "disks" | "network" | "blades" | "power" | "blank";
/** How many units each may be high. */
export const heights: Record<UnitKind, readonly number[]> = {
	server: [1, 2, 2, 4],
	disks: [2, 3, 4],
	network: [1],
	blades: [7, 10],
	power: [2, 3],
	blank: [1, 2],
};
type On = {
	into: Heap;
	/** Where the middle of its lower edge is, and how far back its face is. */
	at: V;
	units: number;
	deep: number;
	/** Whether one sees it from behind as well. */
	backed: boolean;
	/** Whether it is on: its small lights shine. */
	lit: boolean;
	shine: StuffName;
	chance: () => number;
};

const LEDS = [
	"lit-green",
	"lit-green",
	"lit-green",
	"lit-blue",
	"lit-amber",
] as const;
/** One of the small lights: most are green, and some do not shine just then. */
function light(
	{ into, lit, chance }: On,
	x: number,
	y: number,
	z: number,
	wide = 0.0065,
	high = 0.0045,
) {
	// (Whether it is on or not, chance is asked as often: so what else there is stays the same.)
	const shines = chance() > 0.18;
	const colour = LEDS[Math.floor(chance() * LEDS.length)]!;
	const stuff: StuffName = lit && shines ? colour : "graphite";
	patch(
		into.of(stuff),
		[x - wide / 2, y - high / 2],
		[x + wide / 2, y + high / 2],
		z,
	);
}
/** The body of it, and the ears by which it is screwed on. */
function body(
	{ into, at: [x, y, z], units, deep, backed }: On,
	stuff: StuffName,
	out = 0,
) {
	const high = units * UNIT - 0.0015;
	block(
		into.of(stuff),
		[x - ACROSS / 2, y, z - deep],
		[x + ACROSS / 2, y + high, z + out],
		0,
		backed ? [] : ["-z"],
	);
	if (backed && deep > 0.2)
		for (const [i, stuff] of (["well", "well", "steel"] as const).entries())
			patch(
				into.of(stuff),
				[x + ACROSS * (0.3 * i - 0.42), y + high * 0.2],
				[x + ACROSS * (0.3 * i - 0.2), y + high * 0.8],
				z - deep - OVER,
				-1,
			);
	for (const s of [-1, 1]) {
		const a = x + s * (ACROSS / 2 + 0.008);
		block(
			into.of(stuff),
			[a - 0.0085, y, z - 0.003],
			[a + 0.0085, y + high, z + 0.0015],
			0,
			["-z"],
		);
		for (const up of [0.22, 0.78])
			patch(
				into.of("steel"),
				[a - 0.0025, y + high * up - 0.0025],
				[a + 0.0025, y + high * up + 0.0025],
				z + 0.0015 + OVER,
			);
	}
	return high;
}

const SERVERS = ["graphite", "dark-plastic", "graphite", "alu"] as const;
const makes: Record<UnitKind, (on: On) => void> = {
	server(on) {
		const {
			into,
			at: [x, y, z],
			units,
			shine,
			chance,
			lit,
		} = on;
		const high = body(
			on,
			SERVERS[Math.floor(chance() * SERVERS.length)]!,
			0.004,
		);
		const far = z + 0.004 + OVER;
		const rows = Math.max(1, Math.round(units / 1.3));
		// Places for disks on the right, and holes for air on the left.
		const [from, to] = [x - ACROSS * 0.12, x + ACROSS * 0.44];
		const many = units > 2 ? 4 : 5;
		const [w, h] = [(to - from) / many, (high - 0.008) / rows];
		for (let i = 0; i < many; i++)
			for (let k = 0; k < rows; k++) {
				const [a, b] = [from + w * i, y + 0.004 + h * k];
				patch(
					into.of("black-steel"),
					[a + 0.002, b + 0.0015],
					[a + w - 0.002, b + h - 0.0015],
					far,
				);
				patch(
					into.of("well"),
					[a + 0.006, b + h * 0.28],
					[a + w - 0.014, b + h * 0.72],
					far + OVER,
				);
				light(on, a + w - 0.007, b + h * 0.7, far + OVER);
			}
		const air = into.of("well");
		for (let i = 0; i < 4; i++) {
			const b = y + high * (0.2 + 0.17 * i);
			patch(
				air,
				[x - ACROSS * 0.42, b],
				[x - ACROSS * 0.17, b + high * 0.08],
				far,
			);
		}
		patch(
			into.of(lit ? shine : "graphite", lit ? "shine" : "graphite"),
			[x - ACROSS * 0.47, y + high * 0.2],
			[x - ACROSS * 0.455, y + high * 0.8],
			far,
		);
	},
	disks(on) {
		const {
			into,
			at: [x, y, z],
			units,
		} = on;
		const high = body(on, "black-steel");
		const rows = units;
		const many = units > 2 ? 4 : 6;
		const [w, h] = [(ACROSS - 0.02) / many, (high - 0.006) / rows];
		for (let i = 0; i < many; i++)
			for (let k = 0; k < rows; k++) {
				const [a, b] = [x - ACROSS / 2 + 0.01 + w * i, y + 0.003 + h * k];
				block(
					into.of("grey-body"),
					[a + 0.0015, b + 0.0015, z],
					[a + w - 0.0015, b + h - 0.0015, z + 0.006],
					0,
					["-z"],
				);
				patch(
					into.of("well"),
					[a + w * 0.12, b + h * 0.25],
					[a + w * 0.7, b + h * 0.55],
					z + 0.006 + OVER,
				);
				light(on, a + w * 0.86, b + h * 0.68, z + 0.006 + OVER);
				light(on, a + w * 0.86, b + h * 0.36, z + 0.006 + OVER);
			}
	},
	network(on) {
		const {
			into,
			at: [x, y, z],
		} = on;
		const high = body(on, "ink", 0.002);
		const far = z + 0.002 + OVER;
		for (let k = 0; k < 2; k++)
			for (let i = 0; i < 12; i++) {
				const a = portAt(x, i);
				const b = y + high * (0.12 + 0.44 * k);
				patch(
					into.of("well"),
					[a - 0.0075, b],
					[a + 0.0075, b + high * 0.32],
					far,
				);
				if (i % 2) light(on, a, b + high * 0.365, far, 0.007, 0.0026);
			}
		patch(
			into.of("steel"),
			[x - ACROSS * 0.47, y + high * 0.4],
			[x - ACROSS * 0.4, y + high * 0.6],
			far,
		);
	},
	blades(on) {
		const {
			into,
			at: [x, y, z],
			units,
			shine,
			lit,
		} = on;
		const high = body(on, "graphite");
		const foot = units * UNIT * 0.14;
		const many = 8;
		const w = (ACROSS - 0.012) / many;
		for (let i = 0; i < many; i++) {
			const a = x - ACROSS / 2 + 0.006 + w * i;
			block(
				into.of("dark-plastic"),
				[a + 0.0015, y + foot, z],
				[a + w - 0.0015, y + high - 0.004, z + 0.008],
				0,
				["-z"],
			);
			const far = z + 0.008 + OVER;
			for (let k = 0; k < 5; k++) {
				const b = y + foot + (high - foot) * (0.36 + 0.095 * k);
				patch(into.of("well"), [a + w * 0.2, b], [a + w * 0.8, b + 0.006], far);
			}
			block(
				into.of("steel"),
				[a + w * 0.3, y + foot + 0.012, far],
				[a + w * 0.7, y + foot + 0.02, far + 0.01],
				0,
				["-z"],
			);
			light(on, a + w * 0.3, y + foot + (high - foot) * 0.24, far);
			light(on, a + w * 0.6, y + foot + (high - foot) * 0.24, far);
			patch(
				into.of(lit ? shine : "graphite", lit ? "shine" : "graphite"),
				[a + w * 0.2, y + high - 0.018],
				[a + w * 0.8, y + high - 0.014],
				far,
			);
		}
		for (let i = 0; i < 6; i++) {
			const a = x + ACROSS * ((i + 0.5) / 6 - 0.5) * 0.94;
			sheet(
				into.of("well"),
				[ringOf([a, y + foot * 0.52], foot * 0.36, 10)],
				z + OVER,
			);
		}
	},
	power(on) {
		const {
			into,
			at: [x, y, z],
			lit,
		} = on;
		const high = body(on, "graphite", 0.003);
		const far = z + 0.003 + OVER;
		patch(
			into.of(lit ? "lit-navy" : "ink"),
			[x - 0.05, y + high * 0.3],
			[x + 0.05, y + high * 0.75],
			far,
		);
		if (lit)
			for (const [i, long] of [0.07, 0.05, 0.06].entries())
				patch(
					into.of("lit-sky"),
					[x - 0.042, y + high * (0.62 - 0.12 * i)],
					[x - 0.042 + long, y + high * (0.66 - 0.12 * i)],
					far + OVER,
				);
		for (const s of [-1, 1])
			for (let i = 0; i < 5; i++) {
				const a = x + s * (0.085 + 0.022 * i);
				patch(
					into.of("well"),
					[a - 0.006, y + high * 0.2],
					[a + 0.006, y + high * 0.8],
					far,
				);
			}
		light(on, x + 0.064, y + high * 0.5, far, 0.006, 0.006);
	},
	blank(on) {
		body(on, "black-steel");
	},
};
/** Where a place to plug something in is, of the twelve side by side. */
const portAt = (x: number, i: number) =>
	x - ACROSS * 0.36 + i * 0.0265 + Math.floor(i / 6) * 0.012;

/** Puts one in. */
export const unit = (kind: UnitKind, on: On) => makes[kind](on);

const CORDS = [
	"ink-blue",
	"ink-blue",
	"sign-clay",
	"ink-yellow",
	"grey-body",
	"ink-green",
] as const;
/**
 * Cords out of the places of a network unit whose foot is at `at`, to the side and down there as far as `to`; `much`: how
 * many there are, 0 to 1, and `loose`: how far they hang out.
 */
export function corded(
	into: Heap,
	[x, y, z]: V,
	to: number,
	side: number,
	much: number,
	loose: number,
	chance: () => number,
) {
	for (let k = 0; k < 2; k++)
		for (let i = 0; i < 12; i++) {
			if (chance() > much * 0.72) continue;
			const a = portAt(x, i);
			const b = y + UNIT * (0.24 + 0.42 * k);
			const s = i < 6 ? -1 : 1;
			const out = z + 0.016 + 0.05 * loose * (0.4 + 0.6 * chance());
			const end = clamp(y - 0.06 - (0.25 + 0.75 * chance()) * (y - to), to, y);
			const sinks = 0.012 + 0.07 * loose * chance();
			const stuff = CORDS[Math.floor(chance() * CORDS.length)]!;
			const lane = x + s * (side + 0.006 * chance());
			cord(
				into.of(stuff, `cord-${stuff}`),
				[
					[a, b, z],
					[a, b - 0.004, out],
					[(a + lane) / 2, Math.max(to, b - sinks), out + 0.006],
					[lane, Math.max(to, b - sinks - 0.03), z + 0.018 + 0.012 * chance()],
					[lane, end, z + 0.012],
				],
				0.006,
			);
		}
}
