/** One room at a time on a canvas, from any side and at any hour: what the page (./page.ts), the pictures (../room.ts) and the tests look at. */
import { WebGLRenderer } from "three";
import { boundsOf, type RoomPlan, wallAt } from "../../src/algorithms/rooms";
import {
	apartFromRoom,
	chosenOutside,
	type Outside,
} from "../../src/algorithms/outside";
import type { Hour, StagePlan } from "../../src/play";
import type { MakeStage, StageDrawn } from "../../src/player/drawn";
import type { RoomStuff } from "../../src/parts/rooms/kinds";
import { planRoom } from "../../src/rooms";
import { roomDrawn } from "../../src/stages/rooms/drawn";
import { wholeOf } from "../../src/stages/view";

export type Asked = Readonly<Record<string, number | string>>;
/** Where one looks from: degrees to the right of the front, and up; and how far away, next to where all of it is seen. */
export type Look = { round: number; up: number; far: number; window?: boolean };
export const FRONT: Look = { round: 0, up: 0, far: 1 };

type Shot = StagePlan["shots"]["wide"];

export function viewOf(
	plan: RoomPlan,
	{ round, up, far, window }: Look = FRONT,
): Shot {
	if (window) {
		for (const [i, wall] of plan.walls.entries()) {
			const pane = wall.openings.find((it) => it.is === "window");
			if (!pane) continue;
			const { at } = wallAt(plan, i);
			const y = pane.low + pane.high / 2;
			const d = Math.max(0.7, pane.high * 1.65) * far;
			return {
				means: "",
				eye: [
					...at(
						pane.at + Math.sin((round * Math.PI) / 180) * d,
						y + Math.sin((up * Math.PI) / 180) * d,
						d,
					),
				],
				to: [...at(pane.at, y)],
				fov: 42,
			};
		}
	}
	const { eye, to, fov } = wholeOf(plan);
	const { back, front } = boundsOf(plan.outline);
	if (!round && !up && far === 1) return { means: "", eye, to, fov };
	const at = [to[0], to[1], back + (front - back) * 0.42] as const;
	const away = Math.max(eye[2] - at[2], 5) * far;
	const [a, b] = [(round * Math.PI) / 180, (up * Math.PI) / 180];
	return {
		means: "",
		eye: [
			at[0] + Math.sin(a) * away * Math.cos(b),
			at[1] + Math.sin(b) * away,
			at[2] + Math.cos(a) * away * Math.cos(b),
		],
		to: [...at],
		fov,
	};
}
const bare = (shot: Shot): StagePlan => ({
	version: 1,
	means: "",
	marks: {},
	ways: [],
	streams: {},
	shots: { wide: shot, medium: shot, above: shot },
	opening: "wide",
});

/** What is drawn on a canvas, one stage at a time: the one before stays until the next is ready. */
export function createShown(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({
		canvas,
		antialias: true,
		preserveDrawingBuffer: true,
	});
	let drawn: StageDrawn | undefined;
	let size: [number, number, number] = [1280, 720, 1];
	let turn = 0;
	const draw = (shot: Shot, second: number, hour: Hour) =>
		drawn?.draw(shot, second, hour);
	return {
		renderer,
		draw,
		/** Whether it came to be shown: another may have been asked for in the meantime. */
		async open(
			make: (stage: StagePlan) => MakeStage,
			shot: Shot,
			seed: number,
		) {
			const own = ++turn;
			const made = make(bare(shot))(renderer, { seed });
			made.resize(...size);
			await made.prepare();
			if (own !== turn) {
				made.dispose();
				return false;
			}
			drawn?.dispose();
			drawn = made;
			return true;
		},
		size(wide: number, high: number, pixels = 1) {
			size = [wide, high, pixels];
			drawn?.resize(...size);
		},
		picture: () => canvas.toDataURL("image/webp", 0.92),
		/** Milliseconds that a picture takes: the middle one of many. */
		pace(shot: Shot, hour: Hour) {
			const gl = renderer.getContext();
			const pixel = new Uint8Array(4);
			const all = Array.from({ length: 30 }, () => {
				const began = performance.now();
				draw(shot, 1, hour);
				gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
				return performance.now() - began;
			});
			return all.slice(5).toSorted((a, b) => a - b)[12]!;
		},
	};
}

export function createBench(canvas: HTMLCanvasElement) {
	const shown = createShown(canvas);
	let plan: RoomPlan<RoomStuff> = planRoom();
	/** Draws a plan from now on. */
	async function open(next: RoomPlan<RoomStuff>, seed = 1, view?: Outside) {
		const done = await shown.open(
			(stage) => roomDrawn(next, stage, { view }),
			viewOf(next),
			seed,
		);
		if (done) plan = next;
		return done;
	}
	const draw = (hour: Hour, look?: Look, second = 1) =>
		shown.draw(viewOf(plan, look), second, hour);
	return {
		renderer: shown.renderer,
		open,
		draw,
		plan: () => plan,
		async ask(asked: Asked, seed = 1) {
			const { room, outside } = apartFromRoom(asked);
			await open(planRoom(room, seed), seed, chosenOutside(outside));
			const { told, walls, lamps, pillars } = plan;
			return {
				told,
				openings: walls.reduce((sum, wall) => sum + wall.openings.length, 0),
				lamps: lamps.length,
				pillars: pillars.length,
				triangles: shown.renderer.info.render.triangles,
			};
		},
		size: shown.size,
		picture(hour: Hour, look?: Look, second?: number) {
			draw(hour, look, second);
			return shown.picture();
		},
		pace: (hour: Hour) => shown.pace(viewOf(plan), hour),
	};
}
