/** What the values of a cockpit (../../src/rooms/cockpit/values.ts), and all that they may be, are called in Japanese. */
import type { cockpitValues } from "../../src/rooms/cockpit";

type Values = typeof cockpitValues;
type Word = {
	[Name in keyof Values]: Values[Name] extends {
		of: readonly (infer One extends string)[];
	}
		? One
		: never;
}[keyof Values];

export const cockpitWords: Readonly<Record<keyof Values, string>> = {
	style: "様式",
	wide: "幅",
	sideWindows: "横の窓",
	panel: "計器盤",
	lining: "壁",
	trim: "計器盤と台の材料",
	floor: "床",
	cover: "席の張り地",
	light: "灯りの色",
	doorOpen: "扉の開き",
};
export const words: Readonly<Record<Word, string>> = {
	jet: "いまのジェット機",
	classic: "昔の飛行機",
	yes: "有り",
	no: "無し",
	screens: "画面",
	dials: "丸い文字盤",
	"grey-body": "灰色の塗装",
	"white-body": "白い塗装",
	"beige-plastic": "ベージュの樹脂",
	"slate-wall": "灰色の塗り",
	"sage-wall": "灰緑の塗り",
	"paint-green": "緑の塗装",
	"dark-plastic": "黒い樹脂",
	"black-steel": "黒い鋼",
	"beige-deep": "濃いベージュ",
	"slate-green": "暗い緑",
	"carpet-floor": "絨毯",
	"painted-floor": "塗り床",
	"slab-floor": "土間",
	upholstery: "張り布",
	felt: "フェルト",
	"nap-blue": "青い起毛布",
	"cushion-red": "赤い張り布",
	"brown-leather": "茶色の革",
	white: "白",
	warm: "電球の色",
	blue: "青",
	red: "赤",
};
