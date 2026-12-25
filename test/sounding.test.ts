/** What is begun and ended to be heard while a work plays, and while it is changed. No sound is made here. */
import { expect, test } from "bun:test";
import { createSound, type Cue } from "../src/player";

type Source = { started: [number, number]; ended?: number; loud: number[] };
/** A context whose time goes on only when it is told, and what was heard in it. Every clip lasts four seconds. */
function silent() {
	const heard: Source[] = [];
	const wire = (it: object) => {
		const out = { connect: (to: object) => to, disconnect() {}, ...it };
		return out;
	};
	const param = (value = 1) => ({
		value,
		cancelScheduledValues() {},
		setValueAtTime() {},
		setTargetAtTime() {},
		linearRampToValueAtTime() {},
	});
	const context = {
		currentTime: 0,
		outputLatency: 0,
		baseLatency: 0,
		state: "running",
		destination: {},
		decodeAudioData: async () => ({ duration: 4 }),
		createGain: () => wire({ gain: param() }),
		createWaveShaper: () => wire({ curve: undefined, bends: true }),
		createBufferSource() {
			const own: Source = { started: [0, 0], loud: [] };
			return wire({
				playbackRate: param(),
				connect(gain: { gain: { value: number }; connect: object }) {
					own.loud = [gain.gain.value];
					return gain;
				},
				start(when: number, offset: number) {
					own.started = [when, offset];
					heard.push(own);
				},
				stop: (when: number) => (own.ended = when),
			});
		},
		close: async () => {},
	};
	return { context, heard };
}
const clip = { data: new Uint8Array(1), seconds: 4 };
const cue = (clip: string, from: number, loud?: number): Cue => ({
	clip,
	kind: "effect",
	from,
	to: from + 4,
	...(loud !== undefined && { loud }),
});
const near = (it: number, to: number) => expect(it).toBeCloseTo(to, 1);

test("what stays the same is heard on while something else is put in, and only that is begun", async () => {
	const { context, heard } = silent();
	const clips = { a: clip, b: clip };
	const [a, b] = [cue("a", 0), cue("b", 6)];
	const sound = await createSound(context as never, clips, [a, b]);
	sound.follow(0, true, 1);
	expect(heard).toHaveLength(2);
	near(heard[1]!.started[0], 6);
	context.currentTime = 2;
	await sound.put(clips, [a, cue("b", 7)]);
	sound.follow(2, true, 1);
	expect(heard).toHaveLength(3);
	// (All are told when they are to stop at their end: only the one that went stops now.)
	near(heard[1]!.ended!, 2);
	expect(heard[0]!.ended ?? 4).toBeGreaterThan(3.5);
	near(heard[2]!.started[0], 7);
	// One that is put where it would be sounding already is heard from its midst.
	await sound.put(clips, [a, cue("b", 1)]);
	near(heard.at(-1)!.started[0], 2);
	near(heard.at(-1)!.started[1], 1);
});

test("what is put while nothing plays is begun when it plays, and the last that was put counts", async () => {
	const { context, heard } = silent();
	const sound = await createSound(context as never, {}, []);
	await Promise.all([
		sound.put({ a: clip }, [cue("a", 0)]),
		sound.put({ b: clip }, [cue("b", 1), cue("b", 5)]),
	]);
	expect(heard).toEqual([]);
	expect(sound.clip("b")).toBeDefined();
	sound.follow(0, true, 1);
	expect(heard).toHaveLength(2);
	sound.follow(0, false, 1);
	expect(heard.every(({ ended }) => ended !== undefined)).toBe(true);
});

test("each is as loud as it is to be", async () => {
	const { context, heard } = silent();
	const sound = await createSound(context as never, { a: clip }, [
		cue("a", 0),
		cue("a", 1, -20),
		cue("a", 2, 6),
	]);
	sound.follow(0, true, 1);
	near(heard[0]!.loud[0]!, 1);
	near(heard[1]!.loud[0]!, 0.1);
	near(heard[2]!.loud[0]!, 2);
});
