/** Follow-up stills. Keep the initial observation cards intact for comparison. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { settled, short } from "../scripts/people/asked";
import type { PortraitCard } from "../scripts/people/portrait-card";
import { portraitSearch } from "../scripts/people/portrait-search";
import { openStudio } from "../scripts/people/studio";
import { understood } from "../scripts/people/understood";
import { cards } from "./people-holdout.fixture";
import { make, model } from "./people.fixture";

const changes: {
	original: PortraitCard;
	hair: NonNullable<PortraitCard["hair"]>;
	beard?: NonNullable<PortraitCard["finish"]>["beard"];
	traits: PortraitCard["traits"];
	finish: PortraitCard["finish"];
}[] = [
	{
		// Visible part on the right of the picture, soft forelock and light brows.
		original: cards[1]!,
		hair: {
			length: "short",
			flow: "side",
			texture: "straight",
			parting: "9:1",
			frontLift: "veryHigh",
			sweep: "veryHigh",
			volume: "normal",
			sides: "normal",
			forehead: "normal",
			colour: "paleBlond",
			grey: "high",
		},
		traits: {
			length: "low",
			jaw: "high",
			chinLength: "low",
			cheek: "high",
			tilt: "normal",
			opening: "low",
			eyeWidth: "low",
			browGap: "low",
			browWeight: "normal",
			browSlope: "normal",
			arch: "normal",
			noseTip: "low",
			noseWidth: "low",
			noseToMouth: "high",
			mouthWidth: "high",
			lowerLip: "high",
			upperLip: "high",
			corners: "low",
		},
		finish: {
			expression: "rest",
			browGrey: "normal",
			lowerLid: "veryHigh",
			squint: "normal",
			pout: "high",
			eyeShadow: "veryHigh",
			lipTone: "veryHigh",
			cheekColour: "high",
		},
	},
	{
		// Short brushed-back hair. Keep the beard close enough to show the jaw.
		original: cards[2]!,
		hair: {
			flow: "back",
			length: "short",
			texture: "straight",
			forehead: "veryHigh",
			sides: "low",
			hairline: "temples",
			volume: "low",
			grey: "veryHigh",
			colour: "silver",
		},
		beard: "trimmed",
		traits: {
			length: "low",
			jaw: "high",
			chinProjection: "high",
			cheek: "high",
			tilt: "normal",
			opening: "low",
			eyeWidth: "high",
			browGap: "low",
			browWeight: "high",
			browSlope: "high",
			arch: "normal",
			noseWidth: "low",
			noseTip: "normal",
			mouthWidth: "high",
			upperLip: "high",
		},
		finish: {
			eyeShadow: "high",
			lowerLid: "high",
			furrow: "high",
			lipTone: "high",
		},
	},
];

if (import.meta.main) {
	const directory = join(
		import.meta.dir,
		"../verification-reports/people-feature-search-2026-12-26/review",
	);
	await mkdir(directory, { recursive: true });
	const find = portraitSearch(model);
	const results = changes.map(({ original, hair, beard, traits, finish }) => {
		const { age, sex } = original;
		const base = find(original).person;
		const combed = find(
			{ age, sex, traits: {}, hair, finish: { beard } },
			base,
		);
		assert.deepEqual(make(base).at, make(combed.person).at);
		const revised = find({ age, sex, traits, finish }, combed.person);
		assert.deepEqual(base.body, revised.person.body);
		assert.deepEqual(combed.person.hair, revised.person.hair);
		const portraits = [base, combed.person, revised.person].map((p) => {
			const saved = short(p);
			assert.deepEqual(
				settled(understood(JSON.parse(JSON.stringify(saved)))),
				p,
			);
			return saved;
		});
		return { portraits, hair: combed.report.hair, face: revised.report.errors };
	});
	await Bun.write(
		join(directory, "results.json"),
		JSON.stringify({ changes, results }, null, 2) + "\n",
	);
	const studio = await openStudio();
	try {
		const people = results.flatMap((row) => row.portraits);
		for (const [name, turn] of [
			["changes", 0],
			["angle", -35],
		] as const)
			await studio.draw(
				{
					people,
					columns: 3,
					turns: [turn],
					view: "face",
					width: 350,
					height: 360,
				},
				join(directory, name + ".webp"),
			);
		const base = settled(people[2]!);
		const variations = ["7:3", "8:2", "9:1", "1:9"] as const;
		const parts = variations.map(
			(parting) =>
				find({ age: base.age, sex: "man", traits: {}, hair: { parting } }, base)
					.person,
		);
		await studio.draw(
			{
				people: parts,
				columns: 4,
				turns: [0],
				view: "face",
				width: 256,
				height: 270,
			},
			join(directory, "parting.webp"),
		);
	} finally {
		await studio.close();
	}
}
