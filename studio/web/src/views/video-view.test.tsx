/** @jest-environment jsdom */
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "bun:test";
import type { VideoInfo, VideoJob } from "@shared/schemas/videos";
import { App } from "../App";
import { router } from "../router";

const stamp = "a".repeat(64);
const jobId = "6d4dce5e-f119-443d-8a52-05c45e7f3853";

function api(added: Partial<VideoInfo> = {}) {
	const info: VideoInfo = {
		title: "試写する作品",
		version: 7,
		stamp,
		missingVoices: 0,
		missingSounds: [],
		...added,
	};
	let calls: unknown;
	vi.stubGlobal(
		"fetch",
		vi.fn((url: string | URL, init?: RequestInit) => {
			const path = String(url);
			if (path.startsWith("/api/videos/jobs/")) {
				if (init?.method === "DELETE")
					info.job = { ...info.job!, state: "canceled" };
				return Promise.resolve(Response.json(info.job));
			}
			if (init?.method === "POST") {
				calls = JSON.parse(String(init.body));
				info.job = {
					id: jobId,
					title: info.title,
					version: info.version,
					orientation: "wide",
					state: "drawing",
					frames: 2,
					total: 15,
				};
				return Promise.resolve(Response.json(info.job, { status: 202 }));
			}
			return Promise.resolve(Response.json(info));
		}),
	);
	return {
		request: () => calls,
		update: (job: Partial<VideoJob>) => {
			info.job = { ...info.job!, ...job };
		},
	};
}

async function open(id: string, version = stamp) {
	await act(async () => {
		await router.navigate({
			to: "/videos/$kind/$id",
			params: { kind: "works", id },
			search: { stamp: version },
		});
	});
	render(<App />);
	return userEvent.setup();
}

afterEach(() => vi.unstubAllGlobals());

test("shows audio that is missing, then polls an export and offers the checked file", async () => {
	const { request, update } = api({ missingVoices: 2, missingSounds: ["雨"] });
	const user = await open("wide-video");
	expect(
		await screen.findByText("声が未作成の台詞が2件あります。"),
	).toBeInTheDocument();
	expect(screen.getByText("未作成の音があります（雨）。")).toBeInTheDocument();
	await user.click(
		screen.getByRole("button", { name: "通常（16:9）で書き出す" }),
	);
	expect(request()).toEqual({ orientation: "wide", stamp });
	expect(await screen.findByRole("progressbar")).toHaveAttribute("value", "2");
	expect(
		screen.getByRole("button", { name: "ショート（9:16）で書き出す" }),
	).toBeDisabled();
	update({ state: "done", frames: 15 });
	await waitFor(
		() =>
			expect(screen.getByRole("link", { name: "MP4 を保存" })).toHaveAttribute(
				"href",
				`/api/videos/jobs/${jobId}/file`,
			),
		{ timeout: 3500 },
	);
});

test("can stop an open job and labels a job from a different version", async () => {
	api({
		job: {
			id: jobId,
			title: "先に開いた作品",
			version: 6,
			orientation: "portrait",
			state: "queued",
			frames: 0,
			total: 0,
		},
	});
	const user = await open("queue-video");
	expect(
		await screen.findByText("先に開いた作品 ・ 第6版"),
	).toBeInTheDocument();
	await user.click(screen.getByRole("button", { name: "中止する" }));
	expect(await screen.findByText(/書き出しを中止しました/)).toBeInTheDocument();
});

test("a playback link for a different version asks for a refresh", async () => {
	api();
	await open("stale-video", "b".repeat(64));
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"再生画面を開き直して",
	);
	expect(screen.queryByRole("button", { name: /で書き出す/ })).toBeNull();
});
