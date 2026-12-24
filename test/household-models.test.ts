import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { checked, turned } from "../scripts/household/read";
import { names, type Name } from "../scripts/household/specs";
import { household } from "./tiny-house";

const assets = join(import.meta.dirname, "../src/parts/household/assets");
const originals = join(import.meta.dirname, "../scripts/household");
const bytesOf = (name: Name) =>
	new Uint8Array(readFileSync(join(assets, `${name}.glb`)));
const listed = (folder: string, end: string) =>
	readdirSync(folder)
		.filter((file) => file.endsWith(end))
		.sort();

test("each of the household's things has its file and its original, and nothing lies beside them that nobody names", () => {
	expect(listed(assets, "")).toEqual(names.map((name) => `${name}.glb`).sort());
	expect(listed(originals, ".blend")).toEqual(
		names.map((name) => `${name}.blend`).sort(),
	);
});

test("each opens as a browser opens it, is as large as it is in the house, stands on its ground and keeps to its bytes", async () => {
	for (const name of names) {
		const { faults, triangles } = await checked(name, bytesOf(name));
		expect(faults, name).toEqual([]);
		expect(triangles, name).toBeGreaterThan(20);
	}
});

for (const from of [0, 1, 2, 3])
	test(`none of it is inside out (${from + 1} of 4)`, async () => {
		for (const name of names.filter((_, i) => i % 4 === from))
			expect(await turned(name, bytesOf(name)), name).toEqual([]);
	}, 30_000);

test("as the page reads them, every side faces the way its light falls, and has its place on the cloth", () => {
	const wrong = new Set<string>();
	for (const [name, { parts }] of Object.entries(household))
		for (const { names, position: p, normal, on, index } of parts) {
			let [out, into] = [0, 0];
			for (let i = 0; i < index.length; i += 3) {
				const [a, b, c] = [0, 1, 2].map((k) => index[i + k]! * 3) as [
					number,
					number,
					number,
				];
				const [u, v] = [b, c].map((to) =>
					[0, 1, 2].map((k) => p[to + k]! - p[a + k]!),
				) as [number[], number[]];
				const facing = [0, 1, 2].reduce((sum, k) => {
					const [m, n] = [(k + 1) % 3, (k + 2) % 3];
					const over = u[m]! * v[n]! - u[n]! * v[m]!;
					return (
						sum + over * (normal[a + k]! + normal[b + k]! + normal[c + k]!)
					);
				}, 0);
				if (facing < 0) into -= facing;
				else out += facing;
			}
			if (into > out) wrong.add(`${name}: ${names[0]} is inside out`);
			if (on.every((at) => !at))
				wrong.add(`${name}: ${names[0]} is all one spot`);
		}
	expect([...wrong].sort()).toEqual([]);
});

