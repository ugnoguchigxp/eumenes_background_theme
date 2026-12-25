/**
 * What the house is made of. The household's stuffs and the ways of drawing them (../../parts/household) do for it,
 * with colours of its own, greyed as old timber and earth are.
 */
import {
	type Look,
	looks,
	stuffNames,
	stuffTable,
} from "../../parts/household/kinds";

/** Colour as it is to be seen (0 to 255), roughness, how it is drawn, and whether it is metal. */
type Own = readonly [
	colour: readonly [number, number, number],
	rough: number,
	look: Look,
	metal?: true,
];
const own = {
	/** The trodden earth of the floor. */
	doma: [[104, 89, 74], 0.93, "clay"],
	yard: [[112, 102, 82], 0.95, "earth"],
	/** Walls of earth and straw. */
	wall: [[170, 149, 120], 0.94, "plaster"],
	/** Timber that the smoke of the hearth has darkened for years. */
	smoked: [[76, 59, 48], 0.62, "wood"],
	timber: [[112, 86, 66], 0.6, "wood"],
	planed: [[124, 96, 72], 0.55, "wood"],
	/** The end grain of a log or a block. */
	cut: [[150, 122, 92], 0.75, "woodEnd"],
	stove: [[128, 100, 82], 0.9, "clay"],
	soot: [[44, 40, 38], 0.95, "plain"],
	iron: [[58, 60, 62], 0.48, "grain", true],
	jar: [[96, 70, 54], 0.22, "glaze"],
	glazed: [[134, 142, 128], 0.2, "glaze"],
	pottery: [[176, 164, 144], 0.45, "clay"],
	straw: [[158, 134, 94], 0.8, "straw"],
	rope: [[108, 88, 62], 0.9, "spun"],
	mat: [[130, 112, 84], 0.92, "basket"],
	bamboo: [[158, 136, 92], 0.5, "wood"],
	paper: [[196, 188, 170], 0.92, "fibre"],
	ash: [[152, 146, 136], 0.98, "earth"],
	persimmon: [[152, 90, 62], 0.7, "peel"],
	radish: [[188, 180, 150], 0.65, "streaked"],
	bush: [[86, 100, 70], 0.9, "earth"],
} as const satisfies Record<string, Own>;

export type Stuff = keyof typeof own;
/** The number that each goes by among the corners of a pile: after those of the household. */
export const stuffNumber = Object.fromEntries(
	Object.keys(own).map((name, i) => [name, stuffNames.length + i]),
) as Record<Stuff, number>;

const linear = (c: number) =>
	c <= 10.31475 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;

/** The table for the shader (../../parts/household/skin-glsl.ts): the household's, and the house's own after it. */
export function houseTable() {
	const before = stuffTable();
	const all = Object.values(own) as readonly Own[];
	const out = new Float32Array(before.length + all.length * 8);
	out.set(before);
	all.forEach(([colour, rough, look, metal], i) =>
		out.set(
			[...colour.map(linear), rough, metal ? 1 : 0, looks.indexOf(look), 1, 0],
			before.length + i * 8,
		),
	);
	return out;
}
