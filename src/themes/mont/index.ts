import type { WebGLRenderer } from "three";
import { createSceneryClock } from "../../parts/climate/clock";
import { drawingRatio } from "../../parts/pixels";
import type { Look, Vision } from "../../parts/vision/kinds";
import {
	createWalker,
	type CompanionGait,
	type Pose,
} from "../../parts/walking/walker";
import {
	defaultMontChoice,
	partOf,
	type MontChoice,
	type MontPlace,
} from "./environment";
import { figureLight, overTheBay } from "./light";
import type { MontScene } from "./scene";
import { visitorsWay } from "./way";

/** At the way's end the picture fades out over this long, and in again at its beginning. */
const fadeSeconds = 0.5;
/** What did not come is asked for again after so many seconds, and again: a train is through its tunnel by then. */
const PATIENCE = [1, 4, 15, 40] as const;

export type MontOptions = {
	/** The same number has the same clouds. A new one each time by default. */
	seed?: number;
	/** Metres along the way to start from; by default its beginning, out on the bridge. */
	start?: number;
	/** The local time the sky follows; the real one by default. */
	now?: () => Date;
};

/** Loads what draws the island, three.js with it, and the island itself. */
async function load(signal: AbortSignal) {
	const [scenes, { loadIsland, loadMore }, { closeTreeStock }, { montTrees }] =
		await Promise.all([
			import("./scene"),
			import("./load"),
			import("../../parts/trees/stock"),
			import("./planting"),
		]);
	const [island, trees] = await Promise.all([
		loadIsland(signal),
		closeTreeStock(montTrees),
	]);
	return { ...scenes, island, trees, loadMore };
}

/** What `ask` brings, however often it has to be asked; the last reason once there is no patience left, or at once if `signal` is aborted. */
async function patiently<T>(ask: () => Promise<T>, signal: AbortSignal) {
	for (const seconds of PATIENCE)
		try {
			return await ask();
		} catch (reason) {
			if (signal.aborted) throw reason;
			await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
			signal.throwIfAborted();
		}
	return ask();
}

/**
 * Mont-Saint-Michel as it stands: one goes over the bridge to the island by oneself, on a way that is always the same, under the
 * sky of the local time of day; at its end one is on the bridge again. No one else is about. The caller's one drawing loop drives it.
 */
