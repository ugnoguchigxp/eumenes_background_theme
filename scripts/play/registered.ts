/** All that a script may name. */
import type { Registered } from "../../src/play";
import { riverBank } from "../../src/stages/river-bank/plan";
import { misasked } from "./asked";

export const registered: Registered = {
	stages: { "river-bank": riverBank },
	props: {
		"giant-peach": {
			means: "A peach so large that it takes both arms",
			can: ["pickUp", "putDown", "drift"],
		},
	},
	people: misasked,
};
