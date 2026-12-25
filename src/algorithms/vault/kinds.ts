import type { Moulding, Rib } from "./ribs";

/** One bay of a stone vault. */
export type Vault = {
	/** One arch drawn along z; webs that meet in bare edges across the corners; or the same borne by ribs there. */
	kind: "barrel" | "groin" | "ribbed";
	/** Metres across x and along z. */
	size: readonly [number, number];
	/**
	 * Metres from where it springs up to its middle. Half of what it spans is round, more comes to a point, less
	 * is pressed flat. A barrel spans x; the others, from corner to corner.
	 */
	rise: number;
	/** All but a barrel: how high the arches over its sides go, the one that spans x and the one that spans z. As its middle, if left out. */
	sides?: readonly [number, number];
	/** Ribbed: its ribs. */
	ribs?: Rib;
	/** Ribbed: metres from the middle of the stone in which they meet to its edge; none at 0. */
	boss?: number;
	/** Metres that its web is out of true at most, as over a crypt of rubble. */
	rough?: number;
	/** Pieces that each arch is made of, from where it springs to its crown. */
	steps?: number;
};

/** An arch under or beside a vault. */
export type Arch = {
	/** Metres that it spans, and from where it springs up to its crown. */
	span: number;
	rise: number;
	/** Metres through, and that it hangs under its line. */
	wide: number;
	deep: number;
	moulding?: Moulding;
	/** Flat pieces that a roll is made of, and half as many a hollow. */
	round?: number;
	/** Metres that it goes on behind its line, into what it bears. */
	back?: number;
	steps?: number;
};
