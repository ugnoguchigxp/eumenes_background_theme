/**
 * Applies registered portraits into the 14 real-person tale scripts under scripts/play/tales/.
 * Preserves each tale's existing costume/wear unless the portrait variant intentionally overrides it
 * (e.g. glasses or leatherJacket).
 *   bun scripts/people/apply-portraits.ts
 */
import { join } from "node:path";
import type { Asked } from "./asked";
import { portraits, resolvePortrait } from "./portraits/index";

const TALES_DIR = join(import.meta.dir, "../play/tales");

type Mapping = [
	file: string,
	castId: string,
	portraitId: string,
	variant: string,
];

const MAPPINGS: Mapping[] = [
	// First wave
	["ten-minute-meeting.json", "mark", "mark", "2006"],
	["fourth-launch.json", "musk", "musk", "2008"],
	["sugar-water.json", "jobs", "jobs", "1983"],
	["coffee-refills.json", "huang", "huang", "1993"],
	["coffee-refills.json", "huang-later", "huang", "2023"],
	["instead-of-a-tip.json", "einstein", "einstein", "1922"],
	["game-boy-and-proteins.json", "student", "hassabis", "1996"],
	["game-boy-and-proteins.json", "demis", "hassabis", "2020"],
	["check-for-no-company.json", "sergey", "sergey", "1998"],
	["no-more-cafes.json", "sergey", "sergey", "2019"],
	["check-for-no-company.json", "larry", "larry", "1998"],
	// Second wave + supporting historical figures
	["tesla-at-sunset.json", "tesla", "tesla", "1882"],
	["pretending-to-be-human.json", "turing", "turing", "1950"],
	["helen-answers.json", "helen", "helen", "1920"],
	["helen-answers.json", "anne", "anne", "1920"],
	["hung-up-on-the-pope.json", "pope", "pope", "2025"],
	["space-plumber.json", "koch", "koch", "2026"],
	["three-baskets-of-pasta.json", "leo", "leo", "2026"],
	["three-baskets-of-pasta.json", "nikki", "nikki", "2026"],
	["sugar-water.json", "sculley", "sculley", "1983"],
	["sugar-water.json", "sculley-old", "sculley", "2011"],
	["ten-minute-meeting.json", "thiel", "thiel", "2006"],
	["ten-minute-meeting.json", "breyer", "breyer", "2006"],
	["check-for-no-company.json", "andy", "andy", "1998"],
];

const byFile = new Map<string, Mapping[]>();
for (const m of MAPPINGS) {
	const list = byFile.get(m[0]) ?? [];
	list.push(m);
	byFile.set(m[0], list);
}

for (const [file, list] of byFile) {
	const path = join(TALES_DIR, file);
	const work = (await Bun.file(path).json()) as {
		cast: { id: string; name: string; person: Asked }[];
	};
	for (const [, castId, portraitId, variant] of list) {
		const actor = work.cast.find((c) => c.id === castId);
		if (!actor) throw new Error(`missing cast ${castId} in ${file}`);
		const entry = portraits[portraitId]!;
		const eraWear = entry.variants[variant]?.wear ?? {};
		const baseWear = entry.base.wear ?? {};
		const nextWear = {
			...actor.person.wear,
			...baseWear,
			...eraWear,
		};
		actor.person = resolvePortrait(portraitId, variant, { wear: nextWear });
		const bytes = JSON.stringify(actor.person).length;
		if (bytes > 4000)
			throw new Error(`${file}:${castId} exceeds 4000 byte limit (${bytes})`);
	}
	await Bun.write(path, `${JSON.stringify(work, null, "\t")}\n`);
	console.log(`Updated ${file} (${list.length} cast)`);
}
