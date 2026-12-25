/** Draws a work, and goes on drawing while React does what it will. */
import { WebGLRenderer } from "three";
import {
	lulls,
	namesIn,
	playedAt,
	registered,
	type Judgement,
} from "@shared/play";
import {
	createMakers,
	createShow,
	createSubtitles,
	people,
	readModel,
	type Show,
	type Shown,
} from "@shared/stage";
import type { Host, Playing } from "../host";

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
	};
	const listeners = new Set<() => void>();
	function set(next: Partial<Playing>) {
		state = { ...state, ...next };
		for (const listener of listeners) listener();
	}

	let show: Show | undefined;
	let work: Judgement | undefined;
	/** The picture is another though its second is the same. */
	let changed = true;
	/** It was playing when something had to be made first. */
	let waits = false;
	let last: Shown | undefined;
	let closed = false;
	let frame = 0;
	const failed = (error: unknown) => {
		if (closed) return;
		cancelAnimationFrame(frame);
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
		});
	}

	function draw() {
		frame = requestAnimationFrame(draw);
		if (!show || state.state === "lost") return;
		const { clock } = show;
		const second = clock.at(now());
		const playing = clock.playing(now());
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
		show = createShow({
			renderer,
			registered,
			makers: createMakers(model),
			lost: () => set({ state: "lost", playing: false }),
		});
		show.clock.hasten(state.speed, now());
		fit();
		if (work) begin(work);
		draw();
	}
	if (renderer) open(renderer).catch(failed);
	// Nobody watches a page that is not to be seen.
	const hidden = () => {
		if (document.hidden) show?.clock.stop(now());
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
		put(judged) {
			work = judged;
			if (show && state.state !== "failed") begin(judged);
		},
		play() {
			if (!show) return;
			const { clock } = show;
			if (clock.at(now()) >= clock.seconds()) clock.to(0, now());
			clock.play(now());
		},
		stop() {
			waits = false;
			show?.clock.stop(now());
		},
		to: (second) => show?.clock.to(second, now()),
		again(event) {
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
			show?.dispose();
			renderer?.dispose();
			// (A browser lets only so many of these be.)
			renderer?.forceContextLoss();
		},
	};
}
