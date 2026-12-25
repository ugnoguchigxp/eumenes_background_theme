/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "bun:test";
import { useState } from "react";
import { Tabs } from "./tabs";

function Material() {
	const [active, setActive] = useState("people");
	return (
		<Tabs
			label="素材"
			active={active}
			onActive={setActive}
			items={[
				{ id: "people", label: "人", panel: "人の一覧" },
				{ id: "props", label: "物", panel: "物の一覧" },
				{ id: "stages", label: "舞台", panel: "舞台の一覧" },
			]}
		/>
	);
}

it("moves the focus and the choice together, and shows only the chosen panel", async () => {
	const user = userEvent.setup();
	render(<Material />);
	screen.getByRole("tab", { name: "人" }).focus();
	for (const [key, label] of [
		["{ArrowRight}", "物"],
		["{End}", "舞台"],
		["{ArrowRight}", "人"],
		["{ArrowLeft}", "舞台"],
		["{Home}", "人"],
		["{ArrowDown}", "人"],
	] as const) {
		await user.keyboard(key);
		const chosen = screen.getByRole("tab", { name: label });
		expect(chosen).toHaveFocus();
		expect(chosen).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("tabpanel", { name: label })).toBeVisible();
	}
	await user.click(screen.getByRole("tab", { name: "物" }));
	expect(screen.getByText("物の一覧")).toBeVisible();
	expect(screen.getByText("人の一覧")).not.toBeVisible();
});
