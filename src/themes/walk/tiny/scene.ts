/** The house that the walk goes through: the light of the hour and of the weather in the rooms that stand round one. */
import {
	Data3DTexture,
	DataTexture,
	FloatType,
	LinearFilter,
	LinearMipmapLinearFilter,
	Matrix4,
	NearestFilter,
	RepeatWrapping,
	RGBAFormat,
	Vector2,
	Vector3,
	Vector4,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../../../parts/climate/atmosphere";
import { done, onlyPrepares } from "../../../parts/compile-ahead";
import { stuffTable } from "../../../parts/household/kinds";
import type { Household } from "../../../parts/household/load";
import { CUBE, noiseCube } from "../../../parts/household/skin-glsl";
import type { Finish } from "../../../parts/post";
import { randomOf } from "../../../parts/random";
import type { SceneSky } from "../../../parts/sky/three";
import { createSunShadows } from "../../../parts/sun-shadows";
import type { Side } from "../../../parts/town/kinds";
import { smooth } from "../../../parts/vector";
import type { Roof } from "../../../parts/weather/precipitation";
import { exposureAt, fallsAt, lookBeyond } from "./eyes";
import { MM, type HouseRoad } from "./kinds";
import type { Layers } from "./layout";
import {
	brightness,
	daylightOf,
	seasonOf,
	type Daylight,
	type Rgb,
} from "./lights";
import { createRaiser, type Raised, type Uniforms } from "./raised";
import { sunMap } from "./room-glsl";
import { createStanding } from "./standing";

/** Pale as a window is, it stays short of white; where things meet it is dark. */
export const tinyFinish: Finish = {
	knee: 0.86,
	peak: 1,
	halvings: 4,
	glow: 0.5,
	veil: 0,
};

/** Metres to where the furthest rain is drawn, and to where nothing is any more. */
const [RAINS, FAR] = [45, 1e4];
/** Layers of a room's glow that are worked out for each picture: of the one in which one is, and of any other. */
const [HERE, THERE] = [18, 8];
/** Milliseconds of it at a time, before there is a picture. */
const ONCE = 8;
/** The house along a road, as `createSceneTown` (../../../parts/town/town.ts) is a town. */
export function createSceneHouse(
	renderer: WebGLRenderer,
	heaven: Pick<SceneSky, "map">,
	household: Household,
	layers: Layers,
	first: HouseRoad,
) {
	let road = first;
	const stuffs = stuffTable();
	const table = new DataTexture(
		stuffs,
		stuffs.length / 4,
		1,
		RGBAFormat,
		FloatType,
	);
	table.minFilter = table.magFilter = NearestFilter;
	table.needsUpdate = true;
	const noise = new Data3DTexture(
		noiseCube(randomOf(32, 5)) as Uint8Array<ArrayBuffer>,
		CUBE,
		CUBE,
		CUBE,
	);
	noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
	noise.minFilter = LinearMipmapLinearFilter;
	noise.magFilter = LinearFilter;
	noise.generateMipmaps = true;
	noise.needsUpdate = true;
	const shared = {
		...heaven.map,
		uStuff: { value: table },
		uNoise: { value: noise },
		uShadowMap: { value: null as unknown },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: { value: 0 },
		uSunDir: { value: new Vector3(0, 1, 0) },
		uExposure: { value: new Vector3(1, 1, 1) },
		uSkyGain: { value: 1 },
		uGreen: { value: new Vector3() },
		uLeafTint: { value: new Vector3(1, 1, 1) },
		uOut: { value: new Vector4() },
		uBreeze: { value: 0 },
		uGust: { value: 0 },
		uDew: { value: 1 },
	} satisfies Uniforms;
	const shadows = createSunShadows(renderer, shared, sunMap);
	const raiser = createRaiser(renderer, shared);
	const standing = createStanding(
		raiser,
		household,
		layers,
		first,
		shadows.casters,
	);
	const base = [0, 0] as [number, number];
	let at = 0;
	/** All is made at once for this picture. */
	let whole = false;
	let daylight: Daylight | undefined;
	const focus = new Vector3();
	const origin = new Vector3();
	const turned = new Vector3();

	/** The garden that one is in, or whose rain is seen from here through the door. */
	const gardenAt = (s: number) =>
		standing
			.shown()
			.map(({ plan }) => plan)
			.filter(
				({ layout, from, to }) => layout.open && s > from - RAINS && s < to,
			)
			.toSorted((a, b) => a.from - b.from)[0];
	/** How far along a room lies from here: the one that one is in is worked at first. */
	const awayFrom = ({ plan }: Raised) =>
		Math.abs((plan.from + plan.to) / 2 - at);

	return {
		group: standing.group,
		along(next: HouseRoad) {
			road = next;
			standing.along(next);
		},
		/** Has what lies round `here` metres along the road put together, a little at a time, or with `whole` at once. */
		keep(here: number, _: readonly [number, number], still: boolean) {
			at = here;
			whole = still;
			standing.keep(here, still);
		},
		rebase(x: number, z: number) {
			base[0] = x;
			base[1] = z;
			standing.rebase(x, z);
		},
		/** The light then. `place` and `forward` are in the scene. Works on the shadows and on what the walls throw back. */
		light(light: Atmosphere, clock: number, place: Vector3, forward: Vector3) {
			standing.turn(seasonOf(light));
			daylight = daylightOf(light);
			const { sky, window, sun, green, lamp } = daylight;
			shared.uSunDir.value.set(...light.sun).normalize();
			shared.uGreen.value.set(...green);
			shared.uBreeze.value = (clock * 1.35) % 6283;
			shared.uGust.value = 0.16;
			const { autumn, bare, cover, wet, rain } = light;
			shared.uLeafTint.value.set(
				1 + 0.55 * autumn + 0.25 * bare,
				1 - 0.12 * autumn - 0.1 * bare,
				1 - 0.2 * autumn,
			);
			shared.uOut.value.set(
				Math.max(wet, rain),
				cover,
				0.5 * bare * (1 - cover),
				autumn,
			);
			// Dew falls by night, and the sun of the morning takes it.
			const morning = light.sun[0] < 0.1;
			const high = smooth(0.25, 0.7, light.sun[1]) * (1 - light.night);
			shared.uDew.value =
				Math.max(1 - 0.55 * high - (morning ? 0 : 0.25), 0.9 * wet) *
				(1 - 0.9 * Math.max(cover, 0.8 * bare));
			for (const { uniforms } of standing.all()) {
				const [c, s] = (uniforms.uTurn!.value as Vector2).toArray();
				turned.copy(shared.uSunDir.value);
				(uniforms.uSunAt!.value as Vector3).set(
					c! * turned.x + s! * turned.z,
					turned.y,
					-s! * turned.x + c! * turned.z,
				);
			}
			shared.uExposure.value.set(
				...exposureAt(at, standing.shown(), daylight, light.night),
			);
			const prepares = onlyPrepares(renderer);
			for (const raised of standing
				.all()
				.toSorted((a, b) => awayFrom(a) - awayFrom(b))) {
				const { plan, uniforms, group: room, mapped, glow } = raised;
				const { layout } = plan;
				const set = (name: string, c: Rgb, by = 1) =>
					(uniforms[name]!.value as Vector3).set(
						c[0] * by,
						c[1] * by,
						c[2] * by,
					);
				set("uDay", layout.open ? sky : window);
				set("uSun", sun);
				set("uLamp", lamp, layout.lamp.bright);
				set("uFalls", fallsAt(raised, daylight), 0.3);
				lookBeyond(raised, standing.beside(raised), daylight);
				const [lit, turn] = [
					["uDay", "uSun", "uLamp", "uBeyond"],
					["uSunAt"],
				].map((names) =>
					names
						.flatMap((name) => uniforms[name]!.value as Vector3 | Vector3[])
						.flatMap((one) => one.toArray())
						.map((n) => n.toFixed(2))
						.join(),
				);
				if (raised.lit !== lit || raised.sun !== turn)
					glow.changes(raised.sun !== turn);
				raised.lit = lit;
				raised.sun = turn;
				raised.end.visible = !standing.beside(raised)[1];
				room.worldToLocal((uniforms.uEye!.value as Vector3).copy(place));
				if (prepares) {
					mapped.go(1);
					glow.go(1);
					mapped.again();
				} else if (whole) {
					mapped.go(99);
					glow.go();
				} else if (!mapped.done) mapped.go(1);
				else
					glow.go(
						standing.isNext(raised) || raised === standing.at(at)
							? HERE
							: THERE,
					);
			}
			standing.change();
			focus.copy(place).addScaledVector(forward, 26);
			if (shadows.aim(light, focus, origin.set(base[0], 0, base[1])))
				shadows.draw();
		},
		/** Works out what light the rooms have, a little at a time, for the first picture to have it: until then, or until `gone`. */
		async ahead(gone: () => boolean) {
			const due = () =>
				standing
					.all()
					.toSorted((a, b) => awayFrom(a) - awayFrom(b))
					.find(({ mapped, glow }) => !mapped.done || !glow.done);
			while (!gone() && due()) {
				const since = performance.now();
				for (
					let raised = due();
					raised && performance.now() - since < ONCE;
					raised = due()
				)
					if (raised.mapped.done) raised.glow.go(4);
					else raised.mapped.go(1);
				await done(renderer);
			}
		},
		/** 0 to 1: how much of the rain and the snow is kept off. */
		coveredAt: (s: number) => (gardenAt(s) ? 0 : 1),
		/** All but the garden is under a roof: the house that one comes from, and further on the one that one goes into. (Behind a gate lies a garden.) */
		roofAt(s: number, keep: number): Roof | undefined {
			const garden = gardenAt(s);
			if (!garden) return;
			const { start, end, place, into, out } = garden;
			const { x, z, heading } = place;
			const way = [Math.cos(heading), Math.sin(heading)] as const;
			const eye = road.at(s);
			const on =
				(eye.x - keep * Math.sin(eye.heading) - x) * way[0] +
				(eye.z + keep * Math.cos(eye.heading) - z) * way[1];
			const [first, last] = [start * MM - on, end * MM - on];
			const wide = { way, left: FAR, right: FAR, up: FAR };
			const comes = on < ((start + end) / 2) * MM;
			if ((comes ? into : out).kind === "gate") return;
			return comes
				? { ...wide, behind: FAR, ahead: first }
				: { ...wide, behind: -last, ahead: FAR };
		},
		/** What the lamp throws on the side of one who walks there. */
		lightAt(s: number, side: Side): [number, number, number] {
			const here = standing.at(s);
			if (!here || !daylight) return [0, 0, 0];
			const { layout, mirrored } = here.plan;
			const x = (mirrored ? -1 : 1) * layout.lamp.at[0];
			const share = 0.5 + 0.5 * side * Math.max(-1, Math.min(1, x / 500));
			const most = Math.max(...daylight.lamp, 1e-6);
			const much = 0.16 * share * Math.min(1, brightness(daylight.lamp));
			return daylight.lamp.map((c) => (c / most) * much) as [
				number,
				number,
				number,
			];
		},
		/** The light on one who walks there: in the house it comes from the windows, and no rain falls. */
		on(light: Atmosphere): Atmosphere {
			const here = standing.at(at);
			if (!here || here.plan.layout.open) return light;
			return {
				...light,
				rain: 0,
				snow: 0,
				wet: 0,
				cover: 0,
				cloud: 0.5 * light.cloud,
				sun: [here.plan.mirrored ? -0.8 : 0.8, 0.5, 0],
				sunStrength: 0.62 * Math.min(1, light.sunStrength),
				sunColour: light.sunColour.map((c) => 0.55 + 0.4 * c) as [
					number,
					number,
					number,
				],
			};
		},
		dispose() {
			standing.dispose();
			raiser.dispose();
			shadows.dispose();
			for (const one of [table, noise]) one.dispose();
		},
	};
}
