/**
 * The earthen floor of an old farmhouse: all of it is worked out here, shapes and looks. What it is built of is in
 * ./house.ts and ./things.ts, drawn with the household's stuffs (../../parts/household) in the light of ./shaders.ts;
 * the plan of it that scripts go by is ./plan.ts.
 */
import {
	AdditiveBlending,
	DoubleSide,
	type IUniform,
	Mesh,
	ShaderMaterial,
	Vector3,
} from "three";
import { pause } from "../../parts/compile-ahead";
import { perHour } from "../hours";
import { type Room, roomStage } from "../room";
import { roomVertex, skyVertex } from "../room-glsl";
import { build, fireOf } from "./build";
import { FLOOR, ROOM, TABLE, YARD } from "./layout";
import { type Light, lightAt } from "./light";
import { oldHouse } from "./plan";
import {
	flameFragment,
	flameVertex,
	peopleGlsl,
	roomFragment,
	shadowMap,
	skyFragment,
} from "./shaders";
import { houseTable } from "./stuffs";

/** How the flames go up and down about 1, at a second. */
const flickering = (second: number) =>
	1 +
	0.09 * Math.sin(second * 7.3) +
	0.06 * Math.sin(second * 13.1 + 1.7) +
	0.04 * Math.sin(second * 23.7 + 0.4);

/** The flames of the hearth, added to what is behind them. */
function burning(
	flames: Awaited<ReturnType<typeof build>>["flames"],
	uniforms: Record<string, IUniform>,
) {
	const flame = new ShaderMaterial({
		uniforms,
		vertexShader: flameVertex,
		fragmentShader: flameFragment,
		blending: AdditiveBlending,
		transparent: true,
		depthWrite: false,
		side: DoubleSide,
	});
	const mesh = new Mesh(flames, flame);
	mesh.frustumCulled = false;
	return {
		more: [mesh],
		dispose() {
			flame.dispose();
			flames.dispose();
		},
	};
}

function farmhouse(): Room<Light> {
	const lights = perHour(lightAt);
	const own = {
		uFireAt: { value: new Vector3(...fireOf().at) },
		uFire: { value: new Vector3() },
		/** The same as it falls on people. */
		uFireShown: { value: new Vector3() },
		uBurns: { value: 0 },
		uGlows: { value: 0 },
	};
	return {
		name: "old-house",
		plan: oldHouse,
		shadow: shadowMap,
		middle: [0, 0.6, -1.4],
		stuffs: houseTable,
		tops: [
			{ ...TABLE, high: TABLE.top },
			{ ...FLOOR, high: FLOOR.top, right: ROOM.right, back: ROOM.back },
		],
		// (Rain and snow fall in the yard, and past the doorway and the windows.)
		dry: {
			left: ROOM.left - ROOM.thick,
			right: ROOM.right + ROOM.thick,
			back: ROOM.back - ROOM.thick,
			front: YARD,
			eaves: ROOM.high,
		},
		shaders: {
			room: { vertex: roomVertex, fragment: roomFragment },
			sky: { vertex: skyVertex, fragment: skyFragment },
		},
		own,
		set({ fire, burns }, second) {
			const flicker = flickering(second);
			own.uFire.value.set(1.0, 0.46, 0.17).multiplyScalar(fire * flicker);
			own.uFireShown.value.copy(own.uFire.value).multiplyScalar(0.45);
			own.uBurns.value = burns * flicker;
			own.uGlows.value = 0.35 + 0.65 * burns;
		},
		light: lights,
		onPeople: 0.5,
		beyond: 0.9,
		floor: [0.33, 0.27, 0.21],
		lamps: {
			glsl: peopleGlsl,
			uniforms: { uFireAt: own.uFireAt, uFireShown: own.uFireShown },
		},
		async build(seed, uniforms) {
			const { flames, ...heaps } = await build(seed, pause);
			return { ...heaps, ...burning(flames, uniforms) };
		},
	};
}

export const createOldHouse = roomStage(farmhouse);
