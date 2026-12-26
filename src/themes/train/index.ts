import { drawingRatio } from "../../parts/pixels";
import { defaultTrainChoice, type TrainChoice } from "./environment";
import { createRoute } from "../../places/railway/route";
import { CRUISE, createRide } from "./ride";
import type { TrainScene } from "../../places/railway/scene";
import { createSceneryClock } from "../../parts/climate/clock";
import {
	figureDarkness,
	figureFloorShadow,
	figureShare,
} from "../../parts/climate/figure";
import type { Look, Vision } from "../../parts/vision/kinds";

/** In a tunnel its lamps light the figure through the window, in place of the day. */
const tunnelLight = [0.86, 0.66, 0.44];
/** Switching landscapes fades out over this long, rebuilds, and fades back in. */
const fadeSeconds = 0.5;
const waitFrameSeconds = 1 / 15;

export type TrainOptions = {
	/** Which line: the same number runs past the same towns. A new one each time by default. */
	seed?: number;
	/** Metres along the line to start from. */
	start?: number;
	/** The local time the sky follows; the real one by default. */
	now?: () => Date;
};

/**
 * The view from a train window behind the figure: a town made up as it goes, fields and hills,
 * stations, bridges and tunnels, under the sky of the local time of day. The caller's one drawing
 * loop drives it; null where WebGL is not available.
 */
