/** Compare still portraits from observation cards in the supplied order. */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { short } from "./asked";
import { readModel } from "./model";
import { type PortraitCard, portraitCard } from "./portrait-card";
import { portraitSearch } from "./portrait-search";
import { openStudio } from "./studio";
import { stackProgress } from "./likeness-sheet";

export async function comparePortraits(
	cards: PortraitCard[],
	folder: string,
	report = "people-feature-search-2026-12-26",
) {
	const dir = join(
		import.meta.dir,
		"../../verification-reports",
		report,
		folder,
	);
	const model = readModel(
		await Bun.file(join(import.meta.dir, "people.bin")).bytes(),
	);
	const find = portraitSearch(model);
	await mkdir(dir, { recursive: true });
	const people = cards.map((card) => find(card));
	const saved = people.map((r) => short(r.person));
	await Bun.write(
		join(dir, "results.json"),
		JSON.stringify(
			people.map(({ report }, i) => ({
				input: cards[i],
				result: saved[i],
				report,
			})),
			null,
			2,
		) + "\n",
	);
	const studio = await openStudio();
	try {
		const draw = (
			name: string,
			view: "face" | "body",
			turn: number,
			width: number,
			height: number,
		) =>
			studio.draw(
				{
					people: saved,
					view,
					turns: [turn],
					columns: cards.length,
					width,
					height,
				},
				join(dir, name + ".webp"),
			);
		await draw("front", "face", 0, 318, 318);
		await draw("angle", "face", -35, 318, 318);
		await stackProgress(
			["front", "angle"].map((n) => join(dir, n + ".webp")),
			join(dir, "faces.webp"),
		);
		await draw("bodies", "body", 0, 284, 626);
	} finally {
		await studio.close();
	}
	return people;
}
if (import.meta.main) {
	const args = process.argv.slice(2);
	if (!args.length || args.length > 4)
		throw new Error("Supply 1 to 4 JSON observation cards");
	const cards = await Promise.all(
		args.map(async (file) => portraitCard.parse(await Bun.file(file).json())),
	);
	await comparePortraits(cards, "custom");
}
