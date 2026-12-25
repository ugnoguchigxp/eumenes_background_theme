/** Which garments an outfit comes to, and what each is cut like for whoever wears it. */
import type { Person } from "./asked";
import type { Outfit } from "./outfit";
import type { Woven } from "./wear-cloth";
import {
	type BottomCut,
	inBoots,
	type Kind,
	overBoots,
	type TopCut,
} from "./wear-kind";
import { along } from "./wear-body";
import { belts, garments } from "./wear-kinds";
import { KNEE } from "./wear-mesh";

/** What a garment is made of. */
export interface Stuff extends Woven {
	/** Names out of the lists of ./wear-blocks.ts. */
	blocks: string;
	blocksColour: string;
	mark: string;
}
/** One garment to be made, and how it is to sit with the others. */
export interface Order {
	kind: Kind;
	top?: TopCut;
	bottom?: BottomCut;
	cloth: Stuff;
	trim: string;
	/** Without sleeves, as they are inside those of what is worn over. */
	bare: boolean;
	/** Something is worn over it: its collar lies under that one's, or `out` on what has none. */
	within: boolean | "out";
	/** The name in `belts` of what is round the waist. */
	belt: string;
	/** The wearer fills it, so that nothing bunches about the waist. */
	stout: boolean;
}

/** What the wearer's wish for a fit makes of a cut. */
function fitting(
	whole: TopCut,
	{ fit, pushed, necklace, undone, over }: Outfit,
): TopCut {
	const cut = pushedUp(whole, pushed);
	if (undone > 0.5) {
		if (cut.open) cut.open = apart(cut.open);
		else if (over === "none" && cut.neck === "shirt")
			Object.assign(cut, { neck: "open", collar: "open" });
	}
	// Without a tie nobody buttons a shirt up to the throat.
	const buttoned = cut.neck !== "shirt" || /tie$/i.test(necklace);
	// A wide fit is as the cut says; the usual one stands closer than that.
	return {
		...cut,
		neck: buttoned ? cut.neck : "unbuttoned",
		ease: Math.max(0.005, cut.ease * 0.88 + fit * 0.01),
		// What flares out, a dress or a long coat, falls freely as it is.
		loose: Math.min(
			1,
			Math.max(
				0,
				cut.loose * ((cut.flare ?? 0) > 0.07 ? 1 : 0.78) + fit * 0.35,
			),
		),
		sleeveEase: cut.sleeve
			? Math.max(0.006, cut.sleeveEase! * 0.95 + fit * 0.01)
			: undefined,
	};
}
/** Sleeves that stretch can be pushed up the arm: there they sit tight, and bag over it. */
function pushedUp(cut: TopCut, pushed: number): TopCut {
	if (pushed < 0.1 || cut.sleeve < 1.6 || cut.padded !== undefined)
		return { ...cut };
	if (!/rib|plain/.test(cut.cuff ?? "plain")) return { ...cut };
	return {
		...cut,
		sleeve: cut.sleeve - 0.72 * pushed,
		sleeveEase: cut.sleeveEase! + 0.007 * pushed,
		cuff: "rib",
	};
}
function fittingLegs(kind: Kind, { fit, shoes }: Outfit): BottomCut {
	const cut = kind.bottom!;
	const by = (ease: number, much: number) => Math.max(0.004, ease + fit * much);
	// Over boots the legs end higher, and stand off them.
	const booted = overBoots(cut, shoes);
	const { shape, end = 0 } = cut;
	// Close ones end within a tall boot.
	if (inBoots(cut, shoes))
		return {
			...cut,
			hem: Math.min(0.1, cut.hem),
			booted: true,
			ease: by(cut.ease, 0.006),
			knee: Math.min(0.02, by(cut.knee!, 0.009)),
			end: 0.002,
		};
	const hem = cut.hem + (booted ? 0.024 : 0);
	return {
		...cut,
		hem,
		// A wide or a pressed one falls straight to the shoe.
		stacked:
			shape === "trousers" &&
			end > 0.02 &&
			end < 0.07 &&
			hem < 0.12 &&
			!kind.details.includes("crease"),
		ease: by(cut.ease, 0.006),
		knee: cut.knee === undefined ? undefined : by(cut.knee, 0.009),
		end:
			cut.end === undefined
				? undefined
				: Math.max(booted ? 0.024 : 0, by(cut.end, 0.009)),
		flare: cut.flare === undefined ? undefined : cut.flare + fit * 0.04,
	};
}

/** Unbuttoned, both sides hang apart from the breast down, and as they were at the neck. */
const apart = (open: NonNullable<TopCut["open"]>): TopCut["open"] => [
	[open[0]![0], 0.094],
	[1.12, Math.max(0.056, along(open, 1.12))],
	...open
		.filter(([y]) => y > 1.2)
		.map(([y, gap]): [number, number] => [y, Math.max(0.05, gap)]),
];
/** Trousers with their ends rolled up over the ankle. */
function rolledUp(kind: Kind, { rolled, shoes }: Outfit): Kind {
	const { bottom, details } = kind;
	if (rolled <= 0.5 || bottom?.shape !== "trousers" || bottom.hem > 0.2)
		return kind;
	if (details.includes("cuffRib") || inBoots(bottom, shoes)) return kind;
	return {
		...kind,
		details: [...new Set([...details, "turnup" as const])],
		bottom: { ...bottom, hem: bottom.hem + 0.055 },
	};
}

