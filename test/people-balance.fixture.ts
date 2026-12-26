/** One search per unchanged card. The optional photo pass reuses that same face. */
import { join } from "node:path";
import { short } from "../scripts/people/asked";
import { comparePortraits } from "../scripts/people/find-portrait";
import { readBalance } from "../scripts/people/portrait-balance";
import { withBalance } from "../scripts/people/portrait-search";
import { openStudio } from "../scripts/people/studio";
import { cards } from "./people-recent.fixture";

if (import.meta.main) {
	const files = process.argv.slice(2);
	if (files.length && files.length !== cards.length)
		throw new Error("Supply either no photos or one frontal photo per card");
	const observations = await Promise.all(files.map(readBalance));
	const folder = "people-face-balance-2026-12-26";
	const rows = await comparePortraits(cards, "same", folder);
	if (observations.length) {
		const dir = join(import.meta.dir, "../verification-reports", folder);
		const data = rows.map(({ person }, i) => ({
			balance: observations[i]!,
			result: short(withBalance(person, observations[i])),
		}));
		await Bun.write(
			join(dir, "balanced.json"),
			JSON.stringify(data, null, 2) + "\n",
		);
		const studio = await openStudio();
		try {
			const people = data.map((row) => row.result);
			await studio.draw(
				{
					people,
					columns: people.length,
					view: "body",
					turns: [0],
					width: 284,
					height: 626,
				},
				join(dir, "bodies.webp"),
			);
			const pairs = rows.flatMap(({ person }, i) => [
				short(person),
				people[i]!,
			]);
			for (const turn of [0, -35])
				await studio.draw(
					{
						people: pairs,
						columns: 2,
						view: "face",
						turns: [turn],
						width: 360,
						height: 360,
					},
					join(dir, turn ? "balance-angle.webp" : "balance.webp"),
				);
		} finally {
			await studio.close();
		}
	}
}
