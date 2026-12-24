/** Walls with an arch through them: the wall, and the inside of the arch as a thing of its own, for one goes through some of them. */
import type { Tint } from "../town/kinds";
import type { Look } from "../town/writer";
import { ARCH, Kind, type Town } from "./kinds";

type Size = readonly [wide: number, high: number, deep: number];
/** The inside of an arch `wide` and `high`, `deep` from mouth to mouth. */
function inside(
	draft: Town,
	s: number,
	u: number,
	h: number,
	[wide, high, deep]: Size,
	stone: Tint,
	look: Look,
) {
	// (Down into the ground, which may fall away under it.)
	const foot = 0.2;
	const size = [wide, high + foot, deep] as const;
	draft.box(s, u, h - foot, size, Kind.vault, stone, look);
}
/** Across the road from house to house, `span` metres; one goes through under a lantern. */
export function gateWall(
	draft: Town,
	s: number,
	mid: number,
	[deep, high, span]: Size,
	stone: Tint,
) {
	draft.box(s, mid, 0, [deep, high, span], Kind.gate, stone);
	const wide = span - 2 * ARCH.gate.beside;
	inside(draft, s, mid, 0, [wide, ARCH.gate.spring + wide / 2, deep], stone, {
		yaw: Math.PI / 2,
		flag: 1,
	});
}
/** One arch of a viaduct, or a tunnel's mouth: one looks through it across its width. */
export function viaductWall(
	draft: Town,
	s: number,
	u: number,
	h: number,
	[wide, high, deep]: Size,
	stone: Tint,
	look: Look = {},
) {
	draft.box(s, u, h, [wide, high, deep], Kind.viaduct, stone, look);
	const { beside, over } = ARCH.viaduct;
	const size = [wide - 2 * beside, high - over, deep] as const;
	inside(draft, s, u, h, size, stone, look);
}
