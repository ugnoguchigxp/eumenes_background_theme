/**
 * The kitchen of a small house of today: things of the household (../../parts/household), set up as ./layout.ts says
 * and drawn in the light of ./shaders.ts; the plan of it that scripts go by is ./plan.ts. Its lamp is on as far as
 * the switch at the door is pressed.
 */
import { Vector3 } from "three";
import { pause } from "../../parts/compile-ahead";
import { stuffTable } from "../../parts/household/kinds";
import { type Room, roomStage } from "../room";
import { roomVertex, skyVertex } from "../room-glsl";
import { build } from "./build";
import { ROOM, tops } from "./layout";
import { type Light, lightAt } from "./light";
import { kitchen } from "./plan";
import { peopleGlsl, roomFragment, shadowMap, skyFragment } from "./shaders";

/** Nobody who looks in is rained on. */
const BEFORE = 9;

function room(): Room<Light> {
	const own = {
		uLamp: { value: new Vector3() },
		uLampShown: { value: new Vector3() },
	};
	return {
		name: "kitchen",
		plan: kitchen,
		shadow: shadowMap,
		middle: [0, 0.9, 0],
		stuffs: stuffTable,
		tops,
		dry: {
			left: ROOM.left - ROOM.thick,
			right: ROOM.right + ROOM.thick,
			back: ROOM.back - ROOM.thick,
			front: BEFORE,
			eaves: ROOM.high,
		},
		shaders: {
			room: { vertex: roomVertex, fragment: roomFragment },
			sky: { vertex: skyVertex, fragment: skyFragment },
		},
		own,
		set({ lamp, shown }) {
			own.uLamp.value.set(...lamp);
			own.uLampShown.value.set(...shown);
		},
		light: (hour, turned) => lightAt(hour, turned.get("light") ?? 0),
		onPeople: 0.4,
		beyond: 0.7,
		floor: [0.55, 0.47, 0.38],
		lamps: {
			glsl: peopleGlsl,
			uniforms: { uLampShown: own.uLampShown },
		},
		build: (seed) => build(seed, pause),
	};
}

export const createKitchen = roomStage(room);
