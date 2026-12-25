/** So many seconds of a tone, with silence before and after it. */
export function wavOf(seconds: number) {
	const [rate, all] = [24_000, Math.round((seconds + 0.4) * 24_000)];
	const wav = Buffer.alloc(44 + all * 2);
	wav.write("RIFF", 0);
	wav.writeUInt32LE(36 + all * 2, 4);
	wav.write("WAVEfmt ", 8);
	wav.writeUInt32LE(16, 16);
	wav.writeUInt16LE(1, 20);
	wav.writeUInt16LE(1, 22);
	wav.writeUInt32LE(rate, 24);
	wav.writeUInt32LE(rate * 2, 28);
	wav.writeUInt16LE(2, 32);
	wav.writeUInt16LE(16, 34);
	wav.write("data", 36);
	wav.writeUInt32LE(all * 2, 40);
	for (let i = 0; i < all; i++) {
		const t = i / rate - 0.2;
		const loud = t > 0 && t < seconds ? 9000 : 0;
		wav.writeInt16LE(Math.round(loud * Math.sin(i / 12)), 44 + i * 2);
	}
	return new Uint8Array(wav);
}
