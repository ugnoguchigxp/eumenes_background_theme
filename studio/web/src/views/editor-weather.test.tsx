/** @jest-environment jsdom */
import { screen } from "@testing-library/react";
import { expect, it } from "bun:test";
import { opened } from "../../test/editor";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const field = (name: string) => screen.getByLabelText(name);
const choices = () =>
	Array.from((field("天気") as HTMLSelectElement).options, ({ text }) => text);

it("a scene has the weather that is chosen, and one that goes on from another can be left with that one's", async () => {
	const { user, now } = await opened();
	const said = () => now().work.scenes.map(({ weather }) => weather);
	await user.click(button(/1\. 川へ流れてきた桃/));
	expect(field("天気")).toHaveDisplayValue("晴れ");
	expect(choices()).toEqual(["晴れ", "くもり", "雨", "雪", "霧"]);
	await user.selectOptions(field("天気"), "雨");
	expect(said()).toEqual(["rain", undefined]);
	expect(button(/1\. 川へ流れてきた桃.*・雨/)).toBeVisible();

	await user.click(button(/2\. 土手へ運ぶ/));
	expect(field("天気")).toHaveDisplayValue("前の場面と同じ");
	await user.selectOptions(field("天気"), "雪");
	expect(said()).toEqual(["rain", "snow"]);
	await user.selectOptions(field("天気"), "前の場面と同じ");
	expect(said()).toEqual(["rain", undefined]);
	expect(now().faults).toEqual([]);
});
