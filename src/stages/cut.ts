/**
 * A stage cut out of a place (../places): of a garden or a town that a theme goes through, the few metres that a
 * script is played on, and what is seen from there. The place stands still, and is looked at from wherever the script
 * says; whoever comes onto the stage is lit as the place is.
 */
import { Group, type Vector3, type WebGLRenderer } from "three";
import {
	type Atmosphere,
	atmosphere,
	inputsOf,
} from "../parts/climate/atmosphere";
import { drawAhead } from "../parts/compile-ahead";
import { type Place, poseFrom } from "../places/place";
import type { Sight } from "../parts/sights";
import type { StagePlan, Time } from "../play";
import type { MakeStage, Seen, StageDrawn, Standing } from "../player/drawn";
import { createActors, type Surroundings } from "./actors";

export type Cut = Pick<StageDrawn, "groundAt" | "waterAt"> & {
	/** What tells this stage's programs from another's. */
	name: string;
	plan: StagePlan;
	/** Loads what the place is drawn with. `sights`: what its shots look through, for nothing to grow up there. */
	load(
		renderer: WebGLRenderer,
		seed: number,
		sights: readonly Sight[],
	): Promise<Place>;
	/** Where the stage's middle lies in the world, whose axes it shares. */
	at: readonly [x: number, z: number];
	/** Metres along the way through the place to where one stands: what is round there gets made. */
	along: number;
	/** How much more of a night's light eyes make out that have got used to it: what a place itself does not allow for. */
	used: number;
	/** The lamps of the place on whoever is there, by the values that its shaders share. */
	lamps?: (shared: Record<string, { value: unknown }>) => Surroundings["lamps"];
} & Pick<Surroundings, "beyond" | "floor">;

/** A day in April. (Of the date only the moon and what grows hang on it.) */
const DAY = new Date(Date.UTC(2026, 3, 12, 3));
function lightAt(time: Time, used: number): Atmosphere {
	const light = atmosphere(
		inputsOf(DAY, { time, season: "spring", weather: "clear" }),
	);
	const much = 1 + used * light.night;
	const more = ([r, g, b]: Atmosphere["skyAmbient"]) =>
		[r * much, g * much, b * much] as Atmosphere["skyAmbient"];
	return {
		...light,
		skyAmbient: more(light.skyAmbient),
		groundAmbient: more(light.groundAmbient),
	};
}
/** The pictures are as wide as this for their height. */
const WIDE = 16 / 9;
/** What a stage's shots look at, from where they do: all that stands there, from its feet on. */
const sightsOf = (
	{ shots }: StagePlan,
	[ox, oz]: Cut["at"],
): readonly Sight[] =>
	Object.values(shots).map(({ eye: [x, up, z], to: [tx, , tz], fov }) => ({
		eye: [x + ox, z + oz],
		to: [tx + ox, tz + oz],
		up,
		low: 0,
		half:
			Math.tan((fov * Math.PI) / 360) * WIDE * Math.hypot(tx - x, tz - z, up),
	}));

export const cutOut =
	(cut: Cut): MakeStage =>
	(renderer, { seed }) => {
		const { plan, along, at } = cut;
		const lights = new Map<Time, ReturnType<typeof lightAt>>();
		const size: [width: number, height: number, pixels: number] = [1, 1, 1];
		let made:
			{ place: Place; actors: ReturnType<typeof createActors> } | undefined;
		let making: Promise<void> | undefined;
		/** Where whoever comes waits until there is something to stand on. */
		const waiting = new Group();
		let gone = false;

		function draw(
			{ eye, to, fov }: Seen,
			second: number,
			time: Time,
			standing?: readonly Standing[],
		) {
			if (!made) return;
			const { place, actors } = made;
			const light = lights.get(time) ?? lightAt(time, cut.used);
			lights.set(time, light);
			const own = place.on?.(light) ?? light;
			// (Said before the place says it: they are turned to it first.)
			(place.people!.shared.uSunDir!.value as Vector3).set(...own.sun);
			actors.update(own, standing);
			place.lens(fov);
			const [there, towards] = [eye, to].map(
				([x, y, z]) => [x + at[0], y, z + at[1]] as const,
			);
			place.draw(poseFrom(there!, towards!, along), second, light, true);
		}
		async function make() {
			const place = await cut.load(renderer, seed, sightsOf(plan, at));
			if (gone) return place.dispose();
			place.settle(...at);
			place.resize(...size);
			const { into, casters, shared, map } = place.people!;
			const actors = createActors(
				renderer,
				into,
				casters,
				shared,
				{ cast: true, shaded: true, lines: true },
				{
					name: cut.name,
					shadow: map,
					beyond: cut.beyond,
					floor: cut.floor,
					...(cut.lamps && { lamps: cut.lamps(shared) }),
				},
				cut,
			);
			actors.group.add(...waiting.children);
			made = { place, actors };
		}

		return {
			get actors() {
				return made?.actors.group ?? waiting;
			},
			groundAt: cut.groundAt,
			waterAt: cut.waterAt,
			async prepare() {
				// (What failed once may not fail again.)
				making ??= make().catch((reason: unknown) => {
					making = undefined;
					throw reason;
				});
				await making;
				for (const shot of Object.values(plan.shots)) {
					if (gone) return;
					await drawAhead(renderer, () => draw(shot, 0, "day"));
				}
			},
			resize(...asked) {
				size.splice(0, 3, ...asked);
				made?.place.resize(...size);
			},
			draw,
			dispose() {
				gone = true;
				made?.actors.dispose();
				made?.place.dispose();
			},
		};
	};
