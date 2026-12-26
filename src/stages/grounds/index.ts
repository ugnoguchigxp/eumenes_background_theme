/**
 * A square, a street, steps, a quay or a park (./presets.ts), with whatever is asked for round it: drawn in the
 * frame that all stages under the open sky have (../open.ts).
 */
import { Mesh, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import {
	type GroundPlan,
	type Layout,
	landOf,
	layouts,
	planned,
} from "../../algorithms/grounds";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { common, groundNoise } from "../../parts/climate/glsl";
import { builtFragment, builtVertex } from "../../parts/grounds/built";
import { floorGlsl, layersOf } from "../../parts/floors/glsl";
import { floorValues } from "../../parts/floors/three";
import { floorFragment, floorVertex } from "../../parts/grounds/floor";
import { LAMPS, lampsGlsl } from "../../parts/grounds/lamps";
import { calm, type Finish } from "../../parts/post";
import { gently } from "../../algorithms/vector";
import { createOpenWater } from "../../parts/waters/open";
import type { MakeStage } from "../../player/drawn";
import type { Own } from "../hours";
import { type Asked, openStage } from "../open";
import { groundVertex, hillsFragment } from "../open-hills";
import { lighting } from "../open-light";
import { createMirrorWater } from "../open-water";
import { floorFor } from "./floors";
import { createLowSun } from "./low-sun";
import { growing, sortsOf } from "../open-growing";
import { beyondGlsl } from "../open-beyond";
import { createLying, overhead } from "../open-lying";
import { groundPlans } from "./plan";
import { planFor, type PresetName, presets, sceneryOf } from "./presets";
import { builtGeometry } from "../../parts/grounds/shape";
import { groundGeometries, waterGeometry } from "../open-built";
import { townOf } from "./town";
import { faceOf } from "./water-face";
import { bridgeOf } from "./waterside";

/** Behind whoever watches, to their left, it shines on the faces and on the fronts at the back; ahead of them, to their right, one sees it. */
const SUNSETS = { behind: 165, ahead: -68 } as const;
const own: Own = {
	sunset: SUNSETS.behind,
	day: 1.35,
	night: { sky: 2.7, moon: 2.6 },
	moon: 0.46,
	least: [0.76, 0.82],
	shade: 0.82,
	lamps: 0.75,
};
/** Along the foot of walls and round what stands on the ground it is dark. */
const finish: Finish = {
	...calm,
	shade: { strength: 0.45, wide: 0.5, reach: 30, even: true },
};
/** What a lamp gives, as the eye has it once it is dark; and so many metres far. */
const [LAMPLIGHT, FAR] = [[1.05, 0.78, 0.47], 9] as const;
const lampsIn = ({ night }: Atmosphere) =>
	Math.min(1, Math.max(0, (night - 0.15) / 0.5));
/** What the land is where nothing is laid. */
const landUnder = ({ floor, beyond, town }: GroundPlan["scenery"]) =>
	floor === "sand" ||
	(beyond === "sea" && floor === "earth" && town === "adobe")
		? "sand"
		: town === "adobe"
			? "earth"
			: "turf";
/** The colour that the ground throws up on those who stand on it. */
const floorOf = (floor: GroundPlan["scenery"]["floor"]) =>
	floor === "grass" ? [0.36, 0.4, 0.28] : [0.45, 0.42, 0.37];

export const createGround =
	(name: PresetName): MakeStage =>
	(renderer, asked) => {
		const { layout, look } = presets[name];
		const plan = planned(layout, sceneryOf(name, asked.values), look);
		const land = landOf(plan);
		const { floor, beyond } = plan.scenery;
		const lamps = {
			uLampAt: {
				value: Array.from({ length: LAMPS }, (_, k) => {
					const lamp = plan.lamps[k];
					return lamp
						? new Vector4(
								lamp.x,
								(lamp.up ?? land.at(lamp.x, lamp.z)) + lamp.high,
								lamp.z,
								FAR,
							)
						: new Vector4(0, 0, 0, 0);
				}),
			},
			uLampColour: { value: new Vector3() },
		};
		const stage: Asked = {
			own: { ...own, sunset: SUNSETS[plan.scenery.sunset] },
			finish,
			middle: new Vector3(0, 0, -7),
			clear: beyond === "mountains" ? 2.4 : 1,
			far: 14000,
			grass: 0.1,
			surroundings: {
				name: "ground",
				beyond: 2.2,
				floor: floorOf(floor) as [number, number, number],
				lamps: {
					glsl: `${lampsGlsl}\nvec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) { return lampsAt(at, way); }`,
					uniforms: lamps,
				},
			},
			shots: Object.values(
				planFor(name, asked.values).shots ?? groundPlans[layout].shots,
			),
			sorts: sortsOf(plan),
			land({ scene, renderer, shared, sky }) {
				const uniforms = Object.assign(shared, lamps, {
					uMeadow: { value: new Vector2(-1, 1) },
				});
				const shapes = groundGeometries(plan, land);
				const town = builtGeometry(townOf(plan, land));
				const looks = new ShaderMaterial({
					uniforms,
					vertexShader: builtVertex,
					fragmentShader: builtFragment(lighting, overhead),
				});
				// What of a bridge goes up: each piece about the line that it is hung on.
				const leaves = (bridgeOf(plan)?.moves ?? []).map((it) => {
					const [x, y] = it.hangs ? [0, 0] : it.at;
					const mesh = new Mesh(
						builtGeometry([{ shape: it.shape, x: -x, y: -y, z: 0, turn: 0 }]),
						looks,
					);
					return { ...it, mesh };
				});
				const lying = createLying(scene, uniforms, {
					plan,
					walks: layouts[layout],
					land,
					town,
					leaves: leaves.map(({ mesh, at, hangs }) => ({
						mesh,
						x: plan.bridge!.x + (hangs ? 0 : at[0]),
						y: hangs ? 0 : at[1],
						z: plan.bridge!.z,
					})),
				});
				const pieces = floorFor(floor);
				const face = pieces && floorValues(pieces.surface, pieces.colours);
				const near = new Mesh(
					shapes.near,
					new ShaderMaterial({
						uniforms: face ? { ...uniforms, ...face.uniforms } : uniforms,
						vertexShader: floorVertex(`${common}\n${groundNoise}`, overhead),
						fragmentShader: floorFragment(
							lighting,
							overhead,
							floor,
							pieces && floorGlsl(layersOf(pieces.surface)),
							landUnder(plan.scenery),
							land.by && (land.by.sheer ? "cut" : "slope"),
						),
					}),
				);
				const far = new Mesh(
					shapes.far,
					new ShaderMaterial({
						uniforms,
						vertexShader: groundVertex,
						fragmentShader: hillsFragment(0.7, beyondGlsl(plan.scenery)),
						polygonOffset: true,
						polygonOffsetFactor: 2,
						polygonOffsetUnits: 8,
					}),
				);
				const drawn = [
					new Mesh(town, looks),
					...leaves.map(({ mesh }) => mesh),
					near,
					far,
				];
				const water =
					land.water === undefined || land.by
						? undefined
						: createOpenWater(renderer, uniforms, sky.picture, false);
				if (water)
					drawn.push(
						new Mesh(
							waterGeometry(land, land.water!, beyond !== "lake"),
							beyond === "lake" ? water.materials.river : water.materials.sea,
						),
					);
				for (const [k, mesh] of drawn.entries()) {
					mesh.frustumCulled = false;
					mesh.renderOrder = k + 1;
				}
				scene.add(...drawn);
				const lowSun =
					plan.scenery.sunset === "ahead"
						? createLowSun(shared.uSunDir!)
						: undefined;
				if (lowSun) scene.add(lowSun.mesh);
				const mirror =
					land.by &&
					createMirrorWater(
						scene,
						uniforms,
						faceOf(
							land,
							land.by,
							(layouts[layout] as Layout).water?.is === "river",
						),
					);
				/** What of it is water: a wet ground does not throw that back. */
				const waters = [
					...(water ? [drawn.at(-1)!] : []),
					...(mirror ? [mirror.face] : []),
				];
				return {
					groundAt: land.stands,
					waterAt: () => land.water ?? -99,
					treads: {
						keeps: ({ weather }) =>
							weather === "snow" ? plan.scenery.snow > 0 : floor === "sand",
						set: (steps, landed, { weather }) =>
							lying.treads.set(
								steps,
								landed,
								weather === "snow" ? "snow" : "sand",
							),
					},
					bedAt: land.at,
					over: lying.over,
					casts: [town],
					moving: leaves.map(({ mesh }) => mesh),
					turn(turned) {
						const much = gently(turned.get("drawbridge") ?? 0);
						lying.tilt(much);
						for (const { mesh, at, most, hangs } of leaves) {
							const [c, s] = [Math.cos(most * much), Math.sin(most * much)];
							const [x, y] = at;
							// (What hangs goes where the end that it hangs from does.)
							const gone = hangs
								? ([c * x - s * y - x, s * x + c * y - y] as const)
								: at;
							mesh.position.set(
								plan.bridge!.x + gone[0],
								gone[1],
								plan.bridge!.z,
							);
							mesh.rotation.z = hangs ? 0 : most * much;
						}
					},
					trees: () => growing(plan, land),
					light(day) {
						const on = lampsIn(day);
						lamps.uLampColour.value.set(...LAMPLIGHT).multiplyScalar(on);
						lying.set(day);
						lowSun?.light(day);
					},
					water({ eye, camera, second, day, standing }) {
						water?.update([0, 0], [...eye], second, day, {
							sea: 24,
							river: 60,
						});
						mirror?.wade(standing.flatMap(({ bulks }) => bulks));
						lying.reflect(
							renderer,
							camera,
							day,
							[near, far, ...waters, ...sky.meshes],
							() =>
								mirror?.reflect(
									renderer,
									camera,
									[lying.splashes, ...sky.meshes],
									day.rain > 0.3,
								),
						);
					},
					dispose() {
						for (const { geometry, material } of drawn) {
							geometry.dispose();
							material.dispose();
						}
						water?.dispose();
						mirror?.dispose();
						lying.dispose();
						lowSun?.dispose();
						face?.dispose();
					},
				};
			},
		};
		return openStage(
			renderer,
			asked,
			{ cast: true, shaded: true, lines: true },
			stage,
		);
	};
