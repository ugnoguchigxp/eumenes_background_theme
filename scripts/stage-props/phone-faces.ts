/** The moving parts stay in the Blender source. A small print carries the markings on a single mesh for the web. */
import { join } from "node:path";
import sharp from "sharp";

const black = "#171b22";
const ivory = "#e4dfce";
const metal = "#b2b6ba";
const disc = (x: number, y: number, r: number, fill: string) =>
	`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect = (
	x: number,
	y: number,
	w: number,
	h: number,
	fill: string,
	radius = 2,
) =>
	`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${radius}"/>`;
const label = (x: number, y: number, h: number, word: string, fill = black) =>
	`<text x="${x}" y="${y}" font-family="sans-serif" text-anchor="middle" font-weight="bold" font-size="${h}" fill="${fill}">${word}</text>`;
const repeat = (n: number, draw: (i: number) => string) =>
	Array.from({ length: n }, (_, i) => draw(i)).join("");
function dial(publicPhone = false) {
	return (
		rect(0, 0, 128, 128, ivory) +
		disc(64, 64, 49, "#6b6d72") +
		disc(64, 63, 48, metal) +
		disc(64, 64, 23, black) +
		disc(64, 64, 20, ivory) +
		label(64, 62, 10, publicPhone ? "10" : "TEL") +
		rect(48, 64, 32, 1, black) +
		label(64, 74, 10, publicPhone ? "LOCAL" : "25-08") +
		repeat(10, (i) => {
			const a = ((51 + 30 * i) * Math.PI) / 180;
			const [x, y] = [Math.cos(a), -Math.sin(a)];
			return (
				disc(64 + x * 36, 65 + y * 36, 9, "#e3e2dc") +
				disc(64 + x * 36, 64 + y * 36, 8.7, black) +
				label(64 + x * 55, 68 + y * 55, 12, String((i + 1) % 10))
			);
		})
	);
}
function keys(w: number, h: number, fill: string) {
	return repeat(12, (i) => {
		const x = (i % 3) * w,
			y = Math.floor(i / 3) * h;
		return (
			rect(x + 1, y + 1, w - 2, h - 2, fill, 3) +
			label(x + w / 2, y + h * 0.73, h * 0.76, "123456789*0#"[i]!)
		);
	});
}
function plate() {
	return (
		rect(0, 0, 48, 108, "#43474d", 0) +
		rect(2, 3, 44, 15, black) +
		label(28, 15, 12, "1985", "#ff966c") +
		`<g transform="translate(2 21)">${keys(14.66, 14, ivory)}</g>` +
		repeat(6, (i) => {
			const x = 2 + (i % 3) * 14.66,
				y = i < 3 ? 79 : 92;
			return (
				rect(
					x + 1,
					y,
					12,
					10,
					i === 0 ? "#567e62" : i === 2 ? "#a04a44" : "#606469",
				) +
				label(
					x + 7,
					y + 7,
					4.8,
					["SND", "CLR", "END", "STO", "RCL", "PWR"][i]!,
					ivory,
				)
			);
		})
	);
}
const coin = (x: number, value: string) =>
	rect(x, 0, 40, 55, metal, 4) +
	label(x + 14, 24, 13, value) +
	`<path transform="translate(${x + 27},14)" d="M0 11V0H10V11H8M5 0V5M0 5H10" fill="none" stroke="${black}" stroke-width="1.5"/>` +
	rect(x + 5, 34, 30, 6, black);
function controls() {
	return (
		rect(0, 0, 118, 224, "#529c72", 0) +
		coin(13, "10") +
		coin(64, "100") +
		rect(9, 64, 100, 32, "#393f43", 5) +
		rect(16, 69, 86, 22, "#8e9a76") +
		label(91, 86, 19, "0") +
		rect(9, 103, 100, 21, "#343941", 5) +
		rect(18, 113, 82, 6, black) +
		label(59, 139, 9, "TELEPHONE CARD", ivory) +
		rect(10, 144, 76, 80, "#383d41", 5) +
		`<g transform="translate(12 146)">${keys(24, 19, metal)}</g>` +
		disc(102, 191, 13, ivory) +
		disc(102, 191, 10, "#bd493f")
	);
}

/** The bottom ninth is plain white, sampled at a single point for the solid-colour faces. */
async function print(
	work: string,
	name: string,
	width: number,
	height: number,
	art: string,
	pixels: number,
) {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 3}" height="${height * 3}" viewBox="0 0 ${width} ${height}">${art}</svg>`;
	await sharp(Buffer.from(svg))
		.resize(pixels)
		.flatten({ background: metal })
		.extend({
			bottom: Math.round((pixels * height) / width / 8),
			background: "white",
		})
		.webp({ lossless: true })
		.toFile(join(work, name + ".webp"));
}
async function screen(work: string, name: string, bottom: number) {
	await sharp(join(import.meta.dir, name + ".svg"))
		.flatten({ background: black })
		.extend({ bottom, background: "white" })
		.webp({ lossless: true })
		.toFile(join(work, name + ".webp"));
}
export const telephoneFaces: Record<string, (work: string) => Promise<void>> = {
	"rotary-phone": (work) => print(work, "rotary-phone", 128, 128, dial(), 128),
	"red-payphone": (work) =>
		print(work, "red-payphone", 176, 128, dial(true) + coin(134, "10"), 176),
	"brick-phone": (work) => print(work, "brick-phone", 48, 108, plate(), 112),
	payphone: (work) => print(work, "payphone", 118, 224, controls(), 118),
	"flip-phone": (work) => screen(work, "flip-phone", 72),
	"first-iphone": (work) => screen(work, "first-iphone", 60),
	smartphone: (work) => screen(work, "smartphone", 75),
};
