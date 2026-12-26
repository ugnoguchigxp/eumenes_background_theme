/** What stands in a room for people to act at: its table, and cushions where they sit on the floor. (Stools and the switch are props, which one uses.) */
import {
	type Frame,
	moved,
	onItself,
	type Piece,
} from "../../algorithms/rooms";
import { meshOf, solid } from "../../algorithms/solid";
import type { RoomStuff } from "../../parts/rooms/kinds";
import type { Planned } from "../../rooms";
import { cushion } from "../../things/kit/soft";
import { table } from "../../things/table";
import type { Furnished } from "./drawn";
import { faceOfRug, rugIn } from "./floors";
import type { Placed } from "./places";

/** A cushion to kneel on: wide, high and deep. */
const CUSHION = [0.56, 0.045, 0.6] as const;

/** `asked`: what is asked of the stage; of it a rug is meant here. */
export function furnish(
	planned: Planned,
	placed: Placed,
	asked: Readonly<Record<string, unknown>> = {},
): Furnished {
	const { finish } = planned;
	const { at, wide, deep, high } = placed.table;
	const { seats, low } = placed;
	const wood =
		low || finish.trim === "walnut" || finish.trim === "lacquer"
			? "walnut"
			: "oak";
	const pieces: Piece<RoomStuff>[] = [];
	const put = (
		name: string,
		stuff: RoomStuff,
		shape: Piece["shape"],
		frame: Frame,
	) =>
		pieces.push({
			name,
			role: "solid",
			stuff,
			shape: moved({ ...shape, extra: { on: onItself(shape, 0) } }, frame),
		});
	const { parts } = table({ wide, deep, high, wood });
	for (const { name, stuff, shape } of parts)
		put(`table-${name}`, stuff, shape, { at, turn: 0 });
	if (low) {
		const own = solid();
		cushion(own, [...CUSHION], (p) => p, { crown: 0.02 });
		const shape = meshOf(own);
		for (const seat of seats)
			put("cushion", "cushion-red", shape, { at: seat, turn: 0 });
	}
	const rug = rugIn(asked, planned, placed);
	const rugs = rug
		? rug.made.parts.flatMap(({ name, stuff, shape, laid }) => {
				const frame = { at: rug.middle, turn: rug.turn };
				if (laid)
					return [
						{
							shape: moved(shape, frame),
							face: faceOfRug(laid, rug.middle, rug.turn, rug.made.size[1]),
						},
					];
				put(`rug-${name}`, stuff, shape, frame);
				return [];
			})
		: [];
	return {
		pieces,
		rugs,
		standing: [
			{ at, half: [wide / 2, deep / 2], low: high - 0.05, high },
			...(low
				? seats.map((it) => ({
						at: it,
						half: [CUSHION[0] / 2, CUSHION[2] / 2] as const,
						low: 0,
						high: CUSHION[1],
					}))
				: []),
		],
		tops: [
			{
				high,
				left: at[0] - wide / 2,
				right: at[0] + wide / 2,
				back: at[1] - deep / 2,
				front: at[1] + deep / 2,
			},
		],
	};
}
