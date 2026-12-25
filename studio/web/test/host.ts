/** A stage on which nothing is drawn: it keeps the times of the real one, and stands still until it is told. */
import {
	playedAt,
	registered,
	tableAt,
	timetables,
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
		put(judged) {
			shown.push(judged);
			const bodies = Object.fromEntries(
				judged.work.cast.map(({ id }) => [id, body]),
			);
			tables = timetables(judged, registered, { bodies });
			set({
				seconds: tables.at(-1)?.to ?? 0,
				scenes: tables,
				times: new Map(
					tables.flatMap(({ events }) => events.map((it) => [it.id, it])),
				),
			});
			to(state.second);
		},
		play: () => set({ playing: true }),
		stop: () => set({ playing: false }),
		to,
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
	return { host, set, shown, told, can, closed: () => closed };
}