/** The strong fill a jacket's shoulders by themselves, and the small need less in them. */
export const padsOf = ({ age, body }: Person) =>
	Math.min(1, Math.max(0, 1.9 - (body.muscle ?? 0))) *
	(1 + 0.2 * Math.max(-3, Math.min(0, body.height ?? 0))) *
	(1 - 0.5 * Math.min(1, Math.max(0, (age - 60) / 15)));
/** Which garments an outfit comes to, the ones underneath first. */
export function orders(wear: Outfit, pads: number, stout: boolean): Order[] {
	const find = (slot: "top" | "over" | "bottom", name: string) =>
		garments[slot].find((k) => k.name === name && name !== "none");
	const legs = find("bottom", wear.bottom);
	const low = legs && rolledUp(legs, wear);
	const over = find("over", wear.over);
	const up = low?.alone ? undefined : find("top", wear.top);
	const belted = belts.some((b) => b.name === wear.belt) ? wear.belt : "none";
	const make = (
		kind: Kind,
		cloth: Pick<Stuff, "colour" | "pattern"> & Partial<Stuff>,
		more: Partial<Order>,
	): Order => ({
		kind,
		cloth: {
			second: wear.patternColour,
			size: wear.patternSize,
			bold: wear.patternBold,
			blocks: "none",
			blocksColour: cloth.colour,
			mark: "none",
			...cloth,
		},
		trim: wear.trimColour,
		bare: false,
		within: false,
		belt: "none",
		stout,
		...more,
	});
	const under = {
		blocks: wear.blocks,
		blocksColour: wear.blocksColour,
		mark: over ? "none" : wear.mark,
	};
	const lower = { colour: wear.bottomColour, pattern: wear.bottomPattern };
	// Work clothes in one colour have their bands on the legs as well.
	const lit =
		wear.overBlocks === "reflective" && wear.overColour === wear.bottomColour;
	const dress = up?.dress && !low?.holds;
	const bottom =
		low && !dress && !low.alone
			? make(
					low,
					{
						...lower,
						blocks: lit ? "reflective" : "none",
						blocksColour: wear.overBlocksColour,
					},
					{
						bottom: fittingLegs(low, wear),
						belt: low.bottom!.bib ? "none" : belted,
					},
				)
			: undefined;
	const tucked =
		!!up &&
		!!bottom &&
		!dress &&
		(up.tuck ||
			!!low!.holds ||
			!!low!.bottom!.bib ||
			((over?.name === "blazer" || over?.name === "waistcoat") &&
				up.top!.neck === "shirt") ||
			// Nothing hangs out from under a jacket that ends at the waist.
			(!!over?.top!.sleeve && over.top!.hem >= 0.93 && up.top!.ease < 0.02) ||
			(belted !== "none" && up.top!.ease < 0.018));
	let top: Order | undefined;
	if (up) {
		let cut = fitting(up.top!, wear);
		// Inside a jacket it lies close, so that nothing of it comes through.
		// Its own sleeves are never seen, and hide no more of the arm than those over them.
		if (over?.top!.sleeve)
			cut = {
				...cut,
				ease: Math.min(cut.ease, 0.005),
				loose: cut.loose * 0.3,
				sleeve: Math.min(
					cut.sleeve,
					pushedUp(over.top!, wear.pushed).sleeve -
						// Into a wide sleeve one looks from its end: there is an arm in it.
						(over.top!.cuff === "hanging" ? 0.33 : 0),
				),
			};
		if (tucked) {
			const waist = low!.bottom!.top;
			cut = {
				...cut,
				waist: waist - 0.012,
				hem: waist - 0.085,
				flare: 0,
				tail: 0,
			};
		}
		top = make(
			up,
			{ colour: wear.topColour, pattern: wear.pattern, ...under },
			{
				top: cut,
				bare: !!over?.top!.sleeve,
				within: over ? (over.top!.collar === "none" ? "out" : true) : false,
				belt: dress ? belted : "none",
			},
		);
	}
	const suit = low?.alone
		? make(
				low,
				{ ...lower, ...under },
				{
					top: fitting(low.top!, wear),
					bottom: fittingLegs(low, wear),
					belt: belted,
				},
			)
		: undefined;
	const first = tucked ? [top, bottom] : [bottom, top];
	const inner = up ?? suit;
	let outer: Order | undefined;
	if (over) {
		const cut = fitting(over.top!, wear);
		// What is under it already stands off the skin.
		if (inner) cut.ease = 0.01 + Math.max(0, cut.ease - 0.012) * 0.45;
		if (cut.padded !== undefined) cut.padded *= pads;
		outer = make(
			over,
			{
				colour: wear.overColour,
				pattern: wear.overPattern,
				blocks: wear.overBlocks,
				blocksColour: wear.overBlocksColour,
				mark: wear.mark,
			},
			{
				top: cut,
				belt: over.details.includes("belted") ? "cloth" : "none",
			},
		);
	}
	const all = [suit, ...first, outer].filter((o) => o !== undefined);
	const long = ({ top, bottom }: Order) =>
		bottom?.shape === "skirt" ? bottom.hem <= KNEE : !!top && top.hem <= KNEE;
	for (const [i, { top }] of all.entries())
		if (top && all.slice(0, i).some(long)) top.along = true;
	return all;
}
