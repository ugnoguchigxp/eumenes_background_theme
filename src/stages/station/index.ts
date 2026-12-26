/** A station (../../algorithms/station) as a stage under the open sky (../open.ts): the station itself, and behind it the land that a square has too (../grounds). */
import {
	DoubleSide,
	Mesh,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4,
} from "three";
import { landOf } from "../../algorithms/grounds";
import { GROUND, type Light, lightOf, shaped } from "../../algorithms/station";
import { smooth } from "../../algorithms/vector";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { builtFragment, builtVertex } from "../../parts/grounds/built";
import { LAMPS, lampsGlsl } from "../../parts/grounds/lamps";
import { panesFragment } from "../../parts/grounds/panes";
import { calm, type Finish } from "../../parts/post";
import type { MakeStage } from "../../player/drawn";
import { growing, sortsOf } from "../grounds/growing";
import { beyondGlsl } from "../grounds/hills";
import { createLying, overhead } from "../grounds/lying";
import { around, builtGeometry, dug, sunk } from "../grounds/shapes";
import { townOf } from "../grounds/town";
import type { Own } from "../hours";
import { type Asked, openStage } from "../open";
import { groundVertex, hillsFragment } from "../open-hills";
import { lighting } from "../open-light";
import { going } from "./moving";
import { standsOn, stationSet, yardOf } from "./plan";

const own: Own = {
	sunset: 150,
	day: 1.3,
	night: { sky: 2.5, moon: 2.4 },
	moon: 0.46,
	least: [0.76, 0.82],
	shade: 0.82,
	lamps: 0.75,
};
/** Along the foot of walls, and where a roof meets what bears it, it is dark. */
const finish: Finish = {
	...calm,
	shade: { strength: 0.5, wide: 0.5, reach: 40, even: true },
};
/** How far a place lies under a roof: soft along its edges, and not on top of it. */
const SHELTER =
	"overheadAt(vWorld.xz).b * step(vWorld.y + 0.25, overheadAt(vWorld.xz).r)";
/** How much brighter it is under its lamps than on a street. */
const BRIGHT = 2.7;
/** How far a place is from the nearest lamp of a row. */
const farFrom = ({ x, z, apart, more }: Light, at: number, along: number) =>
	Math.hypot(at - Math.min(Math.max(at, x), x + apart * more), along - z);
const lampsIn = ({ night }: Atmosphere) =>
	Math.min(1, Math.max(0, (night - 0.15) / 0.5));

export const createStation =
	(name: string): MakeStage =>
	(renderer, asked) => {
		const set = stationSet(name, asked.values);
		const { plan, behind, walks, shots } = set;
		const yard = yardOf(plan);
		const bare = landOf(behind);
		const up = -GROUND;
		const land = {
			...bare,
			// (A line lies level, whatever the land about it does.)
			at: (x: number, z: number) =>
				bare.at(x, z) *
				smooth(0, 34 + 0.5 * Math.abs(x), -yard.within(x, z) - 3),
			paved: (x: number, z: number) => yard.within(x, z),
			stands: (x: number, z: number) => standsOn(plan, x, z) + up,
		};
		const lamps = {
			uLampAt: {
				value: Array.from({ length: LAMPS }, () => new Vector4()),
			},
			uLampRow: {
				value: Array.from({ length: LAMPS }, () => new Vector2()),
			},
			uLampColour: { value: new Vector3() },
		};
		const { lamp } = plan.asked;
		const shine = lamp === "none" ? ([0, 0, 0] as const) : lightOf[lamp].colour;
		const stage: Asked = {
			own,
			finish,
			middle: new Vector3(0, 0, -4),
			clear: behind.scenery.beyond === "mountains" ? 2.4 : 1,
			far: 14000,
			grass: 0.16,
			surroundings: {
				name: "station",
				beyond: 2,
				floor: [0.45, 0.44, 0.42],
				lamps: {
					glsl: `${lampsGlsl}\nvec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) { return lampsAt(at, way); }`,
					uniforms: lamps,
				},
			},
			shots: Object.values(shots),
			sorts: sortsOf(behind),
			land({ scene, renderer, shared, sky }) {
				const uniforms = Object.assign(shared, lamps, {
					uMeadow: { value: new Vector2(-1, 1) },
				});
				const { shape, panes, moves } = shaped(plan);
				const goes = going(moves, up);
				const own = [
					{ shape, x: 0, y: up, z: 0, turn: 0 },
					{ shape: yard.shape, x: 0, y: 0, z: 0, turn: 0 },
				];
				const town = builtGeometry([...townOf(behind, bare), ...own]);
				const looks = new ShaderMaterial({
					uniforms,
					vertexShader: builtVertex,
					fragmentShader: builtFragment(lighting, overhead, SHELTER),
				});
				const clear = new Mesh(
					builtGeometry([{ shape: panes, x: 0, y: up, z: 0, turn: 0 }]),
					new ShaderMaterial({
						uniforms,
						vertexShader: builtVertex,
						fragmentShader: panesFragment(lighting, overhead),
						transparent: true,
						depthWrite: false,
						side: DoubleSide,
					}),
				);
				const lying = createLying(scene, uniforms, {
					plan: behind,
					walks,
					land,
					town,
					leaves: [],
				});
				const ground = new ShaderMaterial({
					uniforms,
					vertexShader: groundVertex,
					fragmentShader: hillsFragment(0.7, beyondGlsl(behind.scenery)),
					polygonOffset: true,
					polygonOffsetFactor: 1,
					polygonOffsetUnits: 4,
				});
				const far = new Mesh(
					around(land, behind.scenery.beyond === "mountains", [], sunk),
					ground,
				);
				const near = new Mesh(dug(land, plan.holes), ground);
				const moving = new Mesh(goes.geometry, looks);
				const drawn = [new Mesh(town, looks), moving, near, far, clear];
				for (const [k, mesh] of drawn.entries()) {
					mesh.frustumCulled = false;
					mesh.renderOrder = mesh === clear ? 25 : k + 1;
				}
				scene.add(...drawn);
				return {
					groundAt: land.stands,
					waterAt: () => -99,
					bedAt: land.stands,
					casts: [town],
					moving: moves.length ? [moving] : [],
					trees: () => growing(behind, land),
					light(day, second) {
						goes.go(second);
						lamps.uLampColour.value
							.set(...shine)
							.multiplyScalar(BRIGHT * lampsIn(day));
						lying.set(day);
					},
					// (The rows of lamps that are nearest: there may be more of them than are drawn.)
					keep(x, z) {
						const near = plan.lights
							.toSorted((a, b) => farFrom(a, x, z) - farFrom(b, x, z))
							.slice(0, LAMPS);
						for (let k = 0; k < LAMPS; k++) {
							const it = near[k];
							lamps.uLampAt.value[k]!.set(
								it?.x ?? 0,
								(it?.y ?? 0) + up,
								it?.z ?? 0,
								it?.far ?? 0,
							);
							lamps.uLampRow.value[k]!.set(it?.apart ?? 0, it?.more ?? 0);
						}
					},
					water({ camera, day }) {
						lying.reflect(
							renderer,
							camera,
							day,
							[near, far, ...sky.meshes],
							() => {},
						);
					},
					dispose() {
						for (const { geometry, material } of drawn) {
							geometry.dispose();
							material.dispose();
						}
						lying.dispose();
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
