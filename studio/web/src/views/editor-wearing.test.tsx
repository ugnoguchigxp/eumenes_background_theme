/** @jest-environment jsdom */
/** What people have on: how it is chosen who puts it on whom, and who begins a scene with it. */
import { screen } from "@testing-library/react";
import { expect, it } from "bun:test";
import { emptyWork } from "@shared/play";
import { opened } from "../../test/editor";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const field = (name: string) => screen.getByLabelText(name);

it("is put on somebody or on oneself, stays on in the next scene, and is off with whoever goes", async () => {
	const { user, now } = await opened(emptyWork());
	for (const name of ["花嫁", "侍女"]) {
		await user.click(button("人を足す"));
		await user.clear(field("名前"));
		await user.type(field("名前"), name);
	}
	await user.click(button("ベールを足す"));
	await user.click(button("場面を足す"));
	const begins = () =>
		now().work.scenes.at(-1)!.begins as {
			at: Record<string, string>;
			are?: unknown;
		};
	const [bride, maid] = now().work.cast.map(({ id }) => id) as [string, string];
	const veil = now().work.props[0]!.id;

	// Somebody has it on from the first look, and lifts it off their face.
	await user.selectOptions(field("ベール"), "花嫁が着けている");
	expect(begins().at[veil]).toBe(bride);
	await user.selectOptions(field("ベールの様子"), "めくってある");
	expect(begins().are).toEqual({ [veil]: "raised" });
	expect(now().faults).toEqual([]);

	// It goes to whoever stands before them with it in their hands.
	await user.selectOptions(field("ベール"), begins().at[maid]!);
	expect(now().faults).toEqual([]);
	const last = () => {
		const { id: _, ...event } = now()
			.work.scenes[0]!.beats.flatMap(({ events }) => events)
			.at(-1)!;
		return event;
	};
	await user.click(button("拾う"));
	await user.selectOptions(field("だれが"), "侍女");
	await user.click(button("使う"));
	await user.selectOptions(field("だれが"), "侍女");
	await user.selectOptions(field("どう使う"), "着ける");
	await user.selectOptions(field("だれに着ける"), "花嫁");
	const own = { do: "use", who: maid, what: veil } as const;
	expect(last()).toEqual({ ...own, how: "put-on", on: bride });
	expect(now().faults).toEqual([]);
	await user.selectOptions(field("だれに着ける"), "自分");
	expect(last()).toEqual({ ...own, how: "put-on" });
	await user.selectOptions(field("だれに着ける"), "花嫁");

	// A scene that begins as things stand has it on them still.
	await user.click(button("場面を足す"));
	await user.click(field("前の場面の続きから始める"));
	expect(begins().at[veil]).toBe(bride);
	expect(now().faults).toEqual([]);
	await user.selectOptions(field("花嫁"), "出ない");
	expect(Object.keys(begins().at)).toEqual([maid]);
	expect(field("ベール")).toHaveDisplayValue("出ない");
	expect(now().faults).toEqual([]);
});

it("begins with a sword in somebody's hand, and with its sheath at their side", async () => {
	const { user, now } = await opened(emptyWork());
	await user.click(button("人を足す"));
	await user.clear(field("名前"));
	await user.type(field("名前"), "神");
	await user.click(button("抜いた剣を足す"));
	await user.click(button("腰の剣を足す"));
	await user.click(button("場面を足す"));
	await user.selectOptions(field("抜いた剣"), "神が持っている");
	await user.selectOptions(field("腰の剣"), "神が着けている");
	const { work, faults } = now();
	const [god] = work.cast;
	const [blade, sheath] = work.props;
	expect(work.scenes.at(-1)!.begins).toMatchObject({
		at: { [blade!.id]: god!.id, [sheath!.id]: god!.id },
	});
	expect(faults).toEqual([]);
});

it("begins with what has come off lying there, and keeps that on another stage", async () => {
	const { user, now } = await opened(emptyWork());
	await user.click(button("大蛇の尾を足す"));
	await user.click(button("場面を足す"));
	const begins = () => now().work.scenes.at(-1)!.begins as { are?: unknown };
	const tail = now().work.props[0]!.id;
	expect(field("大蛇の尾の様子")).toHaveDisplayValue("閉まっている");
	await user.selectOptions(field("大蛇の尾の様子"), "開いている");
	expect(begins().are).toEqual({ [tail]: "open" });
	expect(now().faults).toEqual([]);
	const stage = field("舞台") as HTMLSelectElement;
	const other = [...stage.options].find(({ value }) => value !== stage.value)!;
	await user.selectOptions(stage, other.value);
	expect(begins().are).toEqual({ [tail]: "open" });
	await user.selectOptions(field("大蛇の尾の様子"), "閉まっている");
	expect(begins().are).toBeUndefined();
});
