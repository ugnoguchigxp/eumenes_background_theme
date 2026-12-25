/** Where hands go that have nothing to hold: by somebody's own shoulders, and as many of their arms' lengths from there. */
import { Vector3 } from "three";
import { arm, type How } from "./arms";
import type { Built } from "./built";
import type { Side } from "./people";
import type { Bones } from "./turns";

export type Way = readonly [x: number, y: number, z: number];
export type Put = {
	/** Of its arm's length: outwards from the shoulder of its side, up, and before it. */
	at: Way;
	/** Which way the palm looks and which way the fingers point: outwards, up and ahead. */
	into: Way;
	along: Way;
} & Partial<Omit<How, "along">>;
export const sideOf = (side: Side) => (side === "left" ? 1 : -1);
export const ways = (g: number, [x, y, z]: Way) =>
	new Vector3(g * x, y, z).normalize();

/** The turns that bring one palm to a place of the person's own frame. */
export function palmAt(
	bones: Bones,
	built: Pick<Built, "hands">,
	side: Side,
	palm: Vector3,
	{ into, along, ...how }: Omit<Put, "at">,
) {
	const g = sideOf(side);
	const to = ways(g, along);
	return arm(
		bones,
		built,
		side,
		{ palm, into: ways(g, into), along: to },
		{ aside: 40, curl: 0.4, firm: 1, along: to, ...how },
	);
}
/** The same, said from the shoulder. */
export function put(bones: Bones, built: Built, side: Side, how: Put) {
	const [out, up, ahead] = how.at;
	const palm = bones
		.at(`${side}_arm`)
		.addScaledVector(new Vector3(sideOf(side) * out, up, ahead), built.arm);
	return palmAt(bones, built, side, palm, how).turns;
}
