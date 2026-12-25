/** A room that is made from values (../../rooms), as a stage draws it: any plan, also one that was written by hand. */
import {
	ClampToEdgeWrapping,
	Data3DTexture,
	LinearFilter,
	RGBAFormat,
	UnsignedByteType,
	Vector3,
} from "three";
import {
	boundsOf,
	leadsIn,
	lightsOf,
	type Opening,
	type Piece,
	type Sight,
	sightOf,
} from "../../algorithms/rooms";
import { randomOf } from "../../algorithms/random";
import { type Outside, planOutside } from "../../algorithms/outside";
import { pause } from "../../parts/compile-ahead";
import { createOutside } from "../../parts/outside/three";
import { type RoomStuff, roomTable } from "../../parts/rooms/kinds";
import type { StagePlan } from "../../play";
import type { MakeStage } from "../../player/drawn";
import { buildRoom, type Planned } from "../../rooms";
import type { Top } from "../contact";
import { type Room, roomStage } from "../room";
import { roomVertex, skyVertex, shownGlsl } from "../room-glsl";
import { heapsOf, type Standing } from "./build";
import { lampLights, type Light, lightOf, litAt } from "./light";
import { type Lit, shadersOf, shadowMapOf, skyFragment } from "./shaders";

function mapOf({ data, size }: Sight) {
	const map = new Data3DTexture(data, ...size);
	map.format = RGBAFormat;
	map.type = UnsignedByteType;
	map.minFilter = map.magFilter = LinearFilter;
	map.wrapS = map.wrapT = map.wrapR = ClampToEdgeWrapping;
	map.needsUpdate = true;
	return map;
}
/** Nobody who looks in is rained on. */
const BEFORE = 12;

/** A paper screen admits light. Only an open one would show the view behind it.
 * Sectional gates may have glazed panels even when shut. */
function seesOutside(opening: Opening) {
	const { kind, open = 0 } = opening;
	return (
		!leadsIn(opening) && (open > 0 || (kind !== "shoji" && kind !== "lattice"))
	);
}

/** What stands in it besides: its pieces, what it takes of the light on the floor, and what a thing can lie on. */
export type Furnished = {
	pieces: readonly Piece<RoomStuff>[];
	standing: readonly Standing[];
	tops: readonly Top[];
};
/** `toggled`: its lamps go by the fixture `light` of the stage, and not by the hour alone. */
export function roomDrawn(
	planned: Planned,
	stage: StagePlan,
	{
		furnished,
		toggled = false,
		view,
	}: { furnished?: Furnished; toggled?: boolean; view?: Outside } = {},
): MakeStage {
	return roomStage((): Room<Light> => {
		const built = buildRoom(planned);
		const { left, right, back, front } = boundsOf(planned.outline);
		const top = planned.high + planned.ceiling.rise;
		const middle = [(left + right) / 2, 1.2, (back + front) / 2] as const;
		/** From there to what is farthest from it. */
		const reach = Math.max(
			...planned.outline.map(([x, z]) =>
				Math.hypot(x - middle[0], z - middle[2], Math.max(1.2, top - 1.2)),
			),
		);
		// (Many lamps are each a little weaker, or the room would be the brighter for each.)
		const share = Math.max(1, built.lamps.length) ** -0.55;
		const lamps = built.lamps.map(({ kind, ...own }): Lit => {
			const { colour, much } = lampLights[kind];
			return { ...own, colour, much: much * share };
		});
		const lights = lightsOf(planned);
		const sight = sightOf(
			planned,
			lights,
			lamps.map(({ at }) => at),
		);
		const map = mapOf(sight);
		const yard = planned.walls.some(({ openings }) =>
			openings.some(({ is }) => is === "gate"),
		);
		const outside =
			view && planned.walls.some(({ openings }) => openings.some(seesOutside))
				? createOutside(
						planOutside(
							{ ...view, clear: Math.hypot(right - left, front - back) / 2 },
							view.outsideSeed,
						),
						middle,
						yard,
						shownGlsl,
					)
				: undefined;
		const shadow = shadowMapOf(reach);
		const { fragment, people } = shadersOf(shadow, lights, lamps, sight);
		const own = {
			...outside?.uniforms,
			uSight: { value: map },
			uLamp: { value: 0 },
			uLampShown: { value: 0 },
			uLampBounce: { value: new Vector3() },
		};
		const light = lightOf(
			planned,
			lamps.reduce((sum, { much }) => sum + much, 0),
			view,
		);
		return {
			name: `room ${JSON.stringify([lights, lamps, sight.size, sight.from, reach, yard])}`,
			plan: stage,
			shadow,
			middle,
			stuffs: roomTable,
			tops: furnished?.tops ?? [],
			dry: {
				left: left - planned.thick,
				right: right + planned.thick,
				back: back - planned.thick,
				front: front + BEFORE,
				eaves: top,
			},
			shaders: {
				room: { vertex: roomVertex, fragment },
				sky: {
					vertex: skyVertex,
					fragment: outside?.sky ?? skyFragment(yard),
					afterOpaque: !!outside,
				},
			},
			own,
			set({ lamp, shown, lampBounce, outside: air }, second) {
				outside?.set(air, second);
				own.uLamp.value = lamp;
				own.uLampShown.value = shown;
				own.uLampBounce.value.set(...lampBounce);
			},
			light: (hour, turned) =>
				light(
					hour,
					toggled
						? (turned.get("light") ?? 0)
						: Number(litAt(planned, hour.time)),
				),
			onPeople: 0.4,
			beyond: 0.7,
			floor: [0.5, 0.42, 0.34],
			lamps: {
				glsl: people,
				uniforms: { uLampShown: own.uLampShown, uSight: own.uSight },
			},
			async build(seed, shared) {
				await pause();
				const { pieces = [], standing } = furnished ?? {};
				const heaps = heapsOf(
					{ ...built, pieces: [...built.pieces, ...pieces] },
					randomOf(seed, 307),
					standing,
				);
				const scenery = outside?.build(shared);
				return {
					...heaps,
					more: scenery?.meshes,
					dispose: () => {
						map.dispose();
						scenery?.dispose();
					},
				};
			},
		};
	});
}
