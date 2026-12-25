/** A world is a time and a place: what was worn there, and who goes about in what. One file each, listed in ../costumes.ts. */
import type { Kind } from "../wear-kind";

type Slot = "top" | "over" | "bottom";
/** Names out of the lists; the same name more than once comes up more often. */
export interface Set extends Layers {
	top: string[];
	/** With how many of ten people something goes over it. */
	over?: [often: number, names: string[]];
	bottom: string[];
	shoes: string[];
	patterns?: string[];
	/** In place of what the role says. */
	hat?: Some;
	colours?: Colours;
}
type Colours = Partial<
	Record<Slot | "shoes" | "trim" | "pattern" | "blocks" | Laid, string[]>
>;
type Some = [often: number, names: string[]];
/** What is laid over the clothes, each for so many of ten: ../laid-over.ts. */
export const laid = ["waist", "slung", "shoulders", "gloves"] as const;
export type Laid = (typeof laid)[number];
interface Layers extends Partial<Record<Laid, Some>> {}
export interface Role extends Layers {
	name: string;
	label: string;
	ages: [from: number, to: number];
	/** How usual for women and for men, among all of their world. */
	often: [women: number, men: number];
	women?: Set;
	men?: Set;
	/** Hats, for so many of ten. */
	hat?: Some;
	hatColours?: string[];
	/** The hat has the colour of this instead. */
	hatLike?: Slot | "waist" | "blocks";
	/** What of these goes with it, for so many of ten each. */
	necklace?: [often: number, women: string[], men: string[]];
	/** Leather ones, or those that are named. */
	belt?: boolean | string[];
	/** Colours held together: the over and the bottom in one, as for most or for all of them. */
	suit?: boolean | "always";
	/** The bottom in the colour and the cloth of the top. */
	twin?: boolean;
	fit?: [low: number, high: number];
	/** In place of the garments' own colours. */
	colours?: Colours;
	overPatterns?: string[];
	bottomPatterns?: string[];
	/** Of two cloths, and a sign on the breast: names out of ../wear-blocks.ts. */
	blocks?: Some;
	overBlocks?: Some;
	mark?: Some;
	/** Out of these only, if such hair grows on them. */
	hairs?: { women?: string[]; men?: string[] };
	/** Of men, so many of ten. */
	beard?: Some;
	glasses?: Some;
	/** On legs that are seen. */
	tights?: Some;
	/** What of `Outfit` nobody has on. */
	never?: Never[];
}
type Never = "glasses" | "earrings" | "watch" | "necklace" | "tights" | "belt";
export interface World {
	name: string;
	label: string;
	/** What is worn nowhere else. Whoever is given one of these belongs here with all they have on. */
	garments?: Partial<Record<Slot, Kind[]>>;
	/** It is of today: jeans, dyed hair and tattoos are about. */
	now?: boolean;
	/** Nobody goes there with their hair dyed blue, today or not. */
	sober?: boolean;
	/** Its clothes are had in many cloths, whatever the roles say: ../cloths.ts lists them. */
	stocked?: boolean;
	/** The colours cloth had there: of a garment's own only these. */
	dyes?: string[];
	leathers?: string[];
	never?: Never[];
	glasses?: Some;
	/** Where they come from, unless somebody says who else they are. Most worlds leave that open. */
	blend?: string;
	/** Hair that nobody wore there. */
	unknown?: string[];
	roles: Role[];
}
/** The same for women and men. */
export const both = (set: Set) => ({ women: set, men: set });
/** What straw and gilt look like. */
export const straw = ["#cdb47e", "#bfa36c", "#d3c092"];
export const gold = ["#c9a254", "#b8924a"];
/** Cuts of today, and what is bound up as nobody did it before. */
export const modernHair = [
	"undercut",
	"quiff",
	"curtain",
	"pixie",
	"bangsBob",
	"bob",
	"wavyBob",
	"shoulder",
	"messy",
	"sidePart",
	"pigtails",
	"twists",
];
