/** The woods that things are made of. The grain of each runs along x; `up`: along y, `in`: along z. */
export const woods = ["oak", "walnut", "beech"] as const;
export type Wood = (typeof woods)[number];
/** The same, more of them, and what wood is painted with: for furniture. */
export const finishes = [
	...woods,
	"cedar",
	"white-paint",
	"paint-green",
	"paint-blue",
	"lacquer",
] as const;
export const grains = {
	oak: { up: "oak-up", in: "oak-in" },
	walnut: { up: "walnut-up", in: "walnut-in" },
	beech: { up: "beech-up", in: "beech-in" },
	cedar: { up: "cedar-up", in: "cedar-in" },
	"white-paint": { up: "white-paint", in: "white-paint" },
	"paint-green": { up: "paint-green", in: "paint-green" },
	"paint-blue": { up: "paint-blue", in: "paint-blue" },
	lacquer: { up: "lacquer", in: "lacquer" },
} as const;
