/** A stage on which nothing is drawn: it keeps the times of the real one, and stands still until it is told. */
import {
	cuesOf,
	playedAt,
	registered,
	tableAt,
	timetables,
	timingOf,
	type Judgement,
	type Order,
} from "@shared/play";
import type { Host, Playing } from "../src/domains/stage/host";

const body = {
	speed: 1.1,
	quickening: 1.2,
	turning: 1.75,
	lifting: 4,
	grasp: 0.45,
	handing: 2.4,
	reach: 0.55,
	front: 0.18,
};

export function fakeHost() {
	let state: Playing = {
		state: "making",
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
	let tables: ReturnType<typeof timetables> = [];
	const listeners = new Set<() => void>();
	const set = (now: Partial<Playing>) => {
		state = { ...state, ...now };
		for (const listener of listeners) listener();
	};
	const to = (wanted: number) => {
		const second = Math.min(Math.max(0, wanted), state.seconds);
		const table = tableAt(tables, second);
		set({
			state: table ? "ready" : "empty",
			second,
			scene: table?.scene,
			events: (table?.events ?? []).flatMap(({ id, from, to }) =>
				from <= second && second < to ? [id] : [],
			),
			marks: table ? [{ mark: "bank", x: 0.7, y: 0.3 }] : [],
		});
	};
	/** Every work that was shown, one after the other. */
	const shown: Judgement[] = [];
	/** What it was told by whoever watches, and when it was to wait; it can do none of it if `can` says so. */
	const told: (Order["do"] | "hold" | "release")[] = [];
	const can = { obey: true };
	/** From where to where somebody has listened. */
	const listened: [number, number][] = [];
	let closed = false;
	const host: Host = {
		mount(place) {
			const picture = document.createElement("canvas");
			place.append(picture);
			return () => picture.remove();
		},
		now: () => state,
		subscribe(listener) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
		put(judged, track) {
			shown.push(judged);
			const bodies = Object.fromEntries(
				judged.work.cast.map(({ id }) => [id, body]),
			);
			const saying = track && timingOf(track).saying;
			tables = timetables(judged, registered, {
				bodies,
				...(saying && { saying }),
			});
			set({
				seconds: tables.at(-1)?.to ?? 0,
				scenes: tables,
				tables,
				cues: track
					? cuesOf(tables, track, (_, __, [step]) => [
							{ second: step!.when, wet: false },
						])
					: [],
				times: new Map(
					tables.flatMap(({ events }) => events.map((it) => [it.id, it])),
				),
			});
			to(state.second);
		},
		play: () => set({ playing: true }),
		stop: () => set({ playing: false }),
		to,
		listen: (from, until) => void listened.push([from, until]),
		let: (kind, heard) => set({ heard: { ...state.heard, [kind]: heard } }),
		wave: (clip) => (clip.startsWith("voice") ? [0, 1, 0.5] : undefined),
		again(event) {
			const from = state.times.get(event)?.from;
			if (from !== undefined) to(from);
		},
		see: (shot) => set({ shot }),
		hasten: (speed) => set({ speed }),
		obey(order) {
			told.push(order.do);
			return can.obey;
		},
		hold() {
			told.push("hold");
			return { played: playedAt(tables, state.second), shot: "wide" };
		},
		release: () => void told.push("release"),
		close: () => (closed = true),
	};
	return { host, set, shown, told, can, listened, closed: () => closed };
}
