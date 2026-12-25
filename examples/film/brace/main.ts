/** 地震で揺れるカメラの前で、ぐらつく人、2歩よろけて踏ん張る人、尻もちをつく人を一緒に撮る。 */
import { script } from "../../../film/play";
import { quake } from "../../../film/quake";
import type { Film } from "../../../film/types";
import type { Seen } from "../../../src/player";
import { setting } from "../../../src/player/scene";
import { createRoom } from "../../../src/stages/rooms";
import { roomFor } from "../../../src/stages/rooms/plan";

const seed = 12;
const values = { style: "western" };
const { makers, tables, duration, judged } = await script({
	format: 2,
	title: "揺れをこらえる",
	seed,
	cast: [
		{
			id: "totters",
			name: "ぐらつく人",
			person: { seed: 6, body: { height: -1.6 } },
		},
		{ id: "staggers", name: "踏ん張る人", person: { seed: 9 } },
		{ id: "slips", name: "尻もちをつく人", person: { seed: 7, sex: 1 } },
	],
	props: [],
	stages: { parlour: { like: "room", values } },
	scenes: [
		{
			id: "shakes",
			title: "地震",
			stage: "parlour",
			time: "day",
			begins: {
				at: {
					totters: "floor-middle",
					staggers: "floor-middle-beside",
					slips: "by-the-window",
				},
			},
			beats: [
				{ id: "still", events: [{ id: "calm", do: "wait", long: "short" }] },
				{
					id: "quake",
					events: [
						{ id: "totter", do: "startle", who: "totters", how: "totter" },
						{ id: "stagger", do: "startle", who: "staggers", how: "stagger" },
						{ id: "slip", do: "startle", who: "slips", how: "slip" },
						{ id: "scared", do: "feel", who: "totters", mood: "troubled" },
						{ id: "tense", do: "feel", who: "staggers", mood: "troubled" },
						{
							// (They keep on for as long as this is heard.)
							id: "cry",
							do: "say",
							who: "staggers",
							text: "わっ、揺れてる、揺れてる！　つかまって！",
						},
					],
				},
				{
					id: "over",
					events: [
						{ id: "relieved", do: "feel", who: "totters", mood: "calm" },
						{ id: "eased", do: "feel", who: "staggers", mood: "calm" },
					],
				},
			],
		},
	],
});
const table = tables[0]!;
const spanOf = (id: string) => table.events.find((it) => it.id === id)!;
const { from } = spanOf("totter");
const lasts = spanOf("cry").to - from + 1;
const view: Seen = { eye: [1.05, 1.35, 4.9], to: [1.05, 0.86, 0], fov: 32 };

export default {
	duration,
	fps: 30,
	size: [1920, 1080],
	seed,
	async create({ renderer, width, height }) {
		const stage = createRoom(renderer, { seed, values });
		stage.resize(width, height, 1);
		const people = new Map(
			judged.work.cast.map(({ id, person }) => [id, makers.person(person)]),
		);
		const plan = roomFor(values).stage;
		/** What is built into the room: the light's switch, and the seats behind the table. */
		const things = new Map(
			Object.entries(plan.fixtures ?? {}).map(([id, { prop, values }]) => [
				id,
				makers.props[prop]!(values),
			]),
		);
		const play = setting({
			table,
			plan,
			stage,
			people,
			things,
		});
		const dispose = () => {
			play.dispose();
			for (const it of [...people.values(), ...things.values()]) it.dispose();
			stage.dispose();
		};
		try {
			await stage.prepare();
			stage.actors.add(...play.objects);
		} catch (error) {
			dispose();
			throw error;
		}
		// (It begins a moment before they lose their balance by it.)
		const shake = quake({ seed, from: from - 0.35, lasts, rattles: 0.3 });
		let state = {};
		return {
			draw({ time }) {
				const scene = play.set(time);
				const camera = shake.seen(view, time);
				stage.draw(camera, time, scene.hour, play.standing(scene));
				state = {
					camera,
					startled: Object.fromEntries(
						[...scene.people].map(([id, { startle }]) => [id, startle?.how]),
					),
				};
			},
			inspect: () => state,
			dispose,
		};
	},
} satisfies Film;
