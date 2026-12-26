/** Draws a work, and goes on drawing while React does what it will. */
import { WebGLRenderer } from "three";
import {
	cuesOf,
	lulls,
	namesIn,
	playedAt,
	registered,
	timingOf,
	type Judgement,
	type Track,
} from "@shared/play";
import {
	createFeet,
	createMakers,
	createShow,
	createSubtitles,
	people,
	readModel,
	watched,
	type Show,
	type Shown,
} from "@shared/stage";
import type { Host, Playing } from "../host";
import { openSounding, type Sounding } from "./sounding";

/** More points across than Full HD has are not worth their time. */
const MOST = 1920;
const now = () => performance.now() / 1000;

async function modelOf() {
	const answer = await fetch(people);
	if (!answer.ok) throw new Error(`${people.pathname}: ${answer.status}`);
	return readModel(new Uint8Array(await answer.arrayBuffer()));
}

/** Nothing if there is no graphics card to draw with: a work can be written without seeing it. */
function rendererOf() {
	try {
		return new WebGLRenderer({
			antialias: true,
			powerPreference: "high-performance",
		});
	} catch (error) {
		console.error(error);
		return undefined;
	}
}

export function openHost(): Host {
	const element = document.createElement("div");
	element.className = "picture";
	const renderer = rendererOf();
	let named: (name: string) => string = (name) => name;
	const subtitles = createSubtitles((who) => named(who));
	if (renderer) element.append(renderer.domElement, subtitles.element);

	let state: Playing = {
		state: renderer ? "making" : "failed",
		playing: false,
		second: 0,
		seconds: 0,
		speed: 1,
		scenes: [],
		events: [],
		marks: [],
		times: new Map(),
		lulls: [],
		tables: [],
		cues: [],
		heard: { voice: true, effect: true, music: true },
		came: 0,
	};
	const listeners = new Set<() => void>();
	function set(next: Partial<Playing>) {
		state = { ...state, ...next };
		for (const listener of listeners) listener();
	}

	let show: Show | undefined;
	let work: Judgement | undefined;
	let track: Track | undefined;
	/** There once something is to be heard. */
	let sounding: Sounding | undefined;
	let feet: ReturnType<typeof createFeet> | undefined;
	/** It plays only up to here. */
	let until: number | undefined;
	/** The picture is another though its second is the same. */
	let changed = true;
	/** It was playing when something had to be made first. */
	let waits = false;
	let last: Shown | undefined;
	let closed = false;
	let frame = 0;
	/** No picture tells what is to be heard any more. */
	const hush = () => {
		until = undefined;
		sounding?.follow(0, false, 1);
	};
	const failed = (error: unknown) => {
		if (closed) return;
		cancelAnimationFrame(frame);
		hush();
		set({ state: "failed", playing: false });
		console.error(error);
	};

	function fit() {
		const { clientWidth: width, clientHeight: height } = element;
		if (!width || !height) return;
		show?.resize(width, height, Math.min(devicePixelRatio, MOST / width));
		changed = true;
	}
	const room = new ResizeObserver(fit);

	/** Finds out what is heard when, and has it heard so. */
	function hear() {
		const cues =
			track && work ? cuesOf(show!.tables(), track, feet!(work.work)) : [];
		set({ cues });
		if (!sounding) {
			if (!cues.length) return;
			sounding = openSounding(() => set({ came: state.came + 1 }));
			for (const kind of ["voice", "effect", "music"] as const)
				sounding.let(kind, state.heard[kind]);
		}
		void sounding.put(track?.clips ?? {}, cues);
	}
	function begin(judged: Judgement) {
		const { clock } = show!;
		named = namesIn(judged.work);
		// (Whoever speaks may have another name now.)
		subtitles.show(undefined);
		// (Whatever is not new in it can be drawn at once.)
		show!
			.put(judged, now())
			.then(() => (changed = true))
			.catch(failed);
		changed = true;
		const tables = show!.tables();
		set({
			seconds: clock.seconds(),
			scenes: tables.map(({ from }) => ({ from })),
			times: new Map(
				tables.flatMap(({ events }) =>
					events.map(({ id, from, to }) => [id, { from, to }]),
				),
			),
			lulls: lulls(tables),
			tables,
		});
		hear();
	}

	function draw() {
		frame = requestAnimationFrame(draw);
		if (!show || state.state === "lost") return;
		const { clock } = show;
		const second = clock.at(now());
		if (until !== undefined && second >= until) {
			until = undefined;
			clock.stop(now());
		}
		const playing = clock.playing(now());
		sounding?.follow(second, playing, clock.speed());
		if (!changed && last?.second === second) {
			if (state.playing !== playing) set({ playing });
			return;
		}
		const drawn = show.draw(second);
		if (!drawn) {
			// What is being made is waited for.
			if (playing) {
				clock.stop(now());
				waits = true;
			}
			const without = show.tables().length === 0;
			if (without) subtitles.show(undefined);
			const next = without ? "empty" : "making";
			if (state.state !== next)
				set({ state: next, playing: false, events: [], marks: [] });
			return;
		}
		if (waits) {
			waits = false;
			clock.play(now());
		}
		const { scene, table, shot } = drawn;
		subtitles.show(scene.words);
		const events = table.events.flatMap(({ id, from, to }) =>
			from <= second && second < to ? [id] : [],
		);
		const moved =
			changed || last?.shot !== shot || last.table.scene !== table.scene;
		last = drawn;
		changed = false;
		set({
			state: "ready",
			playing: clock.playing(now()),
			second,
			scene: table.scene,
			// (With another scene it is as the work has it again.)
			shot: show.view.chosen(),
			events: events.join() === state.events.join() ? state.events : events,
			...(moved && { marks: show.marks() }),
		});
	}

	async function open(renderer: WebGLRenderer) {
		const model = await modelOf();
		if (closed) return;
		const actors = createMakers(model);
		const { makers, stage } = watched(actors);
		feet = createFeet(actors.built, stage);
		// The first show otherwise makes every face and costume in one long task.
		// Between people the script can be edited, or the editor closed altogether.
		const first = work;
		for (const { id, person } of first?.work.cast ?? []) {
			await new Promise<void>((resolve) => setTimeout(resolve, 0));
			if (closed) return;
			if (work !== first) break;
			if (first?.scenes.some(({ opening }) => opening?.people.has(id)))
				actors.prepareFace(person);
			else actors.body(person);
		}
		show = createShow({
			renderer,
			registered,
			makers,
			feet,
			// (With another work it is another.)
			saying: (...line) =>
				timingOf(track ?? { clips: {}, voices: [] }).saying(...line),
			lost() {
				hush();
				set({ state: "lost", playing: false });
			},
		});
		show.clock.hasten(state.speed, now());
		fit();
		if (work) begin(work);
		draw();
	}
	if (renderer) open(renderer).catch(failed);
	// Nobody watches a page that is not to be seen.
	const hidden = () => {
		if (!document.hidden || !show) return;
		show.clock.stop(now());
		hush();
	};
	document.addEventListener("visibilitychange", hidden);

	return {
		mount(place) {
			place.append(element);
			room.observe(element);
			return () => {
				room.unobserve(element);
				element.remove();
			};
		},
		now: () => state,
		subscribe(listener) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
		put(judged, heard) {
			[work, track] = [judged, heard];
			if (show && state.state !== "failed") begin(judged);
		},
		play() {
			if (!show) return;
			const { clock } = show;
			until = undefined;
			sounding?.wake();
			if (clock.at(now()) >= clock.seconds()) clock.to(0, now());
			clock.play(now());
		},
		stop() {
			waits = false;
			until = undefined;
			show?.clock.stop(now());
		},
		to(second) {
			until = undefined;
			show?.clock.to(second, now());
		},
		listen(from, to) {
			if (!show) return;
			sounding?.wake();
			show.clock.to(from, now());
			show.clock.play(now());
			until = to;
		},
		let(kind, heard) {
			sounding?.let(kind, heard);
			set({ heard: { ...state.heard, [kind]: heard } });
		},
		wave: (clip) => sounding?.wave(clip),
		again(event) {
			until = undefined;
			if (state.times.has(event)) show?.clock.again(event, now());
		},
		hasten(speed) {
			show?.clock.hasten(speed, now());
			set({ speed });
		},
		see(shot) {
			if (!show) return;
			if (shot === undefined) show.view.giveBack();
			else show.view.choose(shot);
			changed = true;
			set({ shot });
		},
		obey(order) {
			if (!show?.obey(order, now())) return false;
			until = undefined;
			sounding?.wake();
			changed = true;
			set({ speed: show.clock.speed() });
			return true;
		},
		hold() {
			if (!show) return {};
			const { clock } = show;
			const played = playedAt(show.tables(), clock.at(now()));
			clock.hold(now());
			return { played, shot: last?.shot };
		},
		release: () => show?.clock.release(now()),
		close() {
			closed = true;
			cancelAnimationFrame(frame);
			room.disconnect();
			document.removeEventListener("visibilitychange", hidden);
			sounding?.close();
			show?.dispose();
			renderer?.dispose();
			// (A browser lets only so many of these be.)
			renderer?.forceContextLoss();
		},
	};
}
