import {
	Group,
	type IUniform,
	type PerspectiveCamera,
	type Vector2,
	type Vector3,
} from "three";
import type { Atmosphere } from "../climate/atmosphere";
import type { V } from "../vector";
import { createFlocks } from "./flocks";
import { createLow, type Low } from "./low-three";
import { createSmoke } from "./smoke-three";
import type { Span, TourRoad } from "./tour";

/** What stirs in a garden: birds over it, ferns and reeds, the smoke of incense. `group` goes into its scene. */
export function createAlive(options: {
	uniforms: Record<string, IUniform>;
	light: string;
	base: Vector2;
	seed: number;
}) {
	const { base } = options;
	const low = createLow(options);
	const smoke = createSmoke(options);
	const flocks = createFlocks(options.uniforms, options.seed);
	const group = new Group();
	group.add(low.group, smoke.group, flocks.group);
	return {
		group,
		/** What no water shows. */
		hidden: [flocks.group, smoke.group] as const,
		/** Has `what` stand by a piece of the way whose places count from `origin`; answers how to take it all away. */
		stand(
			origin: readonly [number, number],
			what: { low?: readonly Low[]; smoke?: readonly V[] },
		): (() => void)[] {
			return [
				...(what.low ? [low.stand(origin, what.low)] : []),
				...(what.smoke ?? []).map(([x, y, z]) =>
					smoke.rise([x + origin[0], y, z + origin[1]]),
				),
			];
		},
		rebase() {
			low.rebase();
			smoke.rebase();
		},
		/** Another road. */
		clear: flocks.clear,
		/** Before each picture: `about` is what of `road` there is. */
		light(
			day: Atmosphere,
			clock: number,
			place: Vector3,
			forward: Vector3,
			camera: PerspectiveCamera,
			road: TourRoad,
			about: Iterable<Span>,
		) {
			low.light(day.season, place);
			smoke.light(day);
			flocks.light(day, clock, place, forward, base, camera, road, about);
		},
		dispose() {
			for (const one of [low, smoke, flocks]) one.dispose();
		},
	};
}
