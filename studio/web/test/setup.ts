import * as matchers from "@testing-library/jest-dom/matchers";
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "bun:test";

declare module "bun:test" {
	// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Merge the DOM matchers into Bun's assertions.
	interface Matchers<T> extends TestingLibraryMatchers<T, void> {}
}

if (typeof HTMLDialogElement !== "undefined") {
	expect.extend(matchers);
	afterEach(cleanup);

	// Nothing is laid out here, so there is nowhere to scroll to; jsdom only says so.
	window.scrollTo = () => {};
	// Nor is there a pointer that is pressed when a test says so; jsdom looks for it.
	Element.prototype.setPointerCapture = () => {};
	// jsdom has no native dialog methods; real focus/Escape behavior is covered by Playwright.
	Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
		configurable: true,
		value: function (this: HTMLDialogElement) {
			this.setAttribute("open", "");
		},
	});
	Object.defineProperty(HTMLDialogElement.prototype, "close", {
		configurable: true,
		value: function (this: HTMLDialogElement) {
			if (!this.open) return;
			this.removeAttribute("open");
			this.dispatchEvent(new Event("close"));
		},
	});
}