test("what is moved on its own is a part of its own", async () => {
	const parts: Partial<Record<Name, string[]>> = {
		D21_sneakers: ["left", "right"],
		D21_sneakers_laces: ["left", "right"],
		D22_rain_boots: ["left", "right"],
		P10_slippers: ["left", "right"],
		D23_key: ["key", "ring"],
		D14_tissue_box: ["box", "film", "tissue"],
		D20_jar_plain: ["glass", "lid"],
		D20_jar_ribbed: ["glass", "lid"],
		K04_soap_pump: ["bottle", "pump"],
		K21_chopsticks: ["one", "other"],
		K41_saucepan: ["pan", "handle", "lid"],
		K52_container: ["box", "lid"],
		K53_oil_bottle: ["bottle", "pourer"],
		K54_pepper_mill: ["body", "head"],
		E20_photo_frame: ["frame", "pane", "leg"],
		D04_glasses_open: ["front", "lens", "temple-left", "temple-right"],
		D04_glasses_folded: ["front", "lens", "temple-left", "temple-right"],
		D06_wooden_train: [
			"body",
			"front-left",
			"front-right",
			"rear-left",
			"rear-right",
		],
		D07_crayon: ["wax", "paper"],
		D10_eraser: ["rubber", "sleeve"],
		S10_ballpoint: ["barrel", "tip", "clip", "knob"],
		S11_binder_clip: ["body", "handle", "other-handle"],
		B13_alarm_clock: ["hour-hand", "minute-hand", "alarm-hand", "stop", "wind"],
		D27_clothespin: ["leg", "other-leg", "spring"],
		G10_hose_nozzle: ["body", "lever", "ring"],
		K02_mixer_tap: ["lever"],
		K11_base_unit: ["door-left", "door-right", "drawer"],
		K12_wall_unit: ["door-left", "door-right"],
		K13_crockery_cupboard: [
			"door-left",
			"door-right",
			"glass-door-left",
			"glass-door-right",
		],
		K40_range_hood: ["filter"],
		K62_kettle: ["base", "body", "lid", "switch"],
		K63_rice_cooker: ["bar", "button", "lid"],
		K64_fridge: ["door", "drawer", "freezer"],
		K65_microwave: ["door", "knob", "button"],
		L03_tv_stand: ["door-left", "door-right"],
		S01_writing_desk: ["drawer"],
		S02_side_desk: ["drawer-1", "drawer-2", "drawer-3"],
		B03_night_table: ["drawer"],
		B04_bedside_lamp: ["shade", "bulb", "switch"],
		C02_toy_box: ["lid"],
		H04_room_door: ["frame", "leaf", "handle", "handle-inside"],
		H05_window: ["frame", "pane-left", "pane-right", "catch", "sill"],
		H06_french_window: ["frame", "pane-left", "pane-right", "catch"],
		H07_curtain_rail: ["runner"],
		H08_ceiling_light: ["cover"],
		E01_shoe_cabinet: ["door-left", "door-right"],
		E04_front_door: ["frame", "leaf", "side-window"],
		E05_door_handle: ["handle"],
		E06_entry_light: ["shade", "bulb"],
		G03_drying_rack: ["pole", "stand"],
		G04_outdoor_tap: ["cross"],
		S05_desk_lamp: ["base", "arm-lower", "arm-upper", "head"],
		P09_clover: ["dew-1", "dew-2", "dew-3"],
		L31_house_plant: ["pot", "soil", "stalks"],
		K25_teapot: ["pot", "lid"],
		K43_casserole: ["pot", "lid"],
		K55_salt_shaker: ["glass", "lid"],
		K56_soy_bottle: ["lid"],
		K60_coffee_tin: ["lid"],
		K61_rice_bin: ["lid"],
		K15_pedal_bin: ["lid", "pedal"],
		K66_toaster_oven: ["door", "knob"],
		K67_coffee_maker: ["jug", "lid", "filter", "switch"],
		K69_kitchen_timer: ["dial"],
		E11_leather_shoes: ["left", "right"],
		E12_sandals: ["left", "right"],
		E14_shoe_cream: ["lid", "lever"],
		E22_card_case: ["card"],
		E24_seal: ["cap"],
		E25_seal_case: ["lower", "upper", "clasp"],
		E26_wrist_watch: ["hour-hand", "minute-hand", "strap", "buckle"],
		B09_hanger: ["hook"],
		B14_hand_cream: ["cap"],
		B18_perfume: ["bottle", "scent", "spray", "cap"],
		B19_jewel_box: ["lid", "clasp"],
		B20_ring: ["stone"],
		L14_magazine: ["cover", "leaves"],
		L15_magazine_rack: ["cloth"],
		L18_earphones: ["left", "right"],
		L19_earphone_case: ["lid"],
		L23_desk_calendar: ["leaves", "stand"],
		L24_glasses_case: ["lid"],
		L26_sweets_tin: ["lid"],
		L27_tea_bag: ["bag", "tea", "thread", "tag"],
		L28_candle: ["glass", "wax", "wick"],
		L06_floor_lamp: ["shade", "bulb", "switch"],
		L07_wall_clock: ["hour-hand", "minute-hand", "second-hand", "glass"],
		L30_controller: ["stick", "cross", "button", "shoulder"],
		S15_fountain_pen: ["pen", "cap", "nib"],
		S16_ink_bottle: ["ink", "cap"],
		S17_stapler: ["bed", "arm"],
		S18_tape_cutter: ["roll", "blade"],
		S22_pen_case: ["slide"],
		S23_pencil_sharpener: ["drawer", "crank"],
		S06_small_drawers: ["drawer-1", "drawer-2", "drawer-3"],
		S24_laptop: ["base", "screen"],
		S25_keyboard: ["key"],
		S26_mouse: ["wheel"],
		S28_monitor: ["screen", "stand"],
		S30_calculator: ["key"],
		B05_chest: ["drawer-1", "drawer-2", "drawer-3"],
		C07_toy_car: [
			"body",
			"front-left",
			"front-right",
			"rear-left",
			"rear-right",
		],
		C09_shape_puzzle: ["round", "square", "triangle", "arch", "wave"],
		C10_marbles: ["marble-1", "marble-2", "marble-3"],
		C12_stacking_cups: ["cup-1", "cup-2", "cup-3", "cup-4", "cup-5"],
		C14_kendama: ["handle", "cups", "ball", "string"],
		C17_paint_tube: ["cap"],
		C20_glue_stick: ["cap", "dial", "stick"],
		C22_school_bag: ["flap"],
		G11_hose_reel: ["drum"],
		G13_garden_shears: ["cutter", "hook", "spring", "lock"],
		G14_garden_gloves: ["left", "right"],
		G17_bucket: ["handle"],
		G19_pinch_hanger: ["hook", "peg"],
		G26_fallen_leaves: ["leaf-1", "leaf-2", "leaf-3"],
		H10_wall_switch: ["key-1", "key-2"],
		H11_air_conditioner: ["flap"],
	};
	for (const [name, wanted] of Object.entries(parts))
		expect(
			(await checked(name as Name, bytesOf(name as Name))).names,
			name,
		).toEqual(expect.arrayContaining(wanted));
});
