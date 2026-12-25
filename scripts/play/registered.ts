/** All that a script may name. When one of the versions has to go up is said in docs/play.md; test/versions.test.ts looks. */
import type { Registered } from "../../src/play";
import { riverBank } from "../../src/stages/river-bank/plan";
import { misasked } from "./asked";

export const registered: Registered = {
	stages: { "river-bank": riverBank },
	props: {
		"giant-peach": {
			version: 1,
			means: "A peach so large that it takes both arms",
			can: ["pickUp", "putDown", "drift"],
		},
	},
	/** Who somebody is that is asked for, how they look, and how they move (./acting). */
	people: { version: 1, misasked },
};
