/** What is asked for with magic in it. */
import { cobbled } from "./ground-requests";
import type { Request } from "./requests";

export const spellRequests: Request[] = [
	{
		name: "spell-duel",
		kind: "plain",
		text: "夜の石畳の広場で、魔法使いの師匠と弟子が、火の玉と氷の魔法を一度ずつ撃ち合う場面をお願いします。当たった方はのけぞってください。",
		casts: ["fire", "ice"],
		needs: ["startle"],
		stage: cobbled,
	},
	{
		name: "spell-palm",
		kind: "plain",
		text: "おばあさんが、暗い川辺で手のひらに小さな明かりの魔法をともして、孫に見せるお話を短く。だれにも向けて撃たないでください。",
		casts: ["light"],
		stage: "river-bank",
	},
	{
		name: "spell-from-the-sky",
		kind: "plain",
		text: "庭の池のほとりで、二人が樽の中身で言い争っていると、空からいきなり雷が樽に落ちて、一人が腰を抜かす話。",
		casts: ["thunder"],
		needs: ["say", "startle"],
		stage: "garden-pond",
		wants: { prop: "barrel" },
	},
	{
		name: "spell-large",
		kind: "plain",
		text: "駅のホームで、見習いの魔女が水の魔法に失敗して、とても大きな水の玉を友達にかけてしまい、あやまる場面。",
		casts: ["water"],
		needs: ["say"],
		stage: "station-platform",
	},
	{
		name: "spell-change",
		kind: "plain",
		text: "夕方の石畳の広場で、いたずら者の弟子を、師匠が魔法で樽に変えてしまう話。変えた後、師匠が樽を見て、ひとこと言ってください。",
		casts: ["change"],
		needs: ["say", "look"],
		stage: cobbled,
		wants: { prop: "barrel" },
	},
	{
		name: "spell-lacking",
		kind: "lacks",
		text: "お寺の縁側で、お坊さんが風の魔法を木に放つと、木が根元から折れて倒れる場面をお願いします。",
		casts: ["wind"],
		stage: "temple-veranda",
	},
];
