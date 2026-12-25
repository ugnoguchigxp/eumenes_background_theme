/** The woods that things are made of. The grain of each runs along x; `up`: along y, `in`: along z, where there is such a one. */
export const woods = ["oak", "walnut", "beech"] as const;
export type Wood = (typeof woods)[number];
export const grains = {
	oak: { up: "oak-up", in: "oak-in" },
	walnut: { up: "walnut-up", in: "walnut" },
	beech: { up: "beech-up", in: "beech" },
} as const;
