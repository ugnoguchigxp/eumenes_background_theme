/**
 * Plays what is heard of a work beside its picture. It goes by the work's own clock: told with every picture which
 * second that is, it lets the sounds run on by themselves, and sets them anew only when they are no longer there.
 */
import type { Clip, Cue } from "./cues";

export type Sound = {
	/** Has the page's sound switched on: a browser lets nobody do so but whoever presses something. */
	wake(): void;
	/** The work is at this second, and goes on so many times as fast, or stands. */
	follow(second: number, playing: boolean, speed: number): void;
	/** From now on this kind is heard or not. */
	let(kind: Cue["kind"], heard: boolean): void;
	/** Which piece of music is played, counted from 0; none if it is not said. */
	choose(piece?: number): void;
	/** Seconds that what is heard now is ahead of the second given, while it plays. */
	ahead(second: number): number | undefined;
	dispose(): void;
};

/** Seconds that sound and picture may be apart; nobody notices it below twice as much. */
const APART = 0.04;
/** Seconds in which the sounds that are to begin are set up. */
const LEAD = 0.05;
/** Seconds in which what is soft comes and goes, and in which all else does when one goes to another place. */
const SOFT = 1.2;
const QUICK = 0.02;
/**
 * Seconds that a line may have begun before one comes to it, and still be heard from its beginning, so much later:
 * without its first syllable nobody would understand it.
 */
const BEGUN = 0.2;
/** How much of the music is left while somebody speaks, and the seconds in which it gives way. */
const UNDER = 0.45;
const GIVES = 0.25;

const bytesOf = (data: string) =>
	Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;

/**
 * How much of the music is left at a second of the work: it gives way to whoever speaks, and is silent for what is to
 * be heard alone.
 */
export function musicLeft(
	clips: Readonly<Record<string, Clip>>,
	cues: readonly Cue[],
	second: number,
): number {
	const now = cues.filter(
		({ from, to }) => from - GIVES <= second && second < to,
	);
	if (now.some(({ clip }) => clips[clip]!.alone)) return 0;
	return now.some(({ kind }) => kind === "voice") ? UNDER : 1;
}

export async function createSound(
	context: AudioContext,
	clips: Readonly<Record<string, Clip>>,
	cues: readonly Cue[],
): Promise<Sound> {
	const buffers = new Map(
		await Promise.all(
			Object.entries(clips).map(
				async ([name, { data }]) =>
					[name, await context.decodeAudioData(bytesOf(data))] as const,
			),
		),
	);
	const kinds = { voice: true, effect: true, music: true };
	const outs = Object.fromEntries(
		Object.keys(kinds).map((kind) => {
			const out = context.createGain();
			out.connect(context.destination);
			return [kind, out];
		}),
	) as Record<Cue["kind"], GainNode>;
	let piece: number | undefined;
	let going: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
	/** The second of the work that was heard at a time of the context's, and how fast it goes on from there. */
	let since: { second: number; time: number; speed: number } | undefined;

	/** Seconds from when something is sent out until it is heard: much, with some headphones. */
	const late = () => context.outputLatency || context.baseLatency || 0;
	const heard = () =>
		since &&
		since.second + (context.currentTime - late() - since.time) * since.speed;

	function silence() {
		const now = context.currentTime;
		for (const { source, gain } of going) {
			gain.gain.cancelScheduledValues(now);
			gain.gain.setTargetAtTime(0, now, QUICK / 3);
			source.stop(now + QUICK * 2);
		}
		going = [];
		since = undefined;
	}
	/** `anew`: one has just come to this second, and has not been hearing what is there. */
	function begin(second: number, speed: number, anew: boolean) {
		const time = context.currentTime + LEAD;
		// What is sent out then is heard later still, and the work has gone on meanwhile.
		const first = second + (LEAD + late()) * speed;
		since = { second: first, time, speed };
		const when = (it: number) => time + Math.max(0, it - first) / speed;
		for (const cue of cues) {
			if (cue.to <= first) continue;
			if (cue.kind === "music" && cue.piece !== piece) continue;
			const buffer = buffers.get(cue.clip)!;
			const { loops } = clips[cue.clip]!;
			const whole = anew && cue.kind === "voice" && second - cue.from <= BEGUN;
			const into = whole ? 0 : Math.max(0, first - cue.from);
			if (!loops && into >= buffer.duration) continue;
			const source = context.createBufferSource();
			source.buffer = buffer;
			source.loop = !!loops;
			source.playbackRate.value = speed;
			const gain = context.createGain();
			source.connect(gain).connect(outs[cue.kind]);
			const [from, to] = [when(cue.from), when(cue.to)];
			const over = (cue.soft ? SOFT : QUICK) / speed;
			if (cue.soft || into) {
				gain.gain.setValueAtTime(0, from);
				gain.gain.linearRampToValueAtTime(
					1,
					from + (into ? QUICK : Math.min(over, (to - from) / 2)),
				);
			}
			if (cue.soft) {
				gain.gain.setValueAtTime(1, Math.max(from + QUICK, to - over));
				gain.gain.linearRampToValueAtTime(0, to);
			}
			source.start(from, loops ? into % buffer.duration : into);
			if (cue.soft) source.stop(to);
			going.push({ source, gain });
		}
	}
	function level(kind: Cue["kind"], much: number, soon = GIVES) {
		outs[kind].gain.setTargetAtTime(much, context.currentTime, soon);
	}
	return {
		wake() {
			void context.resume();
		},
		follow(second, playing, speed) {
			if (!playing || context.state !== "running") {
				if (since) silence();
				return;
			}
			const now = heard();
			if (
				now === undefined ||
				since!.speed !== speed ||
				Math.abs(now - second) > APART * Math.max(1, speed)
			) {
				const anew = now === undefined || Math.abs(now - second) > BEGUN;
				silence();
				begin(second, speed, anew);
			}
			const heardNow = cues.filter(({ kind }) => kinds[kind]);
			if (kinds.music) level("music", musicLeft(clips, heardNow, second));
		},
		let(kind, is) {
			kinds[kind] = is;
			level(kind, is ? 1 : 0, QUICK);
		},
		choose(other) {
			if (other === piece) return;
			piece = other;
			silence();
		},
		ahead(second) {
			const now = heard();
			return now === undefined ? undefined : now - second;
		},
		dispose() {
			silence();
			void context.close();
		},
	};
}
