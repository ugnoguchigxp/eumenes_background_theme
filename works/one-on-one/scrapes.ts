/** Where feet come down or turn on the ground, until one of the two lies there: it gives off dust, and is to be heard. */
import { Vector3 } from "three";
import { BLOWS } from "./exchange";
import type { Foot, Tracks } from "../../film/fighting/body";
import { spot } from "../../film/fighting/writing";
import type { Keyed } from "../../film/fighting/tracks";

/** `much`: how far it scraped over the ground, in metres. */
function ofFoot(keys: readonly Keyed<Foot>[], way: number) {
	const place = (foot: Foot) => {
		const [ahead, left] = spot(foot);
		return new Vector3(way * ahead, 0, -way * left);
	};
	return keys.slice(1).flatMap(({ at, is }, i) => {
		const last = keys[i]!.is;
		if ((is.up ?? 0) > 0.02) return [];
		const goes = place(is).sub(place(last));
		const turns = Math.abs((is.yaw ?? 0) - (last.yaw ?? 0)) * (Math.PI / 180);
		return [{ at, from: place(is), goes, much: goes.length() + 0.12 * turns }];
	});
}
export const scrapes = ({ ash, bo }: Record<"ash" | "bo", Tracks>) =>
	[
		...ofFoot(ash.left, 1),
		...ofFoot(ash.right, 1),
		...ofFoot(bo.left, -1),
		...ofFoot(bo.right, -1),
	]
		.filter(({ at, much }) => much >= 0.06 && at <= BLOWS.floor)
		.sort((a, b) => a.at - b.at);
