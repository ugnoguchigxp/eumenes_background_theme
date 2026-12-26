/** The colours that computers shine in. */
import type { Flat } from "../../algorithms/solid";
import type { StuffName } from "../../parts/household/kinds";
import type { Heap } from "./heap";

/** What may be asked for: no light, one colour, or some that go over into one another. */
export const shines = [
	"none",
	"white",
	"blue",
	"teal",
	"rose",
	"amber",
	"rainbow",
] as const;
export type Shine = (typeof shines)[number];
const colours: Record<Exclude<Shine, "none">, StuffName> = {
	white: "lit-white",
	blue: "lit-blue",
	teal: "lit-teal",
	rose: "lit-rose",
	amber: "lit-amber",
	rainbow: "lit-teal",
};
/** What a light is of; one that is off is only dark plastic. */
export const shineOf = (shine: Shine): StuffName =>
	shine === "none" ? "graphite" : colours[shine];
/** Lets a box shine from one place to another in all of its colours, if it is to have more than one. */
export function shone(
	into: Heap,
	name: string,
	shine: Shine,
	a: Flat,
	b: Flat,
) {
	if (shine !== "rainbow") return;
	const at = (t: number): Flat => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
	];
	into.wash(name, [
		{ stuff: "lit-violet", from: at(0.45), to: at(0.95) },
		{ stuff: "lit-rose", from: at(0.05), to: at(0.45) },
	]);
}
