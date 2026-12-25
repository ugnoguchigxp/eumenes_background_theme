/** Those who stand on a stage without being in the play. */
import { c } from "../wear-kind";
import { both, type World } from "./world";

export const stage: World = {
	name: "stage",
	label: "舞台の人",
	roles: [
		{
			name: "shadow",
			label: "影の人",
			ages: [18, 70],
			often: [1, 1],
			...both({
				top: ["shortKimono"],
				bottom: ["momohiki"],
				shoes: ["zori"],
			}),
			hat: [10, ["kerchief"]],
			hatColours: ["#302f34"],
			colours: {
				top: c("black"),
				bottom: c("black"),
				shoes: ["#302f34"],
				trim: c("black"),
			},
			necklace: [0, [], []],
			never: ["glasses", "earrings", "watch", "tights"],
		},
		{
			name: "narrator",
			label: "語り手",
			ages: [25, 85],
			often: [3, 3],
			women: {
				top: ["turtleneck", "eveningDress"],
				over: [6, ["blazer", "longCardigan"]],
				bottom: ["palazzo", "straight"],
				shoes: ["flats"],
			},
			men: {
				top: ["turtleneck", "shirtVest"],
				over: [8, ["blazer"]],
				bottom: ["straight"],
				shoes: ["leather"],
			},
			colours: {
				top: c("charcoal", "black", "wine"),
				over: c("charcoal", "plum", "navy", "brown"),
				bottom: c("charcoal", "black"),
			},
			necklace: [3, ["chain"], []],
		},
	],
};
