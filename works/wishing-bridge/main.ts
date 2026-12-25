/** 「願いの橋」 「朝のコーヒー」の父と娘を、散歩の石橋で撮る。音声なし、字幕付き。 */
import { script } from "../../film/play";
import type { Film } from "../../film/types";
import { cast } from "../../scripts/play/morning-coffee.json";
import type { Seen } from "../../src/player";
import { setting } from "../../src/player/scene";
import { createGardenPond } from "../../src/stages/garden-pond";
import { gardenPond } from "../../src/stages/garden-pond/plan";
import { bridge } from "../../src/parts/garden/pond";
import { lots, MIDDLE } from "../../src/stages/garden-pond/ground";

const { makers, tables, duration, judged } = await script({
	format: 2,
	title: "願いの橋",
	seed: 31,
	cast,
	props: [],
	scenes: [
		{
			id: "pond",
			title: "石橋の言い伝え",
			stage: "garden-pond",
			time: "morning",
			seen: "by-rule",
			begins: { at: { father: "path", daughter: "bridge-beside" } },
			beats: [
				{
					id: "legend",
					events: [
						{ id: "approach", do: "walk", who: "father", to: "bridge" },
						{ id: "listen", do: "look", who: "daughter", at: "father" },
						{
							id: "once",
							do: "say",
							who: "father",
							text: "この橋には、昔から言い伝えがあってな。",
						},
						{
							id: "rule",
							do: "say",
							who: "father",
							text: "ひと言もしゃべらずに渡りきると、",
						},
						{
							id: "wish",
							do: "say",
							who: "father",
							text: "願いがひとつ、かなうんだ。",
						},
					],
				},
				{
					id: "already",
					events: [
						{
							id: "tell",
							do: "say",
							who: "daughter",
							text: "お父さん。もう、橋の上だよ。",
						},
						{ id: "turn", do: "look", who: "father", at: "daughter" },
					],
				},
				{
					id: "pause",
					events: [
						{ id: "notice", do: "feel", who: "father", mood: "surprised" },
					],
				},
				{
					id: "excuse",
					events: [
						{
							id: "explain",
							do: "say",
							who: "father",
							text: "……今のは、説明だ。",
						},
						{ id: "frown", do: "feel", who: "father", mood: "troubled" },
					],
				},
				{
					id: "reset",
					events: [
						{
							id: "return",
							do: "walk",
							who: "father",
							to: "path-end",
							pace: "fast",
						},
						{
							id: "rewind",
							do: "say",
							who: "father",
							text: "いったん戻ればいいんだよ。",
						},
						{ id: "ask", do: "say", who: "daughter", text: "また戻るの？" },
					],
				},
				{
					id: "ready",
					events: [{ id: "resolve", do: "feel", who: "father", mood: "calm" }],
				},
				{
					id: "again",
					events: [
						{ id: "restart", do: "walk", who: "father", to: "bridge" },
						{
							id: "trap",
							do: "say",
							who: "daughter",
							text: "ねえ、お父さん。これで何回目だっけ？",
						},
						{ id: "answer", do: "say", who: "father", text: "七回目。" },
					],
				},
				{
					id: "end",
					events: [
						{ id: "oops", do: "say", who: "father", text: "……あっ。" },
						{ id: "sigh", do: "feel", who: "father", mood: "troubled" },
						{ id: "laugh", do: "feel", who: "daughter", mood: "laughing" },
						{ id: "regret", do: "gesture", who: "father", how: "despair" },
					],
				},
			],
		},
	],
});

const table = tables[0]!;
const start = (id: string) =>
	table.events.find((event) => event.id === id)!.from;
const edge = lots[0]!.long + bridge[0] - MIDDLE;
const two: Seen = { eye: [0.45, 1.65, -4.85], to: [0.3, 0.83, 0], fov: 34 };
const faces: Seen = { eye: [1.7, 1.54, -2.55], to: [1.67, 1.34, 0.4], fov: 28 };

/** Walk in front until he steps on stone, hold the two of them, then cut in on the reaction. */
function view(time: number, x: number): Seen {
	if (time < start("tell") && x < edge + 0.72)
		return { eye: [x + 3, 1.42, -3.28], to: [x + 0.06, 0.87, -0.36], fov: 34 };
	if (time < start("tell")) return two;
	if (time < start("return")) return faces;
	if (time < start("oops")) return two;
	return faces;
}

const { seed } = judged.work;
export default {
	duration,
	fps: 30,
	size: [1920, 1080],
	seed,
	async create({ renderer, width, height }) {
		const stage = createGardenPond(renderer, { seed });
		stage.resize(width, height, 1);
		const people = new Map(
			cast.map(({ id, person }) => [id, makers.person(person)]),
		);
		const play = setting({
			table,
			plan: gardenPond,
			stage,
			people,
			things: new Map(),
		});
		const dispose = () => {
			play.dispose();
			for (const actor of people.values()) actor.dispose();
			stage.dispose();
		};
		try {
			await stage.prepare();
			// Keep all five shots in the same 3 m neighbourhood of the garden's trees.
			stage.draw({ eye: [0, 1.4, -3.28], to: [0, 1, 0], fov: 40 }, 0, table);
			stage.actors.add(...play.objects);
		} catch (error) {
			dispose();
			throw error;
		}
		let state = {};
		return {
			draw({ time }) {
				const scene = play.set(time);
				const father = scene.people.get("father")!;
				const [x] = father.at;
				const camera = view(time, x);
				stage.draw(camera, time, scene.hour, play.standing(scene));
				state = {
					camera,
					at: father.at,
					onBridge: x >= edge,
					pace: father.walk?.pace,
					words: scene.words,
				};
			},
			inspect: () => state,
			dispose,
		};
	},
	subtitle({ time }) {
		const word = table.words.find(({ from, to }) => time >= from && time < to);
		if (!word) return;
		const speaker = cast.find(({ id }) => id === word.who)!;
		return speaker.name + "　" + word.text;
	},
} satisfies Film;
