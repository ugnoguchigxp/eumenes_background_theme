/** 地震で揺れるカメラ。同じ部屋を、弱い・強い・激しいの3通りで撮り比べる。 */
import { quake, type QuakeValues } from "../../../film/quake";
import type { Film } from "../../../film/types";
import { createRoom } from "../../../src/stages/rooms";
import { roomFor } from "../../../src/stages/rooms/plan";

const seed = 12;
const values = { style: "western" };
const { wide } = roomFor(values).stage.shots;

const shot = (how: Omit<QuakeValues, "seed" | "lasts">): Film => ({
	duration: 8,
	fps: 30,
	size: [1920, 1080],
	seed,
	async create({ renderer, width, height }) {
		const stage = createRoom(renderer, { seed, values });
		stage.resize(width, height, 1);
		try {
			await stage.prepare();
		} catch (error) {
			stage.dispose();
			throw error;
		}
		const shake = quake({ seed, from: 0.5, lasts: 7, ...how });
		let state = {};
		return {
			draw({ time }) {
				const camera = shake.seen(wide!, time);
				stage.draw(camera, time, { time: "day", weather: "clear" });
				state = { jolt: shake.at(time), camera };
			},
			inspect: () => state,
			dispose: () => stage.dispose(),
		};
	},
});

export const takes = {
	weak: shot({ strength: 0.25, hz: 1.8, rough: 0.15 }),
	strong: shot({}),
	violent: shot({ strength: 2, hz: 3, rough: 0.45, rattles: 0.6 }),
};
export default takes.strong;
