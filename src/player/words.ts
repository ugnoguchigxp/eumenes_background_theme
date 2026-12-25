/** What is said, to be read over the picture. How it looks is for the page to say. */
import type { Scene } from "../play";

export type Words = NonNullable<Scene["words"]>;
export type Subtitles = {
	/** To be laid over the picture. Two spans, of the classes `who` and `text`; hidden while nobody says anything. */
	element: HTMLElement;
	show(words: Words | undefined): void;
};

/** `nameOf`: what the page calls somebody of the cast. */
export function createSubtitles(
	nameOf: (who: string) => string = (who) => who,
): Subtitles {
	const element = document.createElement("p");
	const [who, text] = ["who", "text"].map((name) => {
		const span = document.createElement("span");
		span.className = name;
		element.append(span);
		return span;
	});
	element.hidden = true;
	let shown: string | undefined;
	return {
		element,
		show(words) {
			// The page is touched only when the words change, not with every picture.
			const now = words && JSON.stringify([words.who, words.text]);
			if (now === shown) return;
			shown = now;
			element.hidden = !words;
			who!.textContent = words?.who === undefined ? "" : nameOf(words.who);
			who!.hidden = words?.who === undefined;
			text!.textContent = words?.text ?? "";
		},
	};
}
