import type { Route } from "../../places/railway/route";

/** In metres and seconds: cruising speed, about 80 km/h; braking and pulling away; how long the train waits at a station. */
export const CRUISE = 22;
const BRAKE = 1.1;
const PULL = 0.9;
export const DWELL = 9;

/**
 * Where the train is and how fast it goes: cruising, braking into each station so it stops at the
 * platform's middle, waiting there, and pulling away again.
 */
export function createRide(route: Route, start = 0) {
	let distance = start;
	let speed = CRUISE;
	let wait = 0;
	/** The stop the train stood at last; it pulls away from it without braking again. */
	let left = Number.NEGATIVE_INFINITY;
	return {
		get distance() {
			return distance;
		},
		get speed() {
			return speed;
		},
		/** True while the train stands at a platform. */
		get waiting() {
			return wait > 0;
		},
		step(seconds: number) {
			let dt = Math.min(Math.max(seconds, 0), 0.25);
			if (wait > 0) {
				wait -= dt;
				speed = 0;
				if (wait > 0) return;
				dt = -wait;
				wait = 0;
			}
			const from = Math.max(distance, left + 1);
			// Braking from CRUISE takes ~220 m; only look 600 m ahead so riding never scans unboundedly.
			let stop = Number.POSITIVE_INFINITY;
			for (const event of route.between(from, from + 600)) {
				if (event.kind === "station") {
					const middle = (event.start + event.end) / 2;
					if (middle >= from) {
						stop = middle;
						break;
					}
				}
			}
			const ahead = stop - distance;
			const limit = Number.isFinite(ahead)
				? Math.min(CRUISE, Math.sqrt(2 * BRAKE * Math.max(ahead, 0)))
				: CRUISE;
			speed = speed < limit ? Math.min(limit, speed + PULL * dt) : limit;
			// The last metres are crawled, not approached for ever.
			const moved =
				Math.max(speed, Number.isFinite(ahead) && ahead > 0 ? 0.6 : 0) * dt;
			if (moved >= ahead && ahead >= 0) {
				distance = stop;
				speed = 0;
				wait = DWELL;
				left = stop;
				return;
			}
			distance += moved;
		},
	};
}
