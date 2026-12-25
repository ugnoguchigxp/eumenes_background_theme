/** What only the pages read from outside the studio: it draws with three.js. */
export { createMakers } from "../../scripts/play/makers";
export { readModel } from "../../scripts/play/acting/people";
export {
	createShow,
	createSubtitles,
	type Marked,
	type Show,
	type Shown,
} from "../../src/player";

/** What is known of people, as a file. */
export const people = new URL(
	"../../scripts/people/people.bin",
	import.meta.url,
);
