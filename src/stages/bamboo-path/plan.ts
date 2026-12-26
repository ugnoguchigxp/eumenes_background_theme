/** The way through a grove of bamboo in a temple's garden, straight on between two low fences. */
import { longWay } from "../long-way";

export const bambooPath = longWay({
	version: 1,
	means:
		"A path of trodden earth through a grove of high bamboo in a temple's garden, with a low fence on either side: twenty-four metres to walk",
	called: "grove",
	way: "the path through the bamboo",
	side: -1,
	row: 0.55,
	lane: -0.35,
	out: 2.1,
	over: 6,
});
