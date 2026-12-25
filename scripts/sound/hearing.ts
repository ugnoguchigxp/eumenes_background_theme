/** What is said against what is written, for whoever cannot listen: LARM tells what it hears (./larm.ts). */

/** What is left of a text without its signs, which nobody hears. */
export const spoken = (text: string) => text.replace(/[\p{P}\p{Z}\p{S}]/gu, "");
/** What was heard, if that is not what is written. (A name is often heard as a word like it: people judge that.) */
export const differs = (text: string, told: string) =>
	spoken(told) === spoken(text) ? undefined : told;
