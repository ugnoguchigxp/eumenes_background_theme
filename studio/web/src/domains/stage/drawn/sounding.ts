/** Has a work heard beside its picture: fetches what is heard in it, and lets it sound by the clock of the show. */
import type { Cue, Track } from "@shared/play";
import { createSound, type Sound } from "@shared/stage";
import { bytesOf } from "../../sound/server";

export type Sounding = ReturnType<typeof openSounding>;
/** How many times a second it is looked how loud a clip is, to be drawn. */
const LOOKS = 60;

/** `came` is told when something has come that can be heard, and seen as a wave. */
export function openSounding(came: () => void) {
	const context = new AudioContext();
	/** What can be heard goes on being so whatever else cannot: each file is asked for by itself. */
	const files = new Map<string, Promise<Uint8Array<ArrayBuffer> | undefined>>();
	const waves = new Map<string, readonly number[]>();
	let sound: Sound | undefined;
	let turn = 0;
	let closed = false;
	const kinds = { voice: true, effect: true, music: true };
	const made = createSound(context, {}, []).then((it) => {
		it.choose(0);
		for (const kind of Object.keys(kinds) as Cue["kind"][])
			it.let(kind, kinds[kind]);
		sound = it;
		return it;
	});
	function fileOf(name: string) {
		let file = files.get(name);
		if (!file) {
			file = bytesOf(name).catch((error: unknown) => {
				console.error(error);
				// (It may be there the next time.)
				files.delete(name);
				return undefined;
			});
			files.set(name, file);
		}
		return file;
	}

	return {
		/** From now on this is heard. */
		async put(clips: Track["clips"], cues: readonly Cue[]) {
			const mine = ++turn;
			const used = [...new Set(cues.map(({ clip }) => clip))];
			const [own, ...read] = await Promise.all([
				made,
				...used.map(async (name) => {
					const data = clips[name]?.data || (await fileOf(name));
					return data ? [[name, { ...clips[name]!, data }] as const] : [];
				}),
			]);
			if (mine !== turn || closed) return;
			const heard = Object.fromEntries(read.flat());
			await own.put(
				heard,
				cues.filter(({ clip }) => heard[clip]),
			);
			if (mine === turn && !closed) came();
		},
		wake: () => void context.resume(),
		follow: (...now: Parameters<Sound["follow"]>) => sound?.follow(...now),
		let(kind: Cue["kind"], heard: boolean) {
			kinds[kind] = heard;
			sound?.let(kind, heard);
		},
		/** How loud a clip is from its beginning to its end, 0 to 1. */
		wave(name: string) {
			const known = waves.get(name);
			if (known) return known;
			const clip = sound?.clip(name);
			if (!clip) return undefined;
			const all = clip.getChannelData(0);
			const long = Math.max(1, Math.floor(clip.sampleRate / LOOKS));
			const loud = Array.from(
				{ length: Math.ceil(all.length / long) },
				(_, i) =>
					all
						.subarray(i * long, (i + 1) * long)
						.reduce((most, it) => Math.max(most, Math.abs(it)), 0),
			);
			const most = Math.max(...loud, 1e-6);
			const wave = loud.map((it) => it / most);
			waves.set(name, wave);
			return wave;
		},
		close() {
			closed = true;
			if (sound) sound.dispose();
			else void context.close();
		},
	};
}
