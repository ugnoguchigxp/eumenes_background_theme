/** The peach's play, which says itself how it is heard (../play/momotaro.json, "sound", "sounds" and "voice"). */
import tale from "../play/momotaro.json" with { type: "json" };
import { form } from "../../src/play";
import type { Score } from "./score";
import { sounds } from "./wanted";
import { writtenIn } from "./written";

const steps = (on: string) => [1, 2, 3].map((take) => `step-${on}-${take}`);
export const heard = writtenIn(form.parse(tale), {
	steps: { "river-bank": steps("stones"), "old-house": steps("earth") },
	wet: steps("water"),
});

export const momotaro: Score = {
	title: "桃太郎",
	work: "scripts/play/momotaro.json",
	out: "verification-reports/sound",
	sounds,
	heard,
};
