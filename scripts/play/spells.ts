/** Spells that a function draws (../../src/spells): one entry is one spell that somebody in a work can cast. */
import type { Casting } from "../../src/spells/kit/spell";
import type { SpellName } from "../../src/spells/plans";
import { change } from "../../src/spells/change";
import { dark } from "../../src/spells/dark";
import { earth } from "../../src/spells/earth";
import { fire } from "../../src/spells/fire";
import { ice } from "../../src/spells/ice";
import { light } from "../../src/spells/light";
import { thunder } from "../../src/spells/thunder";
import { water } from "../../src/spells/water";
import { wind } from "../../src/spells/wind";

type Known = {
	/** One more each time that works which have it cast would look otherwise than they did. */
	version: number;
	/** What people read. */
	label: string;
	make: Casting;
};
/** (Which spell it is, whoever casts it by its name does not know: what is asked of it is looked at then.) */
const known = (label: string, make: unknown): Known => ({
	version: 1,
	label,
	make: make as Casting,
});
export const spells: Readonly<Record<SpellName, Known>> = {
	fire: known("火の玉", fire),
	thunder: known("雷", thunder),
	earth: known("土", earth),
	wind: known("風", wind),
	water: known("水", water),
	ice: known("氷", ice),
	change: known("変身", change),
	dark: known("闇", dark),
	light: known("光", light),
};
/** What may be asked of them, and the words to choose from, as people read them. */
export const spellWords: Readonly<Record<string, string>> = {
	size: "大きさ",
	smoke: "煙",
	forks: "枝分かれ",
	stone: "石",
	leaves: "木の葉",
	splash: "しぶき",
	spikes: "結晶の数",
	bands: "影の帯",
	tone: "色合い",
	basalt: "玄武岩",
	granite: "花崗岩",
	sandstone: "砂岩",
	rose: "桃色",
	gold: "金色",
	warm: "暖かい",
	cool: "冷たい",
};
