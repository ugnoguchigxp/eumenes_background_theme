/** @jest-environment jsdom */
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "bun:test";
import { sample, type Work } from "@shared/play";
import { opened } from "../../test/editor";

const work: Work = {
	...sample,
	scenes: sample.scenes.map((scene) => ({
		...scene,
		stage: "stone-town",
		begins: { at: {} },
		beats: [],
	})),
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const scenery = () =>
	within(screen.getByText("舞台の景色").closest("details")!);

it("what is asked of a stage makes one of the work's own out of it, for all scenes on it", async () => {
	const { user, now } = await opened(work);
	const said = () => now().work.scenes.map(({ stage }) => stage);
	await user.click(button(/^1\. /));
	await user.click(screen.getByText("舞台の景色"));
	await user.selectOptions(scenery().getByLabelText("家並み"), "なし");
	expect(said()).toEqual(["stone-town-1", "stone-town-1"]);
	const own = () => now().work.stages?.["stone-town-1"];
	expect(own()).toMatchObject({ like: "stone-town", values: { town: "none" } });
	expect(screen.getByLabelText("舞台")).toHaveValue("stone-town-1");

	// What counts something goes up by one.
	await user.click(scenery().getByLabelText("ベンチの数"));
	const benches = scenery().getByLabelText("ベンチの数の値");
	expect(benches).toHaveAttribute("step", "1");
	fireEvent.change(benches, { target: { value: "5" } });
	fireEvent.blur(benches);
	expect(own()?.values).toEqual({ town: "none", benches: 5 });

	const name = scenery().getByLabelText("舞台の名前");
	await user.clear(name);
	await user.type(name, "野原");
	await user.tab();
	expect(own()?.name).toBe("野原");
	expect(screen.getByLabelText("舞台")).toHaveDisplayValue("野原");

	// One of them goes its own way.
	await user.click(scenery().getByText("この場面だけ、別の景色にする"));
	expect(said()).toEqual(["stone-town-2", "stone-town-1"]);
	await user.selectOptions(scenery().getByLabelText("家並み"), "土壁");
	expect(now().work.stages?.["stone-town-2"]?.values?.town).toBe("adobe");
	expect(own()?.values?.town).toBe("none");
	expect(now().faults.filter(({ step }) => step === 2)).toEqual([]);
});

it("scenes that go on from each other stay on one stage, and a stage that nobody is on any more goes", async () => {
	const [one, two] = work.scenes;
	const { user, now } = await opened({
		...work,
		stages: { before: { like: "stone-town", values: { town: "log" } } },
		scenes: [
			one!,
			{ ...two!, begins: "as-left" },
			{ ...two!, id: "last", begins: { at: {} } },
		],
	});
	await user.click(button(/^1\. /));
	await user.click(screen.getByText("舞台の景色"));
	await user.click(
		scenery().getByText("この場面と続きの2つだけ、別の景色にする"),
	);
	expect(now().work.scenes.map(({ stage }) => stage)).toEqual([
		"stone-town-1",
		"stone-town-1",
		"stone-town",
	]);
	expect(Object.keys(now().work.stages!)).toEqual(["stone-town-1"]);
	expect(now().faults.filter(({ step }) => step === 2)).toEqual([]);
});

it("a room is asked for by the names that its values have", async () => {
	const { user, now } = await opened({
		...work,
		scenes: work.scenes.map((scene) => ({ ...scene, stage: "room" })),
	});
	await user.click(button(/^1\. /));
	await user.click(screen.getByText("部屋のつくり"));
	await user.selectOptions(screen.getByLabelText("様式"), "和風");
	expect(now().work.stages?.["room-1"]?.values).toEqual({ style: "japanese" });
	await user.selectOptions(screen.getByLabelText("窓の種類"), "引き違い窓");
	await user.selectOptions(screen.getByLabelText("窓の外"), "池");
	await user.selectOptions(screen.getByLabelText("季節"), "秋");
	await user.selectOptions(screen.getByLabelText("遠景"), "山");
	expect(now().work.stages?.["room-1"]?.values).toEqual({
		style: "japanese",
		window: "sliding",
		outside: "pond",
		season: "autumn",
		farView: "mountains",
	});
	expect(now().faults.filter(({ step }) => step === 2)).toEqual([]);
});

it("a stage that takes no values has nothing of the kind", async () => {
	const { user } = await opened();
	await user.click(button(/^1\. /));
	expect(screen.queryByText("舞台の景色")).toBeNull();
});
