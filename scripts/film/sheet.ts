import sharp, { type OverlayOptions } from "sharp";
import { join } from "node:path";
type Tile = {
	image: string;
	frame: number;
	time: number;
	take: string;
	cut: string;
};
const escape = (s: string) =>
	s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
/** Candidate rows and time columns. Labels stay outside the picture. */
export async function sheets(
	dir: string,
	rows: Tile[][],
	width: number,
	height: number,
) {
	const files: string[] = [];
	const w = Math.min(width, 480, Math.round((480 * width) / height));
	const h = Math.round((height * w) / width);
	const across = Math.min(rows[0]!.length, 4);
	const down = Math.max(1, Math.floor(12 / across));
	const many = rows.length > 1;
	async function sheet(cells: Tile[], columns: number) {
		const inputs: OverlayOptions[] = [];
		for (const [i, c] of cells.entries()) {
			const left = (i % columns) * (w + 6),
				top = Math.floor(i / columns) * (h + 34);
			const text = escape(
				`${c.take} / ${c.cut}    #${c.frame}   ${c.time.toFixed(3)}s`,
			);
			const label = Buffer.from(
				`<svg width="${w}" height="28"><text x="6" y="19" font-family="sans-serif" font-size="14" fill="#edeae6">${text}</text></svg>`,
			);
			inputs.push(
				{
					input: await sharp(join(dir, c.image)).resize(w, h).toBuffer(),
					top,
					left,
				},
				{ input: label, left, top: top + h },
			);
		}
		const file = `contact-${files.length + 1}.webp`;
		await sharp({
			create: {
				width: columns * (w + 6) - 6,
				height: Math.ceil(cells.length / columns) * (h + 34) - 6,
				channels: 3,
				background: "#24282c",
			},
		})
			.composite(inputs)
			.webp({ quality: 92 })
			.toFile(join(dir, file));
		files.push(file);
	}
	if (many) {
		for (let i = 0; i < rows[0]!.length; i += across)
			for (let j = 0; j < rows.length; j += down) {
				const selected = rows
					.slice(j, j + down)
					.map((r) => r.slice(i, i + across));
				await sheet(selected.flat(), selected[0]!.length);
			}
	} else {
		const one = rows[0]!;
		for (let i = 0; i < one.length; i += across * down)
			await sheet(one.slice(i, i + across * down), across);
	}
	return files;
}
