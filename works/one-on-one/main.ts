/** 「一対一」 二人の打ち合い。よける、受ける、顔と腹を打たれる、よろける、そして力が抜けて倒れる。 */
import { Vector3 } from "three";
import { people } from "../../film/people";
import type { Film } from "../../film/types";
import type { Hour } from "../../src/play";
import { createGround } from "../../src/stages/grounds";
import { view } from "./camera";
import { ash, bo } from "./cast";
import { BLOWS, exchange, LONG } from "./exchange";
import { castFighters } from "./fighter";
import { soundtrack } from "./heard";
import { clockOf } from "./tracks";

/** What lands stands still for so many seconds of the film, and moves the camera by so many metres. */
const lands = [
	{ at: BLOWS.straight, still: 0.07, moves: 0.012, on: "ash" },
	{ at: BLOWS.counter, still: 0.1, moves: 0.016, on: "bo" },
	{ at: BLOWS.belly, still: 0.13, moves: 0.022, on: "bo" },
	{ at: BLOWS.hook, still: 0.13, moves: 0.024, on: "bo" },
	{ at: BLOWS.kick, still: 0.2, moves: 0.035, on: "bo" },
	{ at: BLOWS.floor, still: 0, moves: 0.03, on: "bo" },
] as const;
/** So little of the fight goes by meanwhile; and so long after it has landed: whoever is hit has just begun to give. */
const MOMENT = 0.006;
const GIVES = 0.014;
const clock = clockOf(
	[
		...lands
			.filter(({ still }) => still)
			.map(({ at, still }) => ({
				from: at + GIVES,
				to: at + GIVES + MOMENT,
				rate: MOMENT / still,
			})),
		{ from: BLOWS.kick - 0.1, to: BLOWS.kick + 0.26, rate: 0.4 },
	],
	LONG,
);
/** What a blow does to the camera, so many seconds of the film after it. */
function shaken(second: number): [number, number, number] {
	let [x, y] = [0, 0];
	for (const { at, moves } of lands) {
		const since = second - clock.film(at);
		if (since < 0 || since > 0.6) continue;
		const much = moves * Math.exp(-since * 9);
		x += much * Math.sin(since * 47 + at);
		y += much * Math.cos(since * 61 + 2 * at);
	}
	return [x, y, 0];
}
/** Whoever is hit quivers while all stands still. */
function quivers(second: number, frame: number, who: "ash" | "bo") {
	const hit = lands.find(({ at, still, on }) => {
		const since = second - clock.film(at + GIVES);
		return on === who && since >= 0 && since < still;
	});
	return hit && new Vector3((frame % 2 ? 1 : -1) * 0.4 * hit.moves, 0, 0);
}

function film(name: Parameters<typeof createGround>[0], hour: Hour): Film {
	return {
		duration: clock.long,
		fps: 30,
		size: [1920, 1080],
		seed: 11,
		async create({ renderer, width, height, seed }) {
			const cast = castFighters(await people());
			const [a, b] = [cast(ash), cast(bo)];
			const fight = exchange(a.built, b.built);
			const stage = createGround(name)(renderer, { seed });
			stage.resize(width, height, 1);
			const dispose = () => {
				a.dispose();
				b.dispose();
				stage.dispose();
			};
			try {
				await stage.prepare(undefined, [hour]);
				stage.actors.add(a.object, b.object);
			} catch (error) {
				dispose();
				throw error;
			}
			let state = {};
			return {
				audio: soundtrack(clock.film),
				draw({ time, frame }) {
					const second = clock.fight(time);
					const now = fight.at(second);
					a.stand(now.ash, quivers(time, frame, "ash"));
					b.stand(now.bo, quivers(time, frame, "bo"));
					const { shot, ...from } = view(second, shaken(time));
					stage.draw(from, time, hour, [a.standing(), b.standing()]);
					state = { second, shot };
				},
				inspect: () => state,
				dispose,
			};
		},
	};
}

export default film("mud-village", { time: "evening", weather: "clear" });
