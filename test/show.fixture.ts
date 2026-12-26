/** Stages, people and things that only write down what they are told, for whatever is registered. */
import { Group, Matrix4, Object3D, Vector3, type WebGLRenderer } from "three";
import type { Hour, Registered } from "../src/play";
import {
	createShow,
	type Around,
	type Feet,
	type Makers,
	type PersonDrawn,
	type PropDrawn,
	type Seen,
	type StageDrawn,
} from "../src/player";
import { body } from "./play.fixture";

/** One maker for each name. */
const made = <T, M>(
	all: Readonly<Record<string, T>>,
	maker: (name: string, it: T) => M,
): Record<string, M> =>
	Object.fromEntries(
		Object.entries(all).map(([name, it]) => [name, maker(name, it)]),
	);

type Asked = Readonly<Record<string, unknown>>;
export function theatre(
	registered: Registered,
	saying?: (text: string) => number,
	spells?: Makers["spells"],
	/** Where feet come down: then its stages keep the prints as it snows, and write down how many there are. */
	feet?: Feet,
) {
	const drawn: { from: Seen; second: number; hour: Hour }[] = [];
	const stood: {
		who: Asked;
		now: Parameters<PersonDrawn["stand"]>[0];
		second: number;
		around: Around;
	}[] = [];
	const seen: Vector3[] = [];
	const log: string[] = [];
	const prints: { all: readonly unknown[]; landed: number }[] = [];
	const stages: StageDrawn[] = [];
	/** What a stage waits for to be ready, and what a prop has to be fetched by. */
	const wait: { until?: Promise<void>; fetched?: Promise<void> } = {};
	/** What was on a stage each time that it was drawn. */
	const on: Object3D[][] = [];
	const renderer = {
		domElement: document.createElement("canvas"),
	} as unknown as WebGLRenderer;
	const grip = { palm: [0, 0, 0], into: [0, 0, 1] } as const;
	const show = createShow({
		renderer,
		registered,
		...(saying && { saying }),
		...(feet && { feet: () => feet }),
		lost: () => log.push("lost"),
		makers: {
			stages: made(registered.stages, () => (_, { seed }) => {
				log.push(`stage ${seed}`);
				const actors = new Group();
				const stage: StageDrawn = {
					actors,
					air: new Group(),
					groundAt: (x, z) => x / 10 + z,
					waterAt: () => 2,
					async prepare(_, hours = []) {
						const besides = hours
							.map(({ weather }) => weather)
							.filter((weather) => weather !== "clear");
						log.push(["prepare", actors.children.length, ...besides].join(" "));
						await wait.until;
					},
					resize: (...size) => void log.push(`size ${size.join()}`),
					draw(from, second, hour) {
						drawn.push({ from, second, hour });
						on.push([...actors.children]);
					},
					...(feet && {
						treads: {
							keeps: ({ weather }) => weather === "snow",
							set: (all, landed) => void prints.push({ all, landed }),
						},
					}),
					dispose: () => void log.push(`stage ${seed} goes`),
				};
				stages.push(stage);
				return stage;
			}),
			props: made(registered.props, (name, { can }) => (asked): PropDrawn => {
				const called = name.split("-").at(-1)!;
				log.push(asked ? `${called} ${JSON.stringify(asked)}` : called);
				const object = new Object3D();
				object.name = called;
				object.matrixAutoUpdate = false;
				const grips = { left: grip, right: grip };
				return {
					object,
					...(wait.fetched && { ready: wait.fetched }),
					grips,
					lies: 0.2,
					floats: 0.1,
					bulks: () => [],
					...(can.includes("open") && {
						opens: {
							set: (much) => (object.userData.open = much),
							grips: () => grips,
							inside: [0, 0.05, 0],
						},
					}),
					dispose: () => void log.push(`${called} goes`),
				};
			}),
			...(spells && { spells }),
			body: () => body,
			person(who): PersonDrawn {
				const { age = "somebody" } = who;
				log.push(`person ${String(age)}`);
				const hands = new Matrix4();
				const object = new Object3D();
				object.name = String(age);
				return {
					object,
					body,
					eyes: 1.4,
					stand(now, second, around) {
						stood.push({ who, now, second, around });
						if (now.looks) seen.push(around.seen(now.looks.at));
						hands.makeTranslation(now.at[0], 1, now.at[1]);
					},
					hands: (into) => into.copy(hands),
					bulks: () => [],
					head: () => ({ at: [0, 1.5, 0], round: 0.1, skin: 0.8 }),
					dispose: () => void log.push(`person ${String(age)} goes`),
				};
			},
		},
	});
	return { show, drawn, stood, seen, log, prints, stages, on, renderer, wait };
}
