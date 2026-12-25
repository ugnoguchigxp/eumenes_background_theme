/** How often the model and the people say the same of a work: good or not. */
import { asked, type Answers } from "./ask";
import type { Rating } from "./sheet";

/** Good: three or more of five from people, and from the model yes to all that it is asked: it says yes too readily for less. */
const GOOD = { score: 3, yes: asked };
/** Of twenty, so many have to agree before what the model says counts. */
const ENOUGH = 16;

export function agreement(
	ratings: readonly Rating[],
	answers: ReadonlyMap<string, Answers>,
) {
	const compared = ratings.flatMap(({ key, name, score, note }) => {
		const own = answers.get(key);
		if (score === null || !own) return [];
		const yes = Object.values(own).filter((it) => it.yes).length;
		const same = score >= GOOD.score === yes >= GOOD.yes;
		return [{ name, score, note, yes, same }];
	});
	return {
		compared: compared.length,
		same: compared.filter((it) => it.same).length,
		/** Rated works of which there is no comparing: no score, or no answer of the model. */
		left: ratings.length - compared.length,
		differ: compared.filter((it) => !it.same),
	};
}

export function told({
	compared,
	same,
	left,
	differ,
}: ReturnType<typeof agreement>): string {
	return `${[
		`${compared}本のうち${same}本で合う（目安は20本のうち${ENOUGH}本以上）`,
		...(left ? [`比べていない作品 ${left}本（点かモデルの答えが無い）`] : []),
		...differ.map(
			({ name, score, note, yes }) =>
				`- ${name}：人 ${score}、モデルのはい ${yes}/${asked}${note && `（${note}）`}`,
		),
	].join("\n")}\n`;
}