export function createMont(
	host: HTMLElement,
	/** Asks for another frame: the context was lost, or the scene has just become ready. */
	onLost?: () => void,
	options: MontOptions = {},
) {
	const canvas = document.createElement("canvas");
	canvas.className = "avatar-mont";
	canvas.setAttribute("aria-hidden", "true");
	// Before the ribbons' canvas and the model's, whichever was made first: later ones lie over it.
	host.insertBefore(canvas, host.querySelector("canvas"));
	const seed = options.seed ?? Math.floor(Math.random() * 100000);
	let choice: MontChoice = defaultMontChoice;
	const daylight = createSceneryClock(options.now);
	const light = new Float32Array(8);
	light[7] = 1;
	/** How the picture is drawn; the scene's last pass reads it each frame. */
	const look: Look = { vision: "none" };
	let lost = false;
	let disposed = false;
	let renderer: WebGLRenderer | undefined;
	/** Once the island is there: its way, one who goes along it, and what draws it. */
	let shown:
		| {
				scene: MontScene;
				way: ReturnType<typeof visitorsWay>;
				walker: ReturnType<typeof createWalker>;
				/** Fetches the street as one passes it and the abbey's rooms, which come after the first picture. */
				more(): Promise<void>;
				/** How many of the two are there. */
				there: number;
				/** Why the next of them never came. One may go on up to where one cannot do without it. */
				missing?: unknown;
		  }
		| undefined;
	let previous: number | undefined;
	let begun: number | undefined;
	let drawn = false;
	let gait: CompanionGait | null = null;
	/** Fading out before the way's end, or in at its beginning, since `at`. */
	let going: { phase: "out" | "in"; at?: number } | undefined;
	/** Where the way is taken up next, if not at its beginning. */
	let next: MontPlace | undefined;
	/** Aborted once nothing will be drawn any more. */
	const over = new AbortController();
	const whenLost = () => {
		if (lost) return;
		lost = true;
		over.abort();
		onLost?.();
	};
	canvas.addEventListener("webglcontextlost", whenLost);
	function size() {
		const pixels = drawingRatio(host.clientWidth, host.clientHeight, 1.5);
		shown?.scene.resize(host.clientWidth, host.clientHeight, pixels);
	}
	/** Gives the graphics card back all it holds, and the context with it. */
	function release() {
		shown?.scene.dispose();
		shown = undefined;
		renderer?.dispose();
		renderer?.forceContextLoss();
		renderer = undefined;
	}
	/** It cannot be drawn: the context, if it still lives, is given back at once. */
	function giveUp(reason: unknown) {
		if (disposed) return;
		if (!lost) console.warn("Mont unavailable:", reason);
		release();
		whenLost();
	}
	load(over.signal)
		.then(
			({ createMontRenderer, createMontScene, island, trees, loadMore }) => {
				if (disposed || lost) return;
				renderer = createMontRenderer(canvas);
				const way = visitorsWay(island.route, seed, island.along);
				shown = {
					scene: createMontScene(renderer, island, trees, seed, look),
					way,
					walker: createWalker(
						way,
						options.start ?? way.begins(partOf[choice.place]),
						choice.pace,
					),
					there: 0,
					async more() {
						const names = ["street", "rooms"] as const;
						const files = names.map((name) =>
							patiently(() => loadMore(name, over.signal), over.signal).then(
								(shapes) => ({ shapes }),
								(reason: unknown) => ({ reason }),
							),
						);
						for (const file of files) {
							const came = await file;
							if (disposed || lost || !shown) return;
							if ("reason" in came) shown.missing = came.reason;
							else {
								await shown.scene.add(came.shapes);
								if (disposed || lost || !shown) return;
								shown.there++;
							}
							// (Wakes a loop resting under reduced motion where this was waited for.)
							onLost?.();
							if (shown.missing !== undefined) return;
						}
					},
				};
				size();
				// A loop resting under reduced motion would never draw it.
				onLost?.();
			},
		)
		.catch(giveUp);
	/** One sets out anew: from where one wants to be, or from the way's beginning. */
	function begin(on: NonNullable<typeof shown>) {
		const from = on.way.begins(partOf[next ?? "bridge"]);
		on.walker = createWalker(on.way, from, choice.pace);
		next = undefined;
	}
	/** How much of the picture shows at `seconds`, as one comes to the way's end or begins. */
	function fade(
		seconds: number,
		still: boolean,
		on: NonNullable<typeof shown>,
	) {
		if (still) {
			if (next) begin(on);
			going = undefined;
			return "";
		}
		if (!going && (next || on.walker.walked > on.way.long - 1))
			going = { phase: "out" };
		if (!going) return "";
		going.at ??= seconds;
		const t = Math.min(1, (seconds - going.at) / fadeSeconds);
		if (going.phase === "in") {
			if (t >= 1) going = undefined;
			return going ? String(t) : "";
		}
		if (t < 1) return String(1 - t);
		begin(on);
		going = { phase: "in", at: seconds };
		return "0";
	}
	return {
		resize: size,
		get lost() {
			return lost;
		},
		/** What the graphics card holds, for tests. */
		get held() {
			return { ...renderer?.info.memory };
		},
		/** Metres along the way, for tests. */
		get walked() {
			return shown?.walker.walked ?? 0;
		},
		/** `seconds`: a running clock. With `still` one picture stays. Returns whether it is moving. */
		render(seconds: number, still: boolean) {
			// A long pause (a hidden tab) is not walked through at once.
			const step =
				previous === undefined ? 0 : Math.min(0.25, seconds - previous);
			previous = seconds;
			begun ??= seconds;
			const sky = overTheBay(daylight.frame(seconds, step, still, drawn));
			if (lost) return !still;
			if (!shown?.scene.ready) {
				// Nothing to show yet: the area's own background, and then the island fades in.
				canvas.style.opacity = "0";
				going = { phase: "in" };
				if (!shown) return !still;
				// (Wakes a loop resting under reduced motion, as when the scene is loaded.)
				shown.scene.raise(
					shown.walker.pose(0, true),
					sky,
					() => {
						if (disposed || lost) return;
						onLost?.();
						shown?.more().catch(giveUp);
					},
					giveUp,
				);
				return true;
			}
			canvas.style.opacity = fade(seconds, still, shown);
			const { scene, walker } = shown;
			if (shown.there < scene.needs(walker.walked)) {
				// One comes to what is not there yet: it fades in once it is.
				canvas.style.opacity = "0";
				going = { phase: "in" };
				// (Nothing is seen that would have to fade out: elsewhere one may be at once.)
				if (next) begin(shown);
				else if (shown.missing !== undefined) giveUp(shown.missing);
				return !still;
			}
			if (!still) walker.step(step);
			let pose: Pose;
			try {
				// (The first picture of a way is made whole, while nothing shows.)
				const whole = still || !drawn || canvas.style.opacity === "0";
				pose = walker.pose(step, whole);
				scene.draw(pose, still ? 0 : seconds - begun, sky, whole, step);
				drawn = true;
			} catch (error) {
				giveUp(error);
				return false;
			}
			const { speed, roadYaw, phase, bob, sway } = pose;
			gait = still ? null : { speed, roadYaw, phase, bob, sway };
			light.set(figureLight(sky, pose.yaw, scene.about));
			return !still;
		},
		/** The visitor's time, season, weather, pace and place. Cheap to call every frame: only a change starts the slow turn to the new. */
		environment(to: MontChoice) {
			const { pace, place } = choice;
			choice = to;
			daylight.environment(to);
			if (to.pace !== pace && shown) {
				shown.walker.pace = to.pace;
				// Before the first picture one sets out at the chosen pace; later one eases into it.
				if (!drawn) shown.walker.settle();
			}
			if (to.place !== place && shown) {
				next = to.place;
				// (Before the first picture there is nothing to fade out.)
				if (!drawn) begin(shown);
			}
		},
		/** How the picture is drawn (../../parts/vision). Cheap to call every frame. */
		vision(next: Vision) {
			look.vision = next;
		},
		/** The light of the day on the figure in front: r, g, b, amount, dirX, dirY, darkness, floorShadow. */
		light,
		/** Share the heading and step of the last rendered way. */
		get gait(): CompanionGait | null {
			return lost ? null : gait;
		},
		dispose() {
			disposed = true;
			over.abort();
			canvas.removeEventListener("webglcontextlost", whenLost);
			// (Also when lost for want of what the scene needs: the context itself still lives then.)
			release();
			canvas.remove();
		},
	};
}
export type Mont = ReturnType<typeof createMont>;
export {
	defaultMontChoice,
	montPaces,
	montPlaces,
	type MontChoice,
	type MontPace,
	type MontPlace,
} from "./environment";
