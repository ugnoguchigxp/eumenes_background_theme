/** What a voice is given to read out, which is not always what is written on the screen. */

const DIGITS = "〇一二三四五六七八九";
/** A number written sign by sign, as 一八八二 or 三〇. (Of 二三人 and 一、二 nobody can tell, and 〇〇 is no number.) */
const signs = new RegExp(
	`(?<![${DIGITS}])[${DIGITS.slice(1)}](?:[${DIGITS}]{2,}|〇)`,
	"g",
);

/** A voice reads 一八八二年 sign by sign, and 1882年 as a year. */
export const readOut = (text: string) =>
	text.replace(signs, (number) =>
		Array.from(number, (sign) => DIGITS.indexOf(sign)).join(""),
	);
