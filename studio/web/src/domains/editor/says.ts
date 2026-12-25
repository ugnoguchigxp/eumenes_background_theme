import { deeds, partsOf, type Edit, type Work } from "@shared/play";

/** Of what is changed, that it is only how it is heard. */
function heardIn(set: Readonly<Record<string, unknown>>) {
	const [key, ...others] = Object.keys(set);
	const heard = { voice: "の声", sounds: "の効果音", sound: "の音" };
	return !others.length && key !== undefined && Object.hasOwn(heard, key)
		? heard[key as keyof typeof heard]
		: "";
}

/** What was done to `work`, in a few words for the list of its versions. */
export function saysOf([one]: readonly Edit[], work: Work): string {
	const partOf = (id: string) =>
		[...partsOf(work)].find(({ it }) => it.id === id);
	const nameOf = (id: string) => {
		const part = partOf(id);
		if (!part) return "カード";
		if (part.kind === "event") return deeds[part.it.do];
		if (part.kind === "beat")
			return part.it.events.map((event) => deeds[event.do]).join("と");
		if (part.kind === "scene") return `場面「${part.it.title}」`;
		return `「${part.it.name}」`;
	};
	switch (one!.op) {
		case "addCast":
			return "人を足した";
		case "addProp":
			return "小道具を足した";
		case "addScene":
			return "場面を足した";
		case "addBeat":
			return `${one!.beat.events.map((event) => deeds[event.do]).join("と")}を足した`;
		case "addEvent":
			return `${deeds[one!.event.do]}を足した`;
		case "change":
			if (one!.id !== undefined)
				return `${nameOf(one!.id)}${heardIn(one!.set)}を直した`;
			if ("sound" in one!.set) return "作品の音を直した";
			return "madeWith" in one!.set ? "今の版の部品に替えた" : "題を直した";
		case "move":
			return `${nameOf(one!.id)}を並べ替えた`;
		case "remove":
			return `${nameOf(one!.id)}を消した`;
	}
}
