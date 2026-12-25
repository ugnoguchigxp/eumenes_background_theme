/**
 * Renders 4-view turnaround sheets, progress stacks, and comparison grids for likeness tuning.
 * Uses ./studio.ts (headless Chromium) and sharp. Outputs go to verification-reports/ (not kept by git).
 */
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import sharp from "sharp";
import type { Asked } from "./asked";
import type { Sheet } from "./sheet-page";
import type { openStudio } from "./studio";

export type Studio = Awaited<ReturnType<typeof openStudio>>;

const FOUR_VIEWS: readonly Pick<
	Sheet,
	"view" | "turns" | "width" | "height"
>[] = [
	{ view: "face", turns: [0, 28, 80], width: 260, height: 300 },
	{ view: "bust", turns: [14], width: 260, height: 300 },
	{ view: "upper", turns: [35], width: 220, height: 300 },
];

/** Five views of one person stitched horizontally: front (0), 3/4 (28), profile (80), bust (14), and mid-shot (35). */
export async function shootFour(
	studio: Studio,
	person: Asked,
	to: string,
): Promise<string> {
	await mkdir(dirname(to), { recursive: true });
	const tmp = `${to}.parts`;
	await mkdir(tmp, { recursive: true });
	const strips: Buffer[] = [];
	const widths: number[] = [];
	let totalWidth = 0;
	let height = 320;
	try {
		for (const [i, spec] of FOUR_VIEWS.entries()) {
			const file = join(tmp, `part-${i}.webp`);
			await studio.draw(
				{
					people: [person],
					turns: spec.turns,
					view: spec.view,
					width: spec.width,
					height: spec.height,
					columns: spec.turns.length,
				},
				file,
			);
			const buf = Buffer.from(await Bun.file(file).arrayBuffer());
			const meta = await sharp(buf).metadata();
			strips.push(buf);
			widths.push(meta.width ?? spec.width * spec.turns.length);
			height = meta.height ?? spec.height;
			totalWidth += meta.width ?? spec.width * spec.turns.length;
		}
		let left = 0;
		const inputs = strips.map((input, i) => {
			const out = { input, left, top: 0 };
			left += widths[i]!;
			return out;
		});
		await sharp({
			create: {
				width: totalWidth,
				height,
				channels: 4,
				background: { r: 235, g: 233, b: 228, alpha: 1 },
			},
		})
			.composite(inputs)
			.webp({ quality: 88 })
			.toFile(to);
	} finally {
		await Bun.$`rm -rf ${tmp}`.quiet();
	}
	return to;
}

/** Stack multiple 4-view images vertically to visualize round-by-round progress. */
export async function stackProgress(
	paths: readonly string[],
	to: string,
): Promise<string> {
	if (!paths.length) throw new Error("no images to stack");
	await mkdir(dirname(to), { recursive: true });
	const buffers = await Promise.all(
		paths.map(async (p) => Buffer.from(await Bun.file(p).arrayBuffer())),
	);
	const metas = await Promise.all(buffers.map((b) => sharp(b).metadata()));
	const width = Math.max(...metas.map((m) => m.width ?? 0));
	let top = 0;
	const inputs = buffers.map((input, i) => {
		const out = { input, left: 0, top };
		top += metas[i]!.height ?? 0;
		return out;
	});
	await sharp({
		create: {
			width,
			height: top,
			channels: 4,
			background: { r: 235, g: 233, b: 228, alpha: 1 },
		},
	})
		.composite(inputs)
		.webp({ quality: 86 })
		.toFile(to);
	return to;
}

/** Render multiple people in a grid (each showing front 0 and 3/4 28 degrees). */
export async function shootGrid(
	studio: Studio,
	items: readonly { id: string; person: Asked }[],
	to: string,
	{
		columns = 6,
		turns = [0, 28] as readonly number[],
		view = "face" as Sheet["view"],
		width = 240,
		height = 280,
	} = {},
): Promise<string> {
	await mkdir(dirname(to), { recursive: true });
	await studio.draw(
		{
			people: items.map(({ person }) => person),
			turns,
			view,
			width,
			height,
			columns,
		},
		to,
	);
	return to;
}
