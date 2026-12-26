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
import { built } from "../../algorithms/house/pieces";
import {
	GROUND,
	type Light,
	lightOf,
	shaped,
	wordsOn,
} from "../../algorithms/station";
import { smooth } from "../../algorithms/vector";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { builtFragment, builtVertex } from "../../parts/grounds/built";
import { LAMPS, lampsGlsl } from "../../parts/grounds/lamps";
import { panesFragment } from "../../parts/grounds/panes";
import { calm, type Finish } from "../../parts/post";
import type { MakeStage } from "../../player/drawn";
import { growing, sortsOf } from "../open-growing";
import { beyondGlsl } from "../open-beyond";
import { createLying, overhead } from "../open-lying";
import { builtGeometry, goingGeometry } from "../../parts/grounds/shape";
import { around, dug, sunk, waterGeometry } from "../open-built";
import { city } from "../open-city";
import type { Own } from "../hours";
import { type Asked, openStage } from "../open";
import { groundVertex, hillsFragment } from "../open-hills";
import { lighting } from "../open-light";
import { createOpenWater } from "../../parts/waters/open";
import { lettersFor } from "../../parts/writing/load";
import {
	behindIt,
	groundOf,
	playedAt,
	STATION,
	stationAlone,
	type StationStage,
} from "./plan";
import { into, rectOut, rowOn, yardOf } from "./put";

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
/** How far a place lies under a roof that is not of glass: soft along its edges, and not on top of it. */
const SHELTER = "overheadAt(at.xz).a * step(at.y + 0.25, overheadAt(at.xz).r)";
/** How much brighter it is under its lamps than on a street. */
const BRIGHT = 2.7;
/** How far a place is from the nearest lamp of a row. */
function farFrom({ x, z, apart, more }: Light, px: number, pz: number) {
	const long = Math.abs(apart) * more;
	const on = (at: number, from: number, by: number) =>
		at - Math.min(Math.max(at, from), from + by);
	return Math.hypot(
		on(px, x, apart > 0 ? long : 0),
		on(pz, z, apart < 0 ? long : 0),
	);
}
const lampsIn = ({ night }: Atmosphere) =>
	Math.min(1, Math.max(0, (night - 0.15) / 0.5));

export const createStation =
	(name: StationStage | typeof STATION): MakeStage =>
	(renderer, asked) => {
		const made =
			name === STATION
				? stationAlone(asked.values)
				: playedAt(name, asked.values);
		const { plan, put, stage: played } = made;
		const { shots } = played;
		const behind = behindIt(asked.values);
		const { beyond } = behind.scenery;
		const yard = yardOf(plan);
		const bare = landOf(behind);
		const up = -GROUND;
		const within = (x: number, z: number) => yard.within(into(put, [x, z]));
		const land = {
			...bare,
			// (A line lies level, whatever the land about it does; along a shore it lies close to the water.)
			at: (x: number, z: number) =>
				bare.at(x, z) *
				smooth(
					0,
					beyond === "sea" ? 14 : 34 + 0.5 * Math.abs(x),
					-within(x, z) - 3,
				),
			paved: within,
			stands: groundOf(made),
		};
		const holes = plan.holes.map((it) => rectOut(put, it));
		const lights = plan.lights.map((it) => rowOn(put, it));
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
			clear: beyond === "mountains" ? 2.4 : 1,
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
				const { shape, panes, moves, lines } = shaped(plan);
				const goes = goingGeometry(moves, { ...put, up });
				const houses = built();
				if (beyond === "city") city(houses, land, behind.seed);
				const town = builtGeometry([
					{ shape: houses, x: 0, y: 0, z: 0, turn: 0 },
					{ shape, ...put, y: up },
					{ shape: yard.shape, ...put, y: 0 },
				]);
				const looks = new ShaderMaterial({
					uniforms,
					vertexShader: builtVertex,
					fragmentShader: builtFragment(lighting, overhead, SHELTER),
				});
				const clear = new Mesh(
					builtGeometry([{ shape: panes, ...put, y: up }]),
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
					walks: played,
					land,
					town,
					clear: clear.geometry,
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
					around(land, beyond === "mountains", [], sunk),
					ground,
				);
				const near = new Mesh(dug(land, holes), ground);
				const moving = new Mesh(goes.geometry, looks);
				const drawn = [new Mesh(town, looks), moving, near, far, clear];
				const water =
					land.water === undefined
						? undefined
						: createOpenWater(renderer, uniforms, sky.picture, false);
				const waters = water
					? [
							new Mesh(
								waterGeometry(land, land.water!, true),
								water.materials.sea,
							),
						]
					: [];
				drawn.push(...waters);
				for (const [k, mesh] of drawn.entries()) {
					mesh.frustumCulled = false;
					mesh.renderOrder = mesh === clear ? 25 : k + 1;
				}
				scene.add(...drawn);
				let [over, written] = [false, !lines.length];
				/** What its signs say, once the letters are there. */
				const write = async () => {
					if (written) return;
					const words = lines.map((it) => it.words).join("");
					const letters = await lettersFor("neat", words);
					if (over || written) return;
					written = true;
					const own = wordsOn(lines, letters);
					const mesh = new Mesh(
						builtGeometry([{ shape: own, ...put, y: up }]),
						looks,
					);
					mesh.frustumCulled = false;
					mesh.renderOrder = 2;
					drawn.push(mesh);
					scene.add(mesh);
				};
				return {
					ready: write,
					groundAt: land.stands,
					waterAt: () => land.water ?? -99,
					bedAt: land.stands,
					over: lying.over,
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
						const near = lights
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
					water({ eye, camera, second, day }) {
						water?.update([0, 0], [...eye], second, day, {
							sea: 24,
							river: 60,
						});
						lying.reflect(
							renderer,
							camera,
							day,
							[near, far, ...waters, ...sky.meshes],
							() => {},
						);
					},
					dispose() {
						over = true;
						for (const { geometry, material } of drawn) {
							geometry.dispose();
							material.dispose();
						}
						water?.dispose();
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
