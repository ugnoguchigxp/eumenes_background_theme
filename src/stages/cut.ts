/**
 * A stage cut out of a place (../places): of a garden or a town that a theme goes through, the few metres that a
 * script is played on, and what is seen from there. The place stands still, and is looked at from wherever the script
 * says; whoever comes onto the stage is lit as the place is.
 */
import { Group, type Vector3, type WebGLRenderer } from "three";
import { drawAhead } from "../parts/compile-ahead";
import { type Place, poseFrom } from "../places/place";
import type { Shine } from "../parts/shine";
import type { StageCue } from "../parts/stage-light";
import type { Sight } from "../algorithms/sights";
import type { Hour, StagePlan } from "../play";
import type { MakeStage, Seen, StageDrawn, Standing } from "../player/drawn";
import { createActors, type Surroundings } from "./actors";
import { lightAt, madeOut, type Own, perHour } from "./hours";
import { createSpotSheet } from "./spot-sheet";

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
	/** What of its light the place itself does not allow for. */
	light: Own;
	/** The lamps of the place on whoever is there, by the values that its shaders share. */
	lamps?: (shared: Record<string, { value: unknown }>) => Surroundings["lamps"];
} & Pick<Surroundings, "beyond" | "floor">;

/** What it is made ready in. */
const FIRST: Hour = { time: "day", weather: "clear" };
/** The pictures are as wide as this for their height. */
const WIDE = 16 / 9;
/** What a stage's shots look at, from where they do: all that stands there, from its feet on. */
export const sightsOf = (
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
		const lights = perHour((hour) => lightAt(hour, cut.light));
		const size: [width: number, height: number, pixels: number] = [1, 1, 1];
		let made:
			| {
					place: Place;
					actors: ReturnType<typeof createActors>;
					spotSheet: ReturnType<typeof createSpotSheet>;
			  }
			| undefined;
		let making: Promise<void> | undefined;
		/** Where whoever comes waits until there is something to stand on. */
		const waiting = { group: new Group(), air: new Group() };
		let gone = false;

		function draw(
			{ eye, to, fov }: Seen,
			second: number,
			hour: Hour,
			standing?: readonly Standing[],
			_turned?: ReadonlyMap<string, number>,
			shines?: readonly Shine[],
			cue?: StageCue,
		) {
			if (!made) return;
			const { place, actors, spotSheet } = made;
			const { seen: light, people, least } = lights(hour);
			const own = place.on?.(people) ?? people;
			// (Said before the place says it: they are turned to it first.)
			(place.people!.shared.uSunDir!.value as Vector3).set(...own.sun);
			actors.update(madeOut(own, least), standing, shines, cue?.light);
			spotSheet.lay(cue?.spot);
			place.lens(fov);
			const [there, towards] = [eye, to].map(
				([x, y, z]) => [x + at[0], y, z + at[1]] as const,
			);
			place.draw(
				poseFrom(there!, towards!, along),
				second,
				light,
				true,
				0,
				cue?.grade,
			);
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
			actors.group.add(...waiting.group.children);
			// (Three.js takes offence at being given nothing; and whoever goes to the other is no longer among these.)
			for (const one of waiting.air.children.slice()) actors.air.add(one);
			const spotSheet = createSpotSheet(into, cut);
			made = { place, actors, spotSheet };
		}

		return {
			get actors() {
				return (made?.actors ?? waiting).group;
			},
			get air() {
				return (made?.actors ?? waiting).air;
			},
			groundAt: cut.groundAt,
			waterAt: cut.waterAt,
			async prepare(progress) {
				// (What failed once may not fail again.)
				making ??= make().catch((reason: unknown) => {
					making = undefined;
					throw reason;
				});
				await making;
				if (gone) return;
				progress?.(1);
				for (const [index, shot] of Object.values(plan.shots).entries()) {
					await drawAhead(renderer, () => draw(shot, 0, FIRST));
					if (gone) return;
					progress?.(index + 2);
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
				made?.spotSheet.dispose();
				made?.place.dispose();
			},
		};
	};
