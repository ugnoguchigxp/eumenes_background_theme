/**
 * What each town is drawn with (./scene.ts), loaded once it is asked for: a page takes in no more of them than it
 * shows.
 */
import type { District as CityDistrict } from "../../parts/megacity/kinds";
import type { District as TownDistrict } from "../../parts/steamtown/kinds";
import type { District as RingDistrict } from "../../parts/ringtown/kinds";
import type { District as HangarDistrict } from "../../parts/hangar/kinds";
import type { District as GardenDistrict } from "../../parts/garden/tour";
import { cityFov, type TownView } from "./scene";

/** Of a city of towers, by whose foot neon burns. */
export async function megacity(): Promise<TownView<CityDistrict>> {
	const [{ loadProps }, { cityFinish, createSceneMegacity }] =
		await Promise.all([
			import("../../parts/town/load"),
			import("../../parts/megacity/three"),
		]);
	const shapes = await loadProps();
	return {
		create: (renderer, heaven, road) =>
			createSceneMegacity(renderer, heaven, shapes, road),
		finish: cityFinish,
		fov: cityFov,
	};
}

/** Of an old town of stone, with steam and gas lamps. */
export async function steamtown(): Promise<TownView<TownDistrict>> {
	const [{ loadTownProps }, { createSceneSteamtown, townFinish }] =
		await Promise.all([
			import("../../parts/steamtown/load"),
			import("../../parts/steamtown/three"),
		]);
	const shapes = await loadTownProps();
	return {
		create: (renderer, heaven, road) =>
			createSceneSteamtown(renderer, heaven, shapes, road),
		finish: townFinish,
		// As much as in nature: the houses are low, and their roofs are to be seen.
		fov: () => 55,
	};
}

/** Of a ring in space that people live in. */
export async function ringtown(): Promise<TownView<RingDistrict>> {
	// (They take the longest, and are not waited for: the rest of the ring is made ready meanwhile.)
	const trees = import("../../parts/trees/stock").then(({ closeTreeStock }) =>
		closeTreeStock(),
	);
	// (The ring hears of a failure by itself, and says it.)
	trees.catch(() => {});
	const [
		{ loadRingProps },
		{ createSceneRingtown, ringFinish },
		{ indoors: enclosed },
	] = await Promise.all([
		import("../../parts/ringtown/load"),
		import("../../parts/ringtown/three"),
		import("../../parts/ringtown/hours"),
	]);
	const shapes = await loadRingProps();
	return {
		create: (renderer, heaven, road) =>
			createSceneRingtown(renderer, heaven, shapes, trees, road),
		finish: ringFinish,
		// As much as shows both the floor ahead and what is overhead.
		fov: () => 54,
		enclosed,
	};
}

/** Of a hangar where giants of steel are built. */
export async function hangar(): Promise<TownView<HangarDistrict>> {
	const [
		{ loadHangar },
		{ createSceneHangar, hangarFinish },
		{ indoors: enclosed },
	] = await Promise.all([
		import("../../parts/hangar/load"),
		import("../../parts/hangar/three"),
		import("../../parts/hangar/hours"),
	]);
	const shapes = await loadHangar();
	return {
		create: (renderer, heaven, road) =>
			createSceneHangar(renderer, heaven, shapes, road),
		finish: hangarFinish,
		// As much as shows a machine from its chest to its head, and the lamps over it.
		fov: () => 50,
		enclosed,
	};
}

/** Of a temple's gardens. */
export async function garden(): Promise<TownView<GardenDistrict>> {
	const [
		{ loadGarden },
		{ createSceneTour, gardenFinish },
		{ gardenLight: mood },
		{ gardenTrees },
		{ closeTreeStock },
	] = await Promise.all([
		import("../../parts/garden/load"),
		import("../../parts/garden/tour-three"),
		import("../../parts/garden/mood"),
		import("../../parts/garden/grove-three"),
		import("../../parts/trees/stock"),
	]);
	const [shapes, trees] = await Promise.all([
		loadGarden(),
		closeTreeStock(gardenTrees),
	]);
	return {
		create: (renderer, heaven, road) =>
			createSceneTour(renderer, heaven, shapes, trees, road),
		finish: gardenFinish,
		mood,
		// As much as in nature: a court is seen from its stones up to the trees over its wall.
		fov: () => 55,
	};
}
