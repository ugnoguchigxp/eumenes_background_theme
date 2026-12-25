import type { IUniform, PerspectiveCamera, Vector3 } from "three";
import {
	aboutIn,
	type Haunt,
	type Passage,
	type Watcher,
} from "../birds/passing";
import { createSceneBirds } from "../birds/three";
import type { Atmosphere } from "../climate/atmosphere";
import { towerAt } from "./grounds";
import { besideOf, type Span, type TourRoad } from "./tour";

/** Now and then a kite wheels over the gardens, crows go home over them, or a few sparrows go by. */
const passage: Passage = {
	gap: [14, 45],
	most: 2,
	reach: 190,
	distance: 0.9,
	crowd: 0.8,
	slope: [0.12, 0.5],
	along: 0,
};
const birds: Haunt["birds"] = { kite: 0.9, crow: 1, sparrow: 1.4 };
/** Metres that what grows there reaches up, and a pagoda with what is about it; and how far one keeps off that. */
const WOODS = 12;
const TOWER = { high: 42, off: 15 } as const;
/** Seconds: what is longer from one picture to the next is no time that went by. */
const LONGEST = 0.25;

export function createFlocks(uniforms: Record<string, IUniform>, seed: number) {
	const flock = createSceneBirds({ uniforms, passage, seed });
	let last: { clock: number; x: number; z: number } | undefined;
	return {
		group: flock.group,
		/**
		 * Before each picture: `place` in the scene and which way one looks (`forward`), the scene's origin on the land, and
		 * what of the way `about` one there is.
		 */
		light(
			day: Atmosphere,
			clock: number,
			{ x, y, z }: Vector3,
			forward: Vector3,
			base: { x: number; y: number },
			camera: PerspectiveCamera,
			road: TourRoad,
			about: Iterable<Span>,
		) {
			// (None where one stays: a picture there hangs on its second alone, not on those before it.)
			if (road.kept) return;
			const now = { clock, x: x + base.x, z: z + base.y };
			const gone = last ? clock - last.clock : 0;
			const dt = gone > 0 && gone < LONGEST ? gone : 0;
			const velocity: Watcher["velocity"] =
				last && dt ? [(now.x - last.x) / dt, (now.z - last.z) / dt] : [0, 0];
			last = now;
			const towers = [...about]
				.filter(({ district }) => district === "pagoda")
				.map((span) => besideOf(road)(...towerAt(span), 0));
			const long = Math.hypot(forward.x, forward.z) || 1;
			flock.update(
				{
					eye: [now.x, y, now.z],
					forward: [forward.x / long, forward.z / long],
					half: Math.atan(
						Math.tan((camera.fov * Math.PI) / 360) * camera.aspect,
					),
					velocity,
				},
				{
					birds,
					lively: aboutIn(day),
					top: (px, pz) =>
						towers.some(
							([tx, , tz]) => Math.hypot(tx - px, tz - pz) < TOWER.off,
						)
							? TOWER.high
							: WOODS,
				},
				dt,
			);
		},
		clear() {
			flock.clear(seed);
			last = undefined;
		},
		dispose: flock.dispose,
	};
}
