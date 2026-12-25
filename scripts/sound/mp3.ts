/** What all that is heard is kept as: MP3, which every browser and player reads. */

const text = (bytes: Uint8Array, at: number, long: number) =>
	new TextDecoder("latin1").decode(bytes.subarray(at, at + long));
/** Where the first frame begins: behind what is told of the file, if anything is. */
function firstFrame(bytes: Uint8Array): number | undefined {
	const [a = 0, b = 0, c = 0, d = 0] = bytes.subarray(6, 10);
	// (Of each byte of this number, seven bits count.)
	const told = (a << 21) | (b << 14) | (c << 7) | d;
	const at = text(bytes, 0, 3) === "ID3" ? 10 + told : 0;
	return bytes[at] === 0xff && (bytes[at + 1]! & 0xe6) === 0xe2
		? at
		: undefined;
}
export const isMp3 = (bytes: Uint8Array) => firstFrame(bytes) !== undefined;

const RATES = [44_100, 48_000, 32_000];
/** Seconds of an MP3 file as ffmpeg writes it: its first frame says how many there are, and how much of them is not heard. */
export function secondsOfMp3(bytes: Uint8Array): number | undefined {
	const at = firstFrame(bytes);
	if (at === undefined || bytes.length < at + 200) return undefined;
	const [, version, third, fourth] = bytes.subarray(at, at + 4);
	const kind = (version! >> 3) & 3;
	const whole = kind === 3;
	const rate = RATES[(third! >> 2) & 3];
	if (rate === undefined || kind === 1) return undefined;
	const mono = fourth! >> 6 === 3;
	const tag = at + 4 + (whole ? (mono ? 17 : 32) : mono ? 9 : 17);
	if (!["Xing", "Info"].includes(text(bytes, tag, 4))) return undefined;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
	const says = view.getUint32(tag + 4);
	if (!(says & 1)) return undefined;
	const frames = view.getUint32(tag + 8);
	// (How many bytes there are, a table of a hundred places and how good it is may stand before who made it.)
	const maker =
		tag + 12 + (says & 2 ? 4 : 0) + (says & 4 ? 100 : 0) + (says & 8 ? 4 : 0);
	const [x, y, z] = bytes.subarray(maker + 21, maker + 24);
	const unheard = ((x! << 4) | (y! >> 4)) + (((y! & 15) << 8) | z!);
	const slower = kind === 3 ? 1 : kind === 2 ? 2 : 4;
	return (frames * (whole ? 1152 : 576) - unheard) / (rate / slower);
}
