/**
 * What rooms are made of besides the stuffs of a household (../household/kinds.ts): walls, floors and ceilings, whose
 * boards, tiles and stones show from across a room (./looks-glsl.ts). Nothing here needs three.js or a page.
 */
import {
	type Look,
	looks,
	type StuffName,
	stuffNames,
	stuffNumber,
	stuffTable,
} from "../household/kinds";

/** The numbers that the shader has for how they look: far past those of the household. */
export const laidLooks = {
	planks: 100,
	herring: 101,
	slabs: 102,
	checks: 103,
	brick: 104,
	stripes: 105,
	pavers: 106,
	stars: 107,
	paint: 108,
	boards: 109,
	stone: 110,
	tiles: 111,
	tatami: 112,
	/** Sheets of steel with a rib every so often: upright in a wall, and along x under a roof. */
	ribs: 115,
	blocks: 116,
	/** Cast in boards, whose joints and ties show. */
	cast: 117,
	/** Bright themselves: what is lit, and paper that light comes through from out of doors. */
	lit: 113,
	paper: 114,
} as const;
type LaidLook = keyof typeof laidLooks;
/** Colour as it is to be seen (0 to 255), roughness, and how it is drawn. */
type Own = readonly [
	colour: readonly [number, number, number],
	rough: number,
	look: LaidLook | Look,
];
export const laid = {
	"white-wall": [[218, 215, 206], 0.94, "paint"],
	"cream-wall": [[212, 202, 182], 0.94, "paint"],
	"sage-wall": [[152, 162, 142], 0.94, "paint"],
	"blue-wall": [[120, 137, 148], 0.94, "paint"],
	"slate-wall": [[122, 130, 140], 0.95, "paint"],
	"red-wall": [[142, 84, 72], 0.94, "paint"],
	"loam-wall": [[180, 166, 138], 0.96, "paint"],
	"striped-wall": [[142, 152, 140], 0.94, "stripes"],
	"boarded-wall": [[206, 200, 186], 0.6, "boards"],
	"timber-wall": [[142, 104, 74], 0.6, "boards"],
	"brick-wall": [[150, 104, 86], 0.95, "brick"],
	"grey-brick-wall": [[128, 130, 128], 0.95, "brick"],
	"stone-wall": [[170, 160, 144], 0.95, "stone"],
	"tiled-wall": [[206, 212, 208], 0.2, "tiles"],
	"star-tiles": [[206, 198, 178], 0.24, "stars"],
	"ribbed-wall": [[190, 188, 180], 0.5, "ribs"],
	"block-wall": [[166, 162, 154], 0.95, "blocks"],
	"concrete-wall": [[160, 158, 152], 0.9, "cast"],
	"oak-floor": [[152, 110, 74], 0.45, "planks"],
	"dark-floor": [[104, 74, 54], 0.42, "planks"],
	"herring-floor": [[148, 106, 72], 0.4, "herring"],
	"slab-floor": [[152, 150, 144], 0.8, "slabs"],
	"checked-floor": [[206, 200, 188], 0.3, "checks"],
	"grey-pavers": [[124, 126, 122], 0.7, "pavers"],
	"clay-pavers": [[164, 108, 82], 0.7, "pavers"],
	"tatami-floor": [[178, 172, 128], 0.9, "tatami"],
	"carpet-floor": [[128, 118, 108], 0.98, "nap"],
	"painted-floor": [[128, 132, 124], 0.36, "slabs"],
	"white-ceiling": [[228, 225, 217], 0.95, "paint"],
	"cedar-ceiling": [[172, 134, 96], 0.7, "planks"],
	"dark-ceiling": [[92, 68, 52], 0.65, "planks"],
	"steel-ceiling": [[194, 194, 188], 0.55, "ribs"],
	"lit-glass": [[238, 234, 224], 0.4, "lit"],
	"lit-shade": [[232, 222, 200], 0.95, "lit"],
	"lit-paper": [[232, 228, 214], 0.95, "paper"],
} as const satisfies Record<string, Own>;
export type LaidStuff = keyof typeof laid;
export type RoomStuff = StuffName | LaidStuff;

const own = Object.entries(laid) as [LaidStuff, Own][];
/** The number that each goes by among the corners of a pile: those of the household first. */
export const roomNumber = {
	...stuffNumber,
	...Object.fromEntries(own.map(([name], i) => [name, stuffNames.length + i])),
} as Record<RoomStuff, number>;

const linear = (c: number) =>
	c <= 10.31475 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
/** The table for the shader (../household/skin-glsl.ts): the household's, and these after it. */
export function roomTable() {
	const before = stuffTable();
	const out = new Float32Array(before.length + own.length * 8);
	out.set(before);
	own.forEach(([, [colour, rough, look]], i) => {
		const drawn =
			look in laidLooks
				? laidLooks[look as LaidLook]
				: looks.indexOf(look as Look);
		out.set(
			[...colour.map(linear), rough, 0, drawn, 1, 0],
			before.length + i * 8,
		);
	});
	return out;
}
let table: Float32Array | undefined;
/** What share of red, green and blue light it throws back. */
export function roomAlbedo(name: RoomStuff) {
	table ??= roomTable();
	const at = roomNumber[name] * 8;
	return [table[at]!, table[at + 1]!, table[at + 2]!] as const;
}
