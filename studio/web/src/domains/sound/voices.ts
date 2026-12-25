/**
 * The voices of a work's lines: which of them somebody has said already, and those that are still to be made. Nothing
 * here is waited for: a line without a voice is played as long as one reads it.
 */
import { linesOf, type Asked, type Work } from "@shared/play";
import type { Voice } from "@shared/schemas/sounds";
import { ApiStatusError } from "../../api";

export type VoiceServer = {
	find(lines: Asked[]): Promise<{ speaks: boolean; voices: (Voice | null)[] }>;
	one(asked: Asked): Promise<Voice>;
};
export type Voicing = {
	/** Whether voices can be made. */
	speaks: boolean;
	/** How many lines have none yet, though whoever says them has a voice. */
	missing: number;
	making: boolean;
	/** Why the last one could not be made. */
	told?: string | undefined;
};
export type Voices = ReturnType<typeof createVoices>;

/**
 * Milliseconds after the last change until new words are looked for, and until voices are made of them by themselves;
 * and until it is looked again when nobody answered.
 */
const [LOOK, MAKE, AGAIN] = [200, 1500, 3000];
const keyOf = ({ name, pace, high, read }: Asked) =>
	JSON.stringify([name, pace, high, read]);

export function createVoices(server: VoiceServer) {
	/** Each line that was ever looked for; null if nobody has said it. */
	const known = new Map<string, Voice | null>();
	let lines = new Map<string, Asked>();
	let state: Voicing = { speaks: false, missing: 0, making: false };
	const listeners = new Set<() => void>();
	/** Told when lines are heard otherwise than before. */
	const hearers = new Set<() => void>();
	let looking: ReturnType<typeof setTimeout> | undefined;
	let waiting: ReturnType<typeof setTimeout> | undefined;
	let closed = false;
	/** Somebody has had voices made for this work: what is written anew in it is said anew by itself. */
	let voiced = false;
	/** Lines that could not be said when they were asked for last. */
	const unsaid = new Set<string>();
	/** How many could not be said one after the other. Then nobody is there who speaks, and none is asked for by itself. */
	let failed = 0;
	const GONE = 2;

	function set(next: Partial<Voicing>) {
		state = { ...state, ...next };
		for (const listener of listeners) listener();
	}
	const missing = () =>
		[...lines].flatMap(([key, asked]) =>
			known.get(key) === null ? [{ key, asked }] : [],
		);
	const count = () => set({ missing: missing().length });

	/** (One after the other, so that nothing is looked for twice.) */
	let last: Promise<void> = Promise.resolve();
	/** (What cannot be found out now is found out a little later.) */
	const looked = () =>
		(last = last.then(look).catch(() => {
			if (closed) return;
			clearTimeout(looking);
			looking = setTimeout(looked, AGAIN);
		}));
	async function look() {
		const asked = [...lines].filter(([key]) => !known.has(key));
		if (!asked.length || closed) return;
		const { speaks, voices } = await server.find(asked.map(([, it]) => it));
		if (closed) return;
		asked.forEach(([key], i) => known.set(key, voices[i] ?? null));
		voiced ||= voices.some((it) => it);
		set({ speaks, missing: missing().length });
		if (voices.some((it) => it)) for (const hearer of hearers) hearer();
	}

	/** The next line to be said; one that could not be said before comes last, or, if nobody asks for it, not at all. */
	function next(done: ReadonlySet<string>, again: boolean) {
		const all = missing().filter(({ key }) => !done.has(key));
		const fresh = all.find(({ key }) => !unsaid.has(key));
		return fresh ?? (again ? all[0] : undefined);
	}
	/** Has all lines said that nobody has said yet, one after the other. One that cannot be said hinders no other. */
	async function make(again = true) {
		clearTimeout(waiting);
		if (state.making || !state.speaks) return;
		if (again) failed = 0;
		set({ making: true, told: undefined });
		const done = new Set<string>();
		let any = false;
		while (failed < GONE) {
			const one = next(done, again);
			if (!one) break;
			const { key, asked } = one;
			done.add(key);
			try {
				known.set(key, await server.one(asked));
				unsaid.delete(key);
				[any, voiced, failed] = [true, true, 0];
				count();
			} catch (error) {
				unsaid.add(key);
				const { status, problem } =
					error instanceof ApiStatusError ? error : {};
				set({ told: problem?.message ?? "サーバーにつながりません。" });
				// (422: it is the line that is wrong, and not whoever speaks.)
				if (status === undefined) failed = GONE;
				else if (status !== 422) failed++;
			}
			if (closed) return;
		}
		set({ making: false });
		if (any) for (const hearer of hearers) hearer();
	}
	/** When nothing has been changed for a moment, what is new is said. */
	function wait() {
		clearTimeout(waiting);
		waiting = setTimeout(async () => {
			await looked();
			if (voiced && failed < GONE && next(new Set(), false)) await make(false);
		}, MAKE);
	}

	return {
		now: () => state,
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
		onHeard: (hearer: () => void) => void hearers.add(hearer),
		/** From now on it is about the lines of this work. */
		put(work: Work) {
			const now = new Map(
				linesOf(work).map(({ asked }) => [keyOf(asked), asked]),
			);
			const same =
				now.size === lines.size &&
				[...now.keys()].every((it) => lines.has(it) && known.has(it));
			if (same) return;
			lines = now;
			count();
			clearTimeout(looking);
			looking = setTimeout(looked, LOOK);
			wait();
		},
		/** The same for the first work, which is waited for: it is shown as it is heard from the beginning. */
		async open(work: Work) {
			lines = new Map(linesOf(work).map(({ asked }) => [keyOf(asked), asked]));
			await looked();
		},
		/** The clip of a line, if somebody has said it. (What is in it is read when it is to be heard.) */
		voiced(asked: Asked) {
			const voice = known.get(keyOf(asked));
			return voice
				? { name: voice.name, clip: { data: "", seconds: voice.seconds } }
				: undefined;
		},
		make: () => make(),
		close() {
			closed = true;
			clearTimeout(looking);
			clearTimeout(waiting);
		},
	};
}
