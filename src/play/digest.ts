/**
 * All that a script may name, told in words to a program that writes scripts: names, what they mean and what goes
 * with what. No numbers: whoever writes has no use for them, and might put them into a script.
 */
import { unreached, type Registered, type StagePlan } from "./registered";
import { routeOf } from "./ways";

export const digest = ({ stages, props }: Registered): string =>
	[
		...Object.entries(stages).flatMap(([name, stage]) => staged(name, stage)),
		"Props, with what may be done to them:",
		...Object.entries(props).map(
			([name, { means, can }]) =>
				`- ${name} (${can.join(", ") || "nothing"}): ${means}`,
		),
	].join("\n");

/** Whether one gets from every mark where one can be to every other, without passing a third. */
function anywhere(stage: StagePlan): boolean {
	const alone = unreached(stage);
	const marks = Object.keys(stage.marks).filter((it) => !alone.includes(it));
	return marks.every((from, i) =>
		marks
			.slice(i + 1)
			.every((to) => routeOf(stage, from, to)?.marks.length === 2),
	);
}

function staged(name: string, stage: StagePlan): string[] {
	const { means, marks, ways, reach = [], streams, shots, opening } = stage;
	const alone = unreached(stage);
	return [
		`Stage ${name}: ${means}`,
		"Marks:",
		...Object.entries(marks).map(([mark, { means }]) => `- ${mark}: ${means}`),
		...(anywhere(stage)
			? ["One can walk from every mark to every other, past nobody."]
			: [
					"One can walk, either way, between:",
					...ways.map(({ between }) => `- ${between.join(" and ")}`),
				]),
		"One can hand a thing over, either way, between:",
		...reach.map((pair) => `- ${pair.join(" and ")}`),
		...(alone.length ? [`Nobody can be at: ${alone.join(", ")}`] : []),
		...(Object.keys(streams).length
			? ["Streams, which carry a thing from one mark to another:"]
			: ["There is no stream: nothing drifts."]),
		...Object.entries(streams).map(
			([stream, { means, from, to }]) =>
				`- ${stream}, from ${from} to ${to}: ${means}`,
		),
		`Shots; a scene opens with ${opening}:`,
		...Object.entries(shots).map(([shot, { means }]) => `- ${shot}: ${means}`),
		"",
	];
}