export function createTrain(
	host: HTMLElement,
	/** Asks for another frame: the context was lost, or the scene has just become ready. */
	onLost?: () => void,
	options: TrainOptions = {},
) {
	const canvas = document.createElement("canvas");
	canvas.className = "avatar-train";
	canvas.setAttribute("aria-hidden", "true");
	// Before the ribbons' canvas and the model's, whichever was made first: later ones lie over it.
	host.insertBefore(canvas, host.querySelector("canvas"));
	let rides = 0;
	const seedOf = () =>
		options.seed !== undefined
			? options.seed + rides++
			: Math.floor(Math.random() * 100000);
	let choice: TrainChoice = { ...defaultTrainChoice };
	let route = createRoute(seedOf(), choice.landscape);
	let ride = createRide(route, options.start ?? 0);
	const daylight = createSceneryClock(options.now);
	const light = new Float32Array(8);
	light[7] = 1;
	/** How the picture is drawn; the scene's last pass reads it each frame. */
	const look: Look = { vision: "none" };
	let lost = false;
	let disposed = false;
	let scene: TrainScene | undefined;
	let previous: number | undefined;
	let begun: number | undefined;
	/** Whether a picture has been shown yet: the saved choice is the first one, with no turn to it. */
	let drawn = false;
	let sky = daylight.current;
	/** The mountains are still being made: nothing shows until they are. */
	let waiting = false;
	/** A new landscape chosen: fading out from the old line, or in on the new one, since `at`. */
	let going: { phase: "out" | "in"; at?: number } | undefined;
	function goElsewhere() {
		route = createRoute(seedOf(), choice.landscape);
		ride = createRide(route, drawn ? 0 : (options.start ?? 0));
		scene?.restart(route);
	}
	const whenLost = () => {
		if (lost) return;
		lost = true;
		onLost?.();
	};
	/** Lost for want of the mountains: the context itself still lives, and is given back in dispose. */
	const whenLostAlive = () => {
		if (disposed) return;
		if (!lost)
			console.warn("Train unavailable:", "the mountains could not be made");
		whenLost();
	};
	canvas.addEventListener("webglcontextlost", whenLost);
	function size() {
		const pixels = drawingRatio(host.clientWidth, host.clientHeight, 1.5);
		scene?.resize(host.clientWidth, host.clientHeight, pixels);
	}
	// Load three.js only for this theme; until then the area's own background shows.
	void Promise.all([
		import("../../places/railway/scene"),
		import("../../parts/trees/stock"),
	])
		.then(async ([{ createTrainScene }, { treeStock }]) => {
			const trees = await treeStock();
			if (disposed || lost) return;
			scene = createTrainScene(canvas, route, trees, look);
			size();
			// A loop resting under reduced motion would never draw the town.
			onLost?.();
		})
		.catch((error: unknown) => {
			// No WebGL 2 here: the layer is lost, and the stage gives up after a few tries.
			if (disposed) return;
			if (!lost) console.warn("Train unavailable:", error);
			whenLost();
		});
	return {
		resize: size,
		get lost() {
			return lost;
		},
		/** Metres to the nearest bird in the picture, for tests; Infinity with none. */
		get nearestBird() {
			return scene?.nearestBird ?? Number.POSITIVE_INFINITY;
		},
		/** `seconds`: a running clock. With `still` one picture stays. Returns whether it is moving. */
		render(seconds: number, still: boolean) {
			// The stage gives 24 frames a second. Standing at a platform only clouds move
			// unless rain, snow or drying drops are active.
			const hasWeather =
				sky.rain > 0.01 || sky.snow > 0.01 || Boolean(scene?.activeDrops);
			const resting = !going && ride.waiting && !hasWeather;
			if (
				!still &&
				resting &&
				previous !== undefined &&
				seconds - previous < waitFrameSeconds
			)
				return true;
			const step = previous === undefined ? 0 : seconds - previous;
			previous = seconds;
			begun ??= seconds;
			sky = daylight.frame(seconds, step, still, drawn);
			if (!scene || lost) return !still;
			if (!scene.ready) {
				// Nothing to show yet: the area's own background, and then the window fades in.
				waiting = true;
				canvas.style.opacity = "0";
				// (Wakes a loop resting under reduced motion, as when the scene is loaded.)
				scene.raise(() => {
					if (!disposed && !lost) onLost?.();
				}, whenLostAlive);
				return true;
			}
			let whole = still;
			if (waiting) {
				// Made whole while nothing shows, then in, as on a new line.
				waiting = false;
				going = { phase: "in" };
				whole = true;
			}
			if (going) {
				if (still) {
					// (A fade in is to the line already ridden.)
					if (going.phase === "out") goElsewhere();
					going = undefined;
				} else {
					going.at ??= seconds;
					const t = Math.min(1, (seconds - going.at) / fadeSeconds);
					if (going.phase === "out" && t >= 1) {
						goElsewhere();
						going = { phase: "in", at: seconds };
						whole = true;
					} else if (going.phase === "in" && t >= 1) going = undefined;
				}
				const t =
					going?.at === undefined
						? 1
						: Math.min(1, (seconds - going.at) / fadeSeconds);
				canvas.style.opacity = going
					? String(going.phase === "out" ? 1 - t : t)
					: "";
			}
			if (!still) ride.step(step);
			const clock = still ? 0 : seconds - begun;
			// A carriage sways a little, more at speed.
			const pace = ride.speed / CRUISE;
			const sway = still
				? 0
				: pace * (0.018 * Math.sin(clock * 7.3) + 0.01 * Math.sin(clock * 2.9));
			try {
				scene.draw(ride.distance, clock, sky, sway, whole, ride.speed, step);
				drawn = true;
			} catch (error) {
				console.warn("Train unavailable:", error);
				// The context still lives: give it back now, which also marks the layer lost.
				const broken = scene;
				scene = undefined;
				broken.dispose();
				broken.renderer.forceContextLoss();
				if (!lost) whenLost();
				return false;
			}
			const inside = route
				.between(ride.distance - 1, ride.distance + 1)
				.find((event) => event.kind === "tunnel");
			if (
				inside &&
				ride.distance > inside.start + 3 &&
				ride.distance < inside.end - 3
			) {
				// The lamps on the wall pass the window every 20 metres.
				const pass = 0.5 + 0.5 * Math.cos((ride.distance / 20) * 2 * Math.PI);
				light.set([...tunnelLight, 0.18 + 0.14 * pass, 0, 0, 0.68, 0.35]);
			} else {
				// Overcast days throw less light on the figure, and a greyer one.
				const dirX = Math.max(-1, Math.min(1, sky.sun[0]));
				light.set([
					...sky.sunColour,
					figureShare(sky),
					dirX,
					sky.sun[1],
					figureDarkness(sky),
					figureFloorShadow(sky),
				]);
			}
			return !still;
		},
		/**
		 * The passenger's time, season, weather and landscape. Cheap to call every frame: only a
		 * change starts the window's slow turn to the new light and weather, or fades to the new line.
		 */
		environment(next: TrainChoice) {
			if (next.landscape !== choice.landscape) {
				choice = { ...choice, landscape: next.landscape };
				if (drawn) going = { phase: "out" };
				else goElsewhere();
			}
			daylight.environment(next);
		},
		/** How the picture is drawn (../../parts/vision). Cheap to call every frame. */
		vision(next: Vision) {
			look.vision = next;
		},
		/** The light the window throws on the figure in front of it: r, g, b and an amount (0 to 1). */
		light,
		dispose() {
			disposed = true;
			canvas.removeEventListener("webglcontextlost", whenLost);
			scene?.dispose();
			// (Also when lost for want of the mountains: the context itself still lives then.)
			scene?.renderer.forceContextLoss();
			canvas.remove();
		},
	};
}
export type Train = ReturnType<typeof createTrain>;
export {
	defaultTrainChoice,
	trainLandscapes,
	type TrainChoice,
	type TrainLandscape,
} from "./environment";
