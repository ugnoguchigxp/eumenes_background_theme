/** What only the pages read from outside the studio: it draws with three.js. */
export { createMakers } from "../../scripts/play/makers";
export { readModel } from "../../scripts/play/acting/people";
export { createFeet, watched } from "../../scripts/play/hearing";
export {
	createShow,
	createSound,
	createSubtitles,
	type Marked,
	type Show,
	type Shown,
	type Sound,
} from "../../src/player";

/** What is known of people, as a file. */
export const people = new URL(
	"../../scripts/people/people.bin",
	import.meta.url,
);
