import type { Prompt } from "../scripts/write/round";

/** A writer who has all its answers ready, and keeps what it was asked. */
export function canned(...answers: unknown[]) {
	const prompts: Prompt[] = [];
	const ask = async (prompt: Prompt) => {
		prompts.push(prompt);
		const answer = answers[prompts.length - 1];
		if (answer === undefined) throw new Error("asked once too often");
		return {
			text: typeof answer === "string" ? answer : JSON.stringify(answer),
		};
	};
	return { ask, prompts };
}
