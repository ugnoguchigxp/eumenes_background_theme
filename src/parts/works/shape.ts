/** What people build by a path and what is left of old trees: the shapes are the algorithms', what marks them is of here. */
export * from "../../algorithms/works";

/** Metres: how wide a floor's boards are, how long, and how far they are apart. */
export const boards = { wide: 3 / 11, long: 5.2, gap: 0.004 } as const;
/** Metres from bar to bar across and upwards, and how thick one is. */
export const lattice = { wide: 0.3156, high: 0.2333, bar: 0.009 } as const;
export const EARTHEN = 1.75;
export const KNOT = 0.31;
export const SLAT = 0.042;
/** Of the stuff `fall`, with this seed or a higher one: not the water that falls, but the froth on the pool below. */
export const FROTH = 4;
