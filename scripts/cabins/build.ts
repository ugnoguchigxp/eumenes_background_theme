/** The page on which the insides of vehicles are tried out, in one file that opens without a server: that of rooms (../rooms/page.html) with other words and buttons. */
import { join } from "node:path";
import type { Hour } from "../../src/play";
import type { Vehicle } from "../../src/rooms/cabins";
import type { Asked } from "../rooms/bench";
import { pageOf } from "../rooms/build";

export type CabinPreview = {
	vehicle?: Vehicle;
	values?: Asked;
	outside?: Asked;
	seed?: number;
	hour?: Hour;
};
const changed: readonly (readonly [string, string])[] = [
	["<title>部屋の見本</title>", "<title>乗り物の室内の見本</title>"],
	["<h1>部屋の見本</h1>", "<h1>乗り物の室内の見本</h1>"],
	[
		'<div id="styles"',
		'<div id="vehicles" class="row" role="group" aria-label="乗り物"></div>\n\t\t\t\t<div id="styles"',
	],
	['<button id="motion" type="button">動かす</button>', ""],
	['<button id="closer" type="button">窓に寄る</button>', ""],
	[
		'<button id="front" type="button">正面に戻す</button>',
		'<span id="views" class="row" role="group" aria-label="見る場所"></span>',
	],
	["部屋のつくり", "室内のつくり"],
	["部屋の計画を JSON で保存", "計画を JSON で保存"],
	["絵はドラッグで回り", "絵はドラッグで向きが変わり"],
];
export const cabinPage = (first: CabinPreview = {}) =>
	pageOf(join(import.meta.dir, "page.ts"), { CABIN_PREVIEW: first }, (page) =>
		changed.reduce((text, [from, to]) => {
			if (!text.includes(from)) throw new Error(`the page has no ${from}`);
			return text.replace(from, to);
		}, page),
	);
