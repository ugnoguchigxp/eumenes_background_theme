/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "bun:test";
import { useState } from "react";
import { Dialog } from "./dialog";

function Asking({ drawer = false }: { drawer?: boolean }) {
	const [open, setOpen] = useState(false);
	const close = () => setOpen(false);
	return (
		<>
			<button type="button" onClick={() => setOpen(true)}>
				消す
			</button>
			<Dialog
				open={open}
				onClose={close}
				title="消しますか"
				label={drawer ? "確認" : undefined}
				presentation={drawer ? "drawer" : "modal"}
				actions={
					drawer ? undefined : (
						<button type="button" onClick={close}>
							はい
						</button>
					)
				}
			>
				<input aria-label="理由" />
			</Dialog>
		</>
	);
}

describe("Dialog", () => {
	it("keeps the focus among its own controls, both ways round", async () => {
		const user = userEvent.setup();
		render(<Asking />);
		await user.click(screen.getByRole("button", { name: "消す" }));
		const dialog = screen.getByRole("dialog", { name: "消しますか" });
		const [close, reason, yes] = [
			within(dialog).getByRole("button", { name: "閉じる" }),
			within(dialog).getByLabelText("理由"),
			within(dialog).getByRole("button", { name: "はい" }),
		];
		await user.tab();
		expect(close).toHaveFocus();
		await user.tab({ shift: true });
		expect(yes).toHaveFocus();
		await user.tab();
		expect(close).toHaveFocus();
		await user.tab();
		expect(reason).toHaveFocus();
		await user.keyboard("a");
		expect(reason).toHaveValue("a");
		await user.click(yes);
		expect(dialog).not.toBeVisible();
	});

	it("stays open when an earlier close event arrives after it was opened again", async () => {
		const user = userEvent.setup();
		render(<Asking drawer />);
		const open = screen.getByRole("button", { name: "消す" });
		await user.click(open);
		const drawer = screen.getByRole("dialog", { name: "確認" });
		fireEvent(drawer, new Event("cancel", { cancelable: true }));
		expect(drawer).not.toBeVisible();
		await user.click(open);
		fireEvent(drawer, new Event("close"));
		expect(drawer).toBeVisible();
	});
});
