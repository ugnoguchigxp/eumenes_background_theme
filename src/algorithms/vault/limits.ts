import { both, counted, positive, seeded, within } from "../limits";
import { hangs } from "./arch";
import type { Arch, Vault } from "./kinds";
import { ROUND, type Moulding, type Rib } from "./ribs";

/** A vault with nothing left out. */
export type Made = Required<Vault>;

/** The least and the most of a rise, for a span of 1. */
const RISES = [0.1, 2] as const;
const mouldings: readonly Moulding[] = ["plain", "roll"];

/** Stops a rib that is no rib, or too stout for its arch: `room` is what it stands in, the arch itself may span more. */
function rib(what: string, own: Rib, room: number, span: number, rise: number) {
	if (typeof own !== "object" || !own)
		throw new RangeError(`${what} are wide, deep and a moulding, not ${own}`);
	const name = what && `${what}.`;
	within(`${name}wide`, own.wide, 0.002 * room, room / 4);
	const most = Math.min(room / 4, hangs(span, rise));
	within(`${name}deep`, own.deep, 0.002 * room, most);
	if (!mouldings.includes(own.moulding))
		throw new RangeError(
			`${name}moulding is ${mouldings.join(" or ")}, not ${own.moulding}`,
		);
	counted(`${name}round`, own.round ?? ROUND, 3, 32);
}

/** Fills in what was left out, and stops what no sound vault would come of. */
export function whole(vault: Vault, seed: number): Made {
	seeded(seed);
	const { kind, size, rise } = vault;
	if (!["barrel", "groin", "ribbed"].includes(kind))
		throw new RangeError(`kind is barrel, groin or ribbed, not ${kind}`);
	both("size", size, 0.1, 1000);
	const least = Math.min(...size);
	const span = kind === "barrel" ? size[0] : Math.hypot(...size);
	// (Longer than that, the webs over the short sides stand up like walls.)
	if (kind !== "barrel")
		within("the longer side of size", Math.max(...size), least, 4 * least);
	within("rise", rise, RISES[0] * span, RISES[1] * span);
	const {
		sides = [rise, rise],
		ribs = {
			wide: 0.045 * least,
			deep: Math.min(0.05 * least, hangs(span, rise)),
			moulding: "roll",
		},
		boss = 0.045 * least,
		rough = 0,
		steps = 8,
	} = vault;
	if (kind !== "barrel") both("sides", sides, 0.5 * rise, 1.5 * rise);
	if (kind === "ribbed") {
		rib("ribs", ribs, least, span, rise);
		within("boss", boss, 0, least / 4);
	}
	within("rough", rough, 0, 0.03 * least);
	counted("steps", steps, 2, 64);
	return { kind, size, rise, sides, ribs, boss, rough, steps };
}
export function wholeArch(arch: Arch): Required<Arch> {
	const { span, rise, wide, deep, moulding = "plain" } = arch;
	const { round = ROUND, steps = 8 } = arch;
	positive("span", span);
	within("rise", rise, RISES[0] * span, RISES[1] * span);
	rib("", { wide, deep, moulding, round }, span, span, rise);
	const { back = behind(wide) } = arch;
	within("back", back, 0, Math.max(span, rise));
	counted("steps", steps, 2, 64);
	return { span, rise, wide, deep, moulding, round, back, steps };
}
/** Metres that a rib goes on behind its line, so that no gap is seen beside it: `lean` across for each metre back. */
export const behind = (wide: number, lean = 1) =>
	(wide / 2) * lean + Math.min(0.06, wide / 4);
