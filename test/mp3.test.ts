/** MP3 files, as ffmpeg writes them and as LARM does. */
import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { keepVoice } from "../scripts/sound/cut";
import { isMp3, secondsOfMp3 } from "../scripts/sound/mp3";

/** So many seconds of a hum, as a WAV file. */
const hum = async (seconds: number, rate: number, sides: number) => {
	const from = `aevalsrc=${Array(sides).fill("0.2*sin(500*t)").join("|")}:s=${rate}:d=${seconds}`;
	const ran = Bun.spawn(
		["ffmpeg", "-v", "error", "-f", "lavfi", "-i", from, "-f", "wav", "-"],
		{ stdout: "pipe" },
	);
	return new Response(ran.stdout).bytes();
};

test("a voice is kept as long as it was said, whatever it was said with", async () => {
	const folder = await mkdtemp(join(tmpdir(), "mp3-"));
	try {
		const out = join(folder, "said.mp3");
		for (const [seconds, rate, sides] of [
			[1.234, 24_000, 1],
			[0.5, 24_000, 2],
			[2, 48_000, 1],
			[1.7, 44_100, 2],
			[0.8, 8000, 1],
		] as const) {
			await keepVoice(await hum(seconds, rate, sides), out);
			const bytes = await Bun.file(out).bytes();
			expect(isMp3(bytes)).toBe(true);
			expect(secondsOfMp3(bytes), `${rate}, ${sides}`).toBeCloseTo(seconds, 3);
		}
		// (Nothing takes the place of a voice before it is whole.)
		const broken = join(folder, "broken.mp3");
		await expect(keepVoice(new Uint8Array(9), broken)).rejects.toThrow();
		expect(await Bun.file(broken).exists()).toBe(false);
	} finally {
		await rm(folder, { recursive: true, force: true });
	}
});

test("nothing else is taken for one, and one that does not say how long it is has no length", () => {
	const told = (text: string) => new TextEncoder().encode(text);
	for (const other of ["", "ID3", "OggS and more", "RIFF....WAVEfmt "]) {
		expect(isMp3(told(other))).toBe(false);
		expect(secondsOfMp3(told(other))).toBeUndefined();
	}
	const bare = new Uint8Array(400);
	bare.set([0xff, 0xfb, 0x90, 0]);
	expect(isMp3(bare)).toBe(true);
	expect(secondsOfMp3(bare)).toBeUndefined();
});
