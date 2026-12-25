import { expect, it } from "bun:test";
import { sample } from "../shared/play";
import { thumbnailMoment } from "./thumbnail-moment";

const lead = sample.cast[0]!;
const cast = [{ ...lead, id: "guest", name: "客" }, lead];

it("prefers a close shot of the named lead during their line", () => {
	const heads = (who: string) => [{ who, at: [0, 0] as const }];
	const chosen = thumbnailMoment({ title: `${lead.name}の話`, cast }, [
		{
			to: 20,
			shots: [
				{ from: 0, shot: "wide" },
				{ from: 4, shot: "medium", of: { heads: heads("guest"), low: [] } },
				{ from: 11, shot: "medium", of: { heads: heads(lead.id), low: [] } },
				{ from: 16, shot: "wide" },
			],
			words: [
				{ from: 12, to: 14, who: lead.id, event: "said", text: "こんにちは" },
			],
		},
	]);
	expect(chosen).toMatchObject({ focused: true, second: 13 });
});

it("uses the opening cast and a speaking moment when there is no close shot", () => {
	const chosen = thumbnailMoment({ title: "訪問", cast }, [
		{
			to: 20,
			shots: [{ from: 0, shot: "wide" }],
			words: [
				{ from: 8, to: 10, who: "guest", event: "said", text: "こんにちは" },
			],
		},
	]);
	expect(chosen).toMatchObject({ focused: false, second: 9 });
});
