/**
 * What is in the air where copper grinds on a ring that turns: small lightning that clings to the ring behind each brush
 * and leaps off it, the light of it, and sparks that are torn off the way that the ring goes. By the seconds that it has
 * run alone.
 */
import { Group, Vector3 } from "three";
import { randomOf } from "../../algorithms/random";
import type { V } from "../../algorithms/vector";
import { type Arc, drawnArcs } from "../../parts/elements/arcs";
import { createSparks } from "../../parts/elements/sparks";
import type { Shine } from "../../parts/shine";
import type { Runs } from "./running";

/** Where the brushes lie on the ring, in the model's own file, and how high that is on which the sparks fall. */
export type Grinds = { brushes: readonly V[]; down: number };

/** Seconds from when it runs until all of it is there. */
const COMES = 0.5;
/** At each brush: arcs that cling to the ring, and that leap off it; and sparks in the air at once. */
const [CLING, LEAP, SPARKS] = [4, 3, 54];
/** By how many metres the arcs are thrown about, and how fast the sparks are at the most, in metres a second. */
const [SIZE, FAST] = [0.1, 1.5];
/** The light of it on what stands near. */
const GIVES: V = [0.045, 0.045, 0.055];

/** `middle`: where the middle of the whole is in its file. */
export function grinding(
	{ at, turns }: Runs,
	{ brushes, down }: Grinds,
	middle: V,
) {
	const round = new Group();
	round.matrixAutoUpdate = false;
	const own = (it: V) => new Vector3(...it).sub(new Vector3(...middle));
	const axle = own(at);
	const all = brushes.flatMap((brush, i) => {
		const chance = randomOf(i, 311);
		const from = own(brush);
		const arm = from.clone().sub(axle).setZ(0);
		/** A place on the ring, so many radians on from the brush as it turns. */
		const on = (angle: number, out = 1) =>
			arm
				.clone()
				.applyAxisAngle(new Vector3(0, 0, 1), -Math.sign(turns) * angle)
				.multiplyScalar(out)
				.add(new Vector3(axle.x, axle.y, from.z + 0.03 * (chance() - 0.35)));
		const way = arm
			.clone()
			.applyAxisAngle(new Vector3(0, 0, 1), (-Math.sign(turns) * Math.PI) / 2)
			.normalize();
		const arcs = Array.from({ length: CLING + LEAP }, (_, k): Arc => {
			const clings = k < CLING;
			const to = clings ? on(0.6 + 1.3 * chance(), 1.03) : on(0.9, 1.5);
			if (!clings)
				to.addScaledVector(way, 0.02 + 0.05 * chance()).add(
					new Vector3(chance() - 0.5, chance() - 0.5, chance()).multiplyScalar(
						0.05,
					),
				);
			const out = arm
				.clone()
				.normalize()
				.multiplyScalar(0.012 + 0.016 * chance());
			return { from, to, out, own: chance() };
		});
		return [
			drawnArcs(arcs, { middle: from, size: SIZE }),
			createSparks({
				from,
				way,
				down: down - middle[1],
				fast: FAST,
				many: SPARKS,
				chance,
			}),
		];
	});
	round.add(...all.map(({ object }) => object));
	const much = (seconds: number) => {
		const t = Math.min(1, Math.max(0, seconds / COMES));
		return t * t * (3 - 2 * t);
	};
	return {
		/** To be where the thing is. */
		round,
		set(seconds: number) {
			for (const it of all) it.set(seconds, much(seconds));
		},
		/** What falls of it on what is near, from the middle of the whole. */
		light(seconds: number): Shine {
			// (It goes up and down slowly: it is not to flicker.)
			const now = much(seconds) * (0.86 + 0.14 * Math.sin(seconds * 5.3));
			const [r, g, b] = GIVES;
			return {
				at: [axle.x, axle.y, axle.z + 0.24],
				colour: [r * now, g * now, b * now],
				dark: 0,
			};
		},
		dispose() {
			round.removeFromParent();
			for (const it of all) it.dispose();
		},
	};
}
