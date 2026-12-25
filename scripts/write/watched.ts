/** What a program that writes is told of a work that is being played while it is written on. */
import {
	check,
	insideOf,
	type Judgement,
	type Played,
	type Registered,
	type Work,
} from "../../src/play";

/** How far a work has been played, and the shot in which it is seen, if that is known. */
export type Watched = {
	played?: Played | undefined;
	shot?: string | undefined;
};

/** All that may be told of it in a few sentences. */
export function watching(
	work: Work,
	{ played, shot }: Watched,
	registered: Registered,
): string {
	const seen = shot === undefined ? "" : ` It is seen in the shot ${shot}.`;
	if (!played)
		return `The work is open to be watched, and nothing of it has been played yet.${seen}`;
	const { scene, beat } = played;
	return [
		`The work is being played. ${beat === undefined ? `Of the scene ${scene} only its beginning has been seen` : `It is at the beat ${beat} of the scene ${scene}`}.${seen} All up to there has been seen and stays as it is; what comes after it is still open.`,
		...(beat === undefined
			? []
			: [
					`When ${beat} is over, and before what comes after it:`,
					...standing(work, scene, beat, registered),
				]),
	].join("\n");
}

/** Who and what is where once a beat is over. */
function standing(
	work: Work,
	id: string,
	beat: string,
	registered: Registered,
): string[] {
	const last = work.scenes.findIndex((scene) => scene.id === id);
	const scene = work.scenes[last];
	const count = scene?.beats.findIndex((one) => one.id === beat) ?? -1;
	if (!scene || count < 0) return ["- nobody knows"];
	const past = {
		...work,
		scenes: [
			...work.scenes.slice(0, last),
			{ ...scene, beats: scene.beats.slice(0, count + 1) },
		],
	};
	const { scenes = [] } = check(past, registered) as Judgement;
	const now = scenes.at(-1)?.end;
	if (!now) return ["- it cannot be played so far"];
	const by = new Map([...now.holds].map(([who, what]) => [what, who]));
	const kinds = new Map(work.props.map(({ id, prop }) => [id, prop]));
	return [...now.at].map(([one, mark]) => {
		const holds = now.holds.get(one);
		const mood = now.moods.get(one);
		const box = insideOf(one, now);
		const holder = by.get(one);
		const wearer = now.wears.get(one);
		const keeper = now.keeps.get(one);
		const { states } = registered.props[kinds.get(one) ?? ""] ?? {};
		return [
			holder
				? `- ${one}: in the arms of ${holder}`
				: wearer !== undefined
					? `- ${one}: worn by ${wearer}`
					: keeper !== undefined
						? `- ${one}: in a pocket of ${keeper}`
						: box !== undefined
							? `- ${one}: in ${box}${now.opened.has(box) ? "" : ", which is shut"}`
							: `- ${one}: at ${mark}`,
			...(holds ? [`holds ${holds}`] : []),
			...(now.sits.has(one) ? [`sits on ${now.sits.get(one)}`] : []),
			...(mood ? [`looks ${mood}`] : []),
			...(now.opened.has(one) ? ["is open"] : []),
			...(now.down.has(one) ? ["lies flat on the ground"] : []),
			...(states && now.much.get(one) ? [`is ${states[1]}`] : []),
		].join(", ");
	});
}
