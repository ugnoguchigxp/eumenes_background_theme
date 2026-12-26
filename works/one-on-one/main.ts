/**
 * 「一対一」 二人の打ち合い。よける、受ける、顔と腹を打たれる、よろける、そして力が抜けて倒れる。
 * 土ぼこり、汗のしぶき、蹴りの集中線の無い絵は `--take plain`。
 */
import { Vector3 } from "three";
import { people } from "../../film/people";
import type { Film } from "../../film/types";
import type { Hour } from "../../src/play";
import { createGround } from "../../src/stages/grounds";
import { view } from "./camera";
import { ash, bo } from "./cast";
import { effectsOf, type Strikes } from "./effects";
import { BLOWS, exchange, LONG } from "./exchange";
import { castFighters } from "../../film/fighting/body";
import { soundtrack } from "./heard";
import { eased } from "../../scripts/play/acting/turns";
import { clockOf, type Pace } from "../../film/fighting/tracks";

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
/**
 * Before the kick lands all goes slower and slower, while the leg comes round; the last of its way it goes at full speed
 * again, so that it hits as hard as it is.
 */
const SLOW = 0.15;
const SLOWS = [BLOWS.kick - 0.2, BLOWS.kick - 0.13] as const;
const SNAPS = BLOWS.kick - 0.02;
const RAMP = 8;
const slowly: Pace[] = Array.from({ length: RAMP }, (_, i) => {
	const at = (k: number) => SLOWS[0] + (k / RAMP) * (SLOWS[1] - SLOWS[0]);
	return { from: at(i), to: at(i + 1), rate: SLOW ** ((i + 0.5) / RAMP) };
});
const clock = clockOf(
	[
		...slowly,
		{ from: SLOWS[1], to: SNAPS, rate: SLOW },
		...lands
			.filter(({ still }) => still)
			.map(({ at, still }) => ({
				from: at + GIVES,
				to: at + GIVES + MOMENT,
				rate: MOMENT / still,
			})),
		{ from: BLOWS.kick, to: BLOWS.kick + 0.26, rate: 0.4 },
	],
	LONG,
);
/** Dust and sweat fly on so much slower while the two stand still. */
const DRIFTS = 0.3;
const flown = (second: number) =>
	lands.reduce((sum, { at, still }) => {
		const since = second - clock.film(at + GIVES);
		return sum + DRIFTS * Math.max(0, Math.min(still, since));
	}, clock.fight(second));
/** The lines are there while the kick stands, drawn anew for every other frame; behind the two it goes dark from the slow part on. */
function strikes(second: number, frame: number): Strikes {
	const [slow, hit] = [clock.film(SLOWS[0]), clock.film(BLOWS.kick)];
	const ends = clock.film(BLOWS.kick + GIVES + MOMENT);
	const lines = second < hit ? 0 : 1 - eased(second, ends, ends + 0.1);
	const dim =
		0.45 *
			eased(second, slow, slow + 0.35) *
			(1 - eased(second, ends, ends + 0.3)) +
		0.25 * lines;
	return { lines, dim, drawn: Math.floor(frame / 2) % 16 };
}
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

function film(
	name: Parameters<typeof createGround>[0],
	hour: Hour,
	plain = false,
): Film {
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
			const effects = effectsOf(
				fight,
				(at) => flown(clock.film(at)),
				seed,
				height,
			);
			const dispose = () => {
				effects.dispose();
				a.dispose();
				b.dispose();
				stage.dispose();
			};
			try {
				await stage.prepare(undefined, [hour]);
				stage.actors.add(a.object, b.object);
				if (!plain) stage.air.add(effects.object);
			} catch (error) {
				dispose();
				throw error;
			}
			let state = {};
			return {
				audio: soundtrack(clock.film, fight, clock.long),
				draw({ time, frame }) {
					const second = clock.fight(time);
					const now = fight.at(second);
					a.stand(now.ash, quivers(time, frame, "ash"));
					b.stand(now.bo, quivers(time, frame, "bo"));
					const { shot, ...from } = view(second, shaken(time));
					effects.set(flown(time), from.eye, strikes(time, frame));
					stage.draw(from, time, hour, [a.standing(), b.standing()]);
					state = { second, shot };
				},
				inspect: () => state,
				dispose,
			};
		},
	};
}

const evening = { time: "evening", weather: "clear" } as const;
export const takes = { plain: film("mud-village", evening, true) };
export default film("mud-village", evening);
