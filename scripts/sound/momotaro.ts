/** How the peach's play (../play/momotaro.json) is heard: who speaks with which voice, and what is heard where. */
import type { Heard, Score } from "./score";
import { sounds } from "./wanted";

const steps = (on: string) => [1, 2, 3].map((take) => `step-${on}-${take}`);
const outside = {
	around: ["river-1", "birds-1"],
	music: ["music-river-1"],
};
export const heard: Heard = {
	voices: {
		"": { voice: "maid", pace: 0.9 },
		grandmother: { voice: "lady", pace: 0.84 },
		grandfather: { voice: "dandy", pace: 0.88 },
	},
	readings: {
		"これは重そうだ。わしが持とう。": "これは重そうだ。わしがもとう。",
	},
	scenes: {
		river: outside,
		bank: outside,
		house: {
			around: ["hearth-1"],
			music: ["music-house-1"],
		},
	},
	deeds: [
		{ event: "e6", clip: "splash-1" },
		{ event: "e20", clip: "puts-1" },
		{ event: "e24", clip: "opens-1" },
		{ event: "e24", clip: "baby-1", after: 1.5 },
	],
	steps: { "river-bank": steps("stones"), "old-house": steps("earth") },
	wet: steps("water"),
};

export const momotaro: Score = {
	title: "桃太郎",
	work: "scripts/play/momotaro.json",
	out: "verification-reports/sound",
	sounds,
	heard,
};
