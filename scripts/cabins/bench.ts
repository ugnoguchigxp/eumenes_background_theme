/** The inside of one vehicle at a time on a canvas, from its aisle or from outside, at any hour: what the page (./page.ts), the pictures (../cabin.ts) and the tests look at. */
import type { Outside } from "../../src/algorithms/outside";
import type { Hour } from "../../src/play";
import {
	buildCabin,
	type CabinPlan,
	planCabin,
	type Vehicle,
	viewsOf,
	type viewNames,
} from "../../src/rooms/cabins";
import { cabinDrawn } from "../../src/stages/rooms/cabin";
import { type Asked, createShown, type Look } from "../rooms/bench";

export type ViewName = (typeof viewNames)[number];
/** Degrees that one has turned to the right and up from how a view is, and how much nearer one looks. */
export type CabinLook = Pick<Look, "round" | "up" | "far"> & { view: ViewName };
export const AISLE: CabinLook = { view: "aisle", round: 0, up: 0, far: 1 };

export function shotOf(plan: CabinPlan, look: CabinLook = AISLE) {
	const { eye, to, fov } = viewsOf(plan)[look.view];
	/** Whoever is in it turns their head; whoever is outside goes round it. */
	const within = look.view !== "whole" && look.view !== "above";
	const [from, at] = within ? [to, eye] : [eye, to];
	const [x, y, z] = [0, 1, 2].map((k) => from[k]! - at[k]!) as [
		number,
		number,
		number,
	];
	const flat = Math.hypot(x, z);
	const long = Math.hypot(flat, y) * (within ? 1 : look.far);
	const round =
		Math.atan2(x, z) + ((within ? -1 : 1) * look.round * Math.PI) / 180;
	const up = Math.min(
		1.5,
		Math.max(
			-1.5,
			Math.atan2(y, flat) + ((within ? -1 : 1) * look.up * Math.PI) / 180,
		),
	);
	const far: [number, number, number] = [
		at[0] + Math.sin(round) * Math.cos(up) * long,
		at[1] + Math.sin(up) * long,
		at[2] + Math.cos(round) * Math.cos(up) * long,
	];
	const still: [number, number, number] = [at[0], at[1], at[2]];
	return {
		means: "",
		eye: within ? still : far,
		to: within ? far : still,
		fov: within ? Math.min(80, Math.max(18, fov * look.far)) : fov,
	};
}

export function createCabinBench(canvas: HTMLCanvasElement) {
	const shown = createShown(canvas);
	let plan = planCabin("coach");
	let seats = 0;
	/** Draws a plan from now on. */
	async function open(next: CabinPlan, seed = 1, view?: Outside) {
		const cabin = buildCabin(next);
		const done = await shown.open(
			(stage) => cabinDrawn(cabin, stage, { view }),
			shotOf(next),
			seed,
		);
		if (done) [plan, seats] = [next, cabin.seats.length];
		return done;
	}
	const draw = (hour: Hour, look?: CabinLook, second = 1) =>
		shown.draw(shotOf(plan, look), second, hour);
	return {
		open,
		draw,
		plan: () => plan,
		seats: () => seats,
		async ask(vehicle: Vehicle, asked: Asked, seed = 1) {
			await open(planCabin(vehicle, asked, seed), seed);
			draw({ time: "day", weather: "clear" });
			return { seats, told: plan.told };
		},
		size: shown.size,
		picture(hour: Hour, look?: CabinLook, second?: number) {
			draw(hour, look, second);
			return shown.picture();
		},
		pace: (hour: Hour, look?: CabinLook) =>
			shown.pace(shotOf(plan, look), hour),
	};
}
