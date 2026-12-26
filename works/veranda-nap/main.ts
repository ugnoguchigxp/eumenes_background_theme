/**
 * 「縁側の日だまり」 — 14 s 3D short film episode featuring a Shiba Inu and a Cat
 * on the sunlit temple veranda stage (`createTempleVeranda`).
 */
import { createFilmAnimal, loadAnimalBank } from "../../film/animals";
import type { Film } from "../../film/types";
import {
	buildLieMotion,
	buildMotion,
	buildStretchMotion,
} from "../../scripts/animals/motion";
import type { Hour } from "../../src/play";
import { createTempleVeranda } from "../../src/stages/temple-veranda";
import {
	buildClipSet,
	EPISODE_DURATION,
	evaluateEpisode,
} from "./choreography";

const MORNING: Hour = { time: "morning", weather: "clear" };

export default {
	duration: EPISODE_DURATION,
	fps: 30,
	size: [1920, 1080],
	seed: 42,
	async create({ renderer, width, height, seed }) {
		const stage = createTempleVeranda(renderer, { seed });
		stage.resize(width, height, 1);
		const bank = await loadAnimalBank();

		const shibaActor = createFilmAnimal(bank, {
			species: "shiba",
			seed: 12,
			sex: 0.6,
			coat: { baseColour: "#b88a59", subColour: "#dfd7ca" },
		});
		const catActor = createFilmAnimal(bank, {
			species: "cat",
			seed: 27,
			sex: -0.5,
			coat: {
				pattern: "tabby",
				baseColour: "#93887a",
				subColour: "#d7d1c5",
				accentColour: "#5e564d",
			},
		});

		const shibaClips = buildClipSet(
			buildMotion(
				"idle",
				shibaActor.animal.rest,
				"carnivore",
				shibaActor.animal.shoulderHeight,
			),
			buildMotion(
				"walk",
				shibaActor.animal.rest,
				"carnivore",
				shibaActor.animal.shoulderHeight,
			),
			buildMotion(
				"sit",
				shibaActor.animal.rest,
				"carnivore",
				shibaActor.animal.shoulderHeight,
			),
			buildLieMotion(
				shibaActor.animal.rest,
				"carnivore",
				shibaActor.animal.shoulderHeight,
			),
			buildStretchMotion(
				shibaActor.animal.rest,
				"carnivore",
				shibaActor.animal.shoulderHeight,
			),
			shibaActor.animal.rest,
		);
		const catClips = buildClipSet(
			buildMotion(
				"idle",
				catActor.animal.rest,
				"carnivore",
				catActor.animal.shoulderHeight,
			),
			buildMotion(
				"walk",
				catActor.animal.rest,
				"carnivore",
				catActor.animal.shoulderHeight,
			),
			buildMotion(
				"sit",
				catActor.animal.rest,
				"carnivore",
				catActor.animal.shoulderHeight,
			),
			buildLieMotion(
				catActor.animal.rest,
				"carnivore",
				catActor.animal.shoulderHeight,
			),
			buildStretchMotion(
				catActor.animal.rest,
				"carnivore",
				catActor.animal.shoulderHeight,
			),
			catActor.animal.rest,
		);

		const dispose = () => {
			shibaActor.dispose();
			catActor.dispose();
			stage.dispose();
		};

		try {
			await stage.prepare(undefined, [MORNING]);
			stage.draw(
				{ eye: [0, 0.9, 3.2], to: [0, 0.3, 0.35], fov: 32 },
				0,
				MORNING,
			);
			stage.actors.add(shibaActor.object, catActor.object);
		} catch (err) {
			dispose();
			throw err;
		}

		let state: Record<string, unknown> = {};
		return {
			draw({ time }) {
				const ep = evaluateEpisode(time, shibaClips, catClips);
				const shibaHead = shibaActor.poseAt(
					ep.shiba.frame,
					ep.shiba.pos,
					ep.shiba.yaw,
					0,
					ep.shiba.blink,
				);
				const catHead = catActor.poseAt(
					ep.cat.frame,
					ep.cat.pos,
					ep.cat.yaw,
					0,
					ep.cat.blink,
				);
				stage.draw(ep.camera, time, MORNING, [
					shibaActor.standing(),
					catActor.standing(),
				]);
				state = {
					cut: ep.cut,
					time: Number(time.toFixed(3)),
					shiba: {
						label: ep.shiba.label,
						pos: ep.shiba.pos.map((v) => Number(v.toFixed(3))),
						head: shibaHead.map((v) => Number(v.toFixed(3))),
					},
					cat: {
						label: ep.cat.label,
						pos: ep.cat.pos.map((v) => Number(v.toFixed(3))),
						head: catHead.map((v) => Number(v.toFixed(3))),
					},
					camera: ep.camera,
				};
			},
			inspect: () => state,
			dispose,
		};
	},
} satisfies Film;
