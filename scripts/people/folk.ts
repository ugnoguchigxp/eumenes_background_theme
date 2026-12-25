/**
 * Whoever is asked to wear old clothes has all of them old: what was not asked for comes from the same
 * time and place, in the colours that such cloth was dyed in, and nothing of today is about them.
 */
import type { Asked, dice } from "./asked";
import type { Outfit } from "./outfit";
import { footwear } from "./shoes-kinds";
import { c } from "./wear-kind";
import { oldBottoms, oldOvers, oldTops } from "./wear-old";
import { lightness } from "./wear-paint";

const parts = { top: oldTops, over: oldOvers, bottom: oldBottoms };
const slots = ["top", "over", "bottom"] as const;
const known = (slot: keyof typeof parts, name: string | undefined) =>
	parts[slot].find((it) => it.name === name);
/** The names of every old garment, for whoever asks people for them. */
export const oldNames = Object.fromEntries(
	slots.map((slot) => [slot, parts[slot].map(({ name }) => name)]),
) as Record<keyof typeof parts, string[]>;

/** For young women. */
const gay = c("azuki", "persimmon", "wisteria");
/** Threads of the sash and of what is trimmed. */
const sashes = [
	"#6b4d43",
	"#46566f",
	"#8a7f64",
	"#875558",
	"#5c5a52",
	"#cdbf9f",
];

/** Every throw is made whatever is asked for, so that one thing asked for changes no other. */
export function ofOld(
	asked: Asked,
	{ sex, age }: { sex: number; age: number },
	d: ReturnType<typeof dice>,
): Asked {
	const own = asked.wear ?? {};
	if (!slots.some((slot) => known(slot, own[slot]))) return asked;
	const woman = sex <= 0;
	const aged = age > 55;
	const tops = woman
		? ["apronKimono", "kimono", "apronKimono"]
		: ["noragi", "shortKimono"];
	const lows = woman ? ["monpe"] : ["momohiki", "monpe"];
	const [someTop, someLow] = [d.of(tops), d.of(lows)];
	const top = own.top ?? someTop;
	const low = own.bottom ?? (known("top", top)?.dress ? "none" : someLow);
	/** One of a garment's own colours that is not lost beside another. */
	const dyed = (list: string[] | undefined, beside: string[]) => {
		const throwing = d.next();
		const clear = (list ?? []).filter((it) =>
			beside.every(
				(other) => Math.abs(lightness(it) - lightness(other)) > 0.07,
			),
		);
		const some = clear.length ? clear : (list ?? []);
		return some[Math.floor(throwing * some.length)] ?? "#6b4d43";
	};
	const sober = (list?: string[]) =>
		(woman && !aged) || !list ? list : list.filter((it) => !gay.includes(it));
	const ownTop = dyed(sober(known("top", top)?.colours), []);
	const topColour = own.topColour ?? ownTop;
	const overColour = dyed(known("over", own.over)?.colours, [topColour]);
	const bottomColour = dyed(sober(known("bottom", low)?.colours), [topColour]);
	const trimColour = dyed(sashes, [topColour]);
	const straw = footwear.find(({ name }) => name === "zori")!;
	const wear: Partial<Outfit> = {
		top,
		over: "none",
		bottom: low,
		shoes: "zori",
		topColour,
		overColour,
		bottomColour,
		trimColour,
		shoeColour: d.of(straw.colours),
		pattern: d.of(["plain", "uprights", "splashed", "plain", "uprights"]),
		overPattern: "plain",
		bottomPattern: "plain",
		fit: 0,
		pushed: 0,
		glasses: "none",
		earrings: "none",
		watch: "none",
		necklace: "none",
		belt: "none",
		tights: "none",
		...own,
	};
	const some = d.of(
		woman
			? aged
				? ["bun", "looseBun", "slick"]
				: ["lowTail", "looseBun", "bun"]
			: aged
				? ["buzz", "elder", "short"]
				: ["ponytail", "short", "buzz"],
	);
	// A tenugui, on some who work: over tied hair, or round hair that lies close.
	const covered = d.next() < 0.3 && !own.over;
	const hat = covered ? (woman ? "kerchief" : "headband") : "none";
	const hairdo = hat === "headband" && some === "elder" ? "short" : some;
	const hatColour = d.of(["#d9d3c2", "#cfc8b4", "#8d9aa8", "#56677f"]);
	const grown = d.of(
		age > 66
			? (["white", "silver", "grey"] as const)
			: aged
				? (["grey", "silver", "darkBrown"] as const)
				: (["black", "blueBlack", "darkBrown"] as const),
	);
	return {
		...asked,
		// Unless somebody says who else they are.
		...(!asked.blend && !asked.origin && { blend: "eastAsian" }),
		wear,
		hair: { kind: hairdo, hat, hatColour, bald: "none", ...asked.hair },
		look: { tattoo: "none", hair: grown, shadow: 0, liner: 0, ...asked.look },
	};
}
