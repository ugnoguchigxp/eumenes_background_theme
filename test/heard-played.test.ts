/** Sound goes by the work's clock: with a context of numbers alone, in place of a loudspeaker. */
import { expect, test } from "bun:test";
import { type Clip, createSound, type Cue } from "../src/player";

const LATE = 0.1;
type Started = { clip: string; at: number; into: number; stopped?: number };
/** Every clip's data is its own name; what is started and stopped is written down. */
async function playing(cues: Cue[], clips: Record<string, Omit<Clip, "data">>) {
	const started: Started[] = [];
	const param = () => ({
		value: 1,
		setValueAtTime() {},
		linearRampToValueAtTime() {},
		cancelScheduledValues() {},
		setTargetAtTime(this: { value: number }, to: number) {
			this.value = to;
		},
	});
	// (What it is given is kept as it is: a copy would lose what is set.)
	const node = <T extends object>(own: T) =>
		Object.assign(own, { connect: (to: unknown) => to });
	const gains: { gain: { value: number } }[] = [];
	const context = {
		currentTime: 5,
		outputLatency: LATE,
		state: "running",
		destination: {},
		decodeAudioData: async (bytes: ArrayBuffer) => {
			const clip = new TextDecoder().decode(bytes);
			return { clip, duration: clips[clip]!.seconds };
		},
		createGain() {
			const made = node({ gain: param() });
			gains.push(made);
			return made;
		},
		createBufferSource() {
			const own = { clip: "", at: 0, into: 0 } as Started;
			return node({
				playbackRate: param(),
				set buffer(it: { clip: string }) {
					own.clip = it.clip;
				},
				start(at: number, into: number) {
					started.push(Object.assign(own, { at, into }));
				},
				stop(at: number) {
					own.stopped = at;
				},
			});
		},
	};
	const sound = await createSound(
		context as unknown as AudioContext,
		Object.fromEntries(
			Object.entries(clips).map(([name, it]) => [
				name,
				{ ...it, data: btoa(name) },
			]),
		),
		cues,
	);
	/** The work's clock and the context's go on alike. */
	const go = (from: number, seconds: number, speed = 1) => {
		const began = context.currentTime;
		for (let t = 0; t <= seconds; t += 1 / 50) {
			context.currentTime = began + t;
			sound.follow(from + t * speed, true, speed);
		}
	};
	// (The first three gains are those of the kinds, in the order that they are named in.)
	const loud = { voice: gains[0]!, effect: gains[1]!, music: gains[2]! };
	return { sound, context, started, go, loud };
}
const line: Cue = { clip: "line", kind: "voice", from: 2, to: 4 };

test("a sound is sent out as much earlier as it takes to be heard, and is set only once while all goes on", async () => {
	const { context, started, go, sound } = await playing([line], {
		line: { seconds: 2 },
	});
	const began = context.currentTime;
	go(1, 2);
	expect(started).toHaveLength(1);
	// The work is at 2 a second after it began.
	expect(started[0]!.at + LATE).toBeCloseTo(began + 1);
	expect(started[0]!.into).toBe(0);
	expect(sound.ahead(1 + context.currentTime - began)).toBeCloseTo(0);
});

test("faster, it is there as much sooner", async () => {
	const { context, started, go } = await playing([line], {
		line: { seconds: 2 },
	});
	const began = context.currentTime;
	go(0, 0.5, 2);
	expect(started[0]!.at + LATE).toBeCloseTo(began + 1);
});

test("gone to the middle of a line one hears the rest of it, and after it nothing", async () => {
	const { context, started, go } = await playing([line], {
		line: { seconds: 2 },
	});
	go(0, 0.1);
	const before = started[0]!;
	expect(before.stopped).toBeUndefined();
	go(3, 0.1);
	expect(before.stopped).toBeLessThan(context.currentTime + 0.1);
	const { at, into } = started[1]!;
	// What is heard at the time it begins is what the work has come to by then.
	const began = context.currentTime - 0.1;
	expect(into).toBeCloseTo(3 - line.from + (at + LATE - began), 1);
	go(5, 0.1);
	expect(started).toHaveLength(2);
});

test("come to where a line begins one hears all of it, so much later as it takes to be heard", async () => {
	const { context, started, go, sound } = await playing([line], {
		line: { seconds: 2 },
	});
	// (The browser has let the sound begin only a moment after the clock.)
	const began = context.currentTime;
	go(line.from + 0.12, 1);
	expect(started).toHaveLength(1);
	expect(started[0]!.into).toBe(0);
	expect(started[0]!.at).toBeGreaterThan(began);
	expect(
		sound.ahead(line.from + 0.12 + context.currentTime - began),
	).toBeCloseTo(0);
});

test("stopped, or with the page's sound off, nothing is heard", async () => {
	const { context, sound, started, go } = await playing([line], {
		line: { seconds: 2 },
	});
	go(2, 0.5);
	sound.follow(2.5, false, 1);
	expect(started[0]!.stopped).toBeLessThan(context.currentTime + 0.1);
	expect(sound.ahead(2.5)).toBeUndefined();
	context.state = "suspended";
	go(2, 0.5);
	expect(started).toHaveLength(1);
});

test("of the music only the piece that was chosen is played, and it gives way while somebody speaks", async () => {
	const piece = (piece: number): Cue => ({
		clip: `piece-${piece}`,
		kind: "music",
		from: 0,
		to: 60,
		soft: true,
		piece,
	});
	const { sound, started, go, loud } = await playing(
		[piece(0), piece(1), line],
		{
			"piece-0": { seconds: 30 },
			"piece-1": { seconds: 30 },
			line: { seconds: 2 },
		},
	);
	const names = () => started.map(({ clip }) => clip);
	go(0, 0.1);
	expect(names()).toEqual(["line"]);
	sound.choose(1);
	go(0.1, 0.1);
	expect(names()).toEqual(["line", "piece-1", "line"]);
	expect(loud.music.gain.value).toBe(1);
	go(2.5, 0.1);
	expect(loud.music.gain.value).toBeLessThan(0.6);
	// Nobody is heard to speak: there is nothing to give way to.
	sound.let("voice", false);
	go(2.6, 0.1);
	expect(loud.voice.gain.value).toBe(0);
	expect(loud.music.gain.value).toBe(1);
	sound.let("music", false);
	go(2.7, 0.1);
	expect(loud.music.gain.value).toBe(0);
});

test("what goes round is entered where it has come to", async () => {
	const river: Cue = { clip: "river", kind: "effect", from: 0, to: 40 };
	const { started, go } = await playing([river], {
		river: { seconds: 10, loops: true },
	});
	go(23, 0.1);
	expect(started[0]!.into).toBeCloseTo(3.15);
});

test("the music is silent as long as something is heard that is to be heard alone", async () => {
	const { sound, go, loud } = await playing(
		[
			{ clip: "piece", kind: "music", from: 0, to: 20, soft: true, piece: 0 },
			{ clip: "gasp", kind: "effect", from: 2, to: 4 },
		],
		{ piece: { seconds: 20 }, gasp: { seconds: 2, alone: true } },
	);
	sound.choose(0);
	go(1, 0.1);
	expect(loud.music.gain.value).toBe(1);
	go(2.5, 0.1);
	expect(loud.music.gain.value).toBe(0);
	go(4.1, 0.1);
	expect(loud.music.gain.value).toBe(1);
	// Without the sound itself the music goes on.
	sound.let("effect", false);
	go(2.5, 0.1);
	expect(loud.music.gain.value).toBe(1);
});
