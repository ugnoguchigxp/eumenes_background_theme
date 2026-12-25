/** @jest-environment jsdom */
import {
	act,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { describe, expect, it } from "bun:test";
import { emptyWork, sample, samples, type Event } from "@shared/play";
import { opened } from "../../test/editor";

/** The peach's play, in which nothing is said yet of how the line e7 is heard. */
const tale = structuredClone(samples[1]!);
for (const { beats } of tale.scenes)
	for (const { events } of beats)
		for (const it of events)
			if (it.id === "e7" && "voice" in it) delete it.voice;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const field = (name: string) => screen.getByLabelText(name);
const bar = (key: string) => document.getElementById(`bar-${key}`)!;
const events = (work: typeof tale) =>
	new Map(
		work.scenes.flatMap(({ beats }) =>
			beats.flatMap(({ events }) => events.map((it) => [it.id, it] as const)),
		),
	);
async function shown(voiced = true, speaks = true) {
	const all = await opened(tale, { voiced, speaks });
	return {
		...all,
		event: (id: string) => events(all.now().work).get(id) as Event,
		cue: (event: string, nth?: number) =>
			all.stage.host
				.now()
				.cues.find((it) => it.event === event && it.nth === nth)!,
	};
}
/** Writes a number and leaves the field. */
function write(place: string | HTMLElement, value: string) {
	const it = typeof place === "string" ? field(place) : place;
	fireEvent.input(it, { target: { value } });
	// (`fireEvent.change` would only be another "input".)
	act(() => void it.dispatchEvent(new window.Event("change")));
}
const pull = (it: Element, from: number, to: number) => {
	fireEvent.pointerDown(it, { clientX: from, button: 0 });
	fireEvent.pointerMove(it, { clientX: to });
	fireEvent.pointerUp(it);
};

describe("the timeline", () => {
	it("moves a voice by hand, and all that follows with it", async () => {
		const { event, cue, stage, saved, asked, user } = await shown();
		const [from, seconds] = [cue("e7").from, stage.host.now().seconds];
		// (40 pixels are a second.)
		pull(bar("voice-e7"), 100, 150);
		expect(event("e7")).toMatchObject({ voice: { after: 1.25 } });
		expect(cue("e7").from).toBeCloseTo(from + 1.25);
		expect(stage.host.now().seconds).toBeCloseTo(seconds + 1.25);
		await saved();
		expect(asked).toEqual([expect.stringMatching(/の声を直した$/)]);
		await user.click(button("取り消す"));
		await waitFor(() => expect(event("e7")).not.toHaveProperty("voice"));
		expect(cue("e7").from).toBeCloseTo(from);
	});

	it("has a voice begin no earlier than what comes before it lets it", async () => {
		const { event } = await shown();
		pull(bar("voice-e7"), 300, 100);
		expect(event("e7")).not.toHaveProperty("voice");
	});

	it("puts a sound a little later with the keys, as one change", async () => {
		const { event, session, saved, stage } = await shown();
		const { revision } = session.now().saved;
		const it = bar("effect-e20-0");
		const seconds = stage.host.now().seconds;
		it.focus();
		for (const shiftKey of [false, false, true])
			fireEvent.keyDown(it, { key: "ArrowRight", shiftKey });
		expect(event("e20").sounds).toEqual([{ sound: "puts-1" }]);
		expect(field("動きからのずれ（秒）")).toHaveValue(0.6);
		fireEvent.keyUp(it, { key: "ArrowRight" });
		expect(event("e20").sounds).toEqual([{ sound: "puts-1", after: 0.6 }]);
		// (Nobody waits for a sound: nothing else is moved.)
		expect(stage.host.now().seconds).toBe(seconds);
		fireEvent.keyDown(it, { key: "ArrowLeft" });
		fireEvent.blur(it);
		expect(event("e20").sounds).toEqual([{ sound: "puts-1", after: 0.55 }]);
		await saved();
		expect(session.now().saved.revision).toBe(revision + 2);
		expect(document.activeElement).toBe(it);
	});

	it("has a sound go to where something happens when it is dragged near", async () => {
		const { event, cue } = await shown();
		const it = bar("effect-e20-0");
		const at = cue("e20", 0).from;
		const shift = (to: number) => pull(it, 0, to);
		shift(80);
		expect(event("e20").sounds).toEqual([{ sound: "puts-1", after: 2 }]);
		// Five pixels beside where it is put down.
		shift(-75);
		expect(event("e20").sounds).toEqual([{ sound: "puts-1" }]);
		expect(cue("e20", 0).from).toBeCloseTo(at);
	});

	it("goes to the card of what is chosen, and to the bar of the card", async () => {
		const { user, session } = await shown();
		await user.click(bar("effect-e24-1"));
		expect(session.now().selected).toBe("e24");
		expect(bar("effect-e24-1")).toHaveAttribute("aria-pressed", "true");
		expect(field("音")).toHaveValue("baby-1");
		await user.click(document.getElementById("card-e29")!);
		expect(bar("voice-e29")).toHaveAttribute("aria-pressed", "true");
		await user.click(bar("voice-e13"));
		expect(document.getElementById("card-e13")).toBeVisible();
		expect(field("読み（読み違えるとき）")).toHaveValue(
			"これは重そうだ。わしがもとう。",
		);
	});

	it("takes sounds out, puts others in and changes them", async () => {
		const { user, event, now } = await shown();
		fireEvent.keyDown(bar("effect-e24-1"), { key: "Delete" });
		expect(event("e24").sounds).toEqual([{ sound: "opens-1" }]);
		// (Whoever holds the key down does not mean the next one.)
		fireEvent.keyDown(bar("effect-e24-0"), { key: "Delete", repeat: true });
		expect(event("e24").sounds).toHaveLength(1);
		await user.click(bar("effect-e24-0"));
		await user.selectOptions(field("音"), "splash-1");
		write("音量（dB）", "-6");
		expect(event("e24").sounds).toEqual([{ sound: "splash-1", loud: -6 }]);
		await user.click(button("この音を消す"));
		expect(event("e24")).not.toHaveProperty("sounds");
		await user.selectOptions(field("効果音を足す"), "opens-1");
		expect(event("e24").sounds).toEqual([{ sound: "opens-1" }]);
		expect(bar("effect-e24-0")).toHaveAttribute("aria-pressed", "true");
		expect(now().faults).toEqual([]);
	});

	it("shows what nobody has, wherever it is, so that it can be taken out", async () => {
		const work = structuredClone(tale);
		const [scene, , home] = work.scenes;
		scene!.sound = { around: [{ sound: "rain" }] };
		scene!.beats[2]!.events[0]!.sounds = [{ sound: "gong" }];
		home!.stage = "nowhere";
		home!.beats[1]!.events[0]!.sounds = [{ sound: "gong" }];
		const { user, now } = await opened(work, { voiced: true });
		expect(bar("effect-e6-0")).toHaveAttribute("data-silent", "true");
		await user.click(bar("effect-e6-0"));
		await user.click(button("この音を消す"));
		// (A scene that cannot be played has no place in the time of the work.)
		expect(bar("effect-e20-0")).toBeNull();
		await user.click(document.getElementById("scene-house")!);
		await user.click(document.getElementById("card-e20")!);
		expect(screen.queryByRole("button", { name: "ここだけ聴く" })).toBeNull();
		await user.click(button("この音を消す"));
		await user.click(document.getElementById("scene-river")!);
		await user.click(field("rain（ここには無い）"));
		expect(now().faults.filter(({ names }) => names.includes("sound"))).toEqual(
			[],
		);
		expect(JSON.stringify(now().work)).not.toMatch(/gong|rain/);
	});

	it("is listened to where it is chosen, and by kinds", async () => {
		const { user, cue, stage } = await shown();
		await user.click(bar("voice-e7"));
		await user.click(button("ここだけ聴く"));
		const { from, to } = cue("e7");
		expect(stage.listened).toEqual([[from - 1.2, to + 0.8]]);
		const kinds = within(
			screen.getByRole("group", { name: /聴く音/ }),
		).getByRole("button", { name: "BGM" });
		await user.click(kinds);
		expect(kinds).toHaveAttribute("aria-pressed", "false");
		expect(stage.host.now().heard).toMatchObject({ music: false, voice: true });
	});

	it("writes numbers as they may be, and leaves what is no number", async () => {
		const { user, event } = await shown();
		await user.click(bar("voice-e7"));
		write("前に置く間（秒）", "99");
		expect(event("e7")).toMatchObject({ voice: { after: 10 } });
		write("前に置く間（秒）", "");
		expect(field("前に置く間（秒）")).toHaveValue(10);
		write("音量（dB）", "3");
		write("前に置く間（秒）", "0");
		expect(event("e7")).toMatchObject({ voice: { loud: 3 } });
		write("音量（dB）", "0");
		expect(event("e7")).not.toHaveProperty("voice");
	});

	it("is folded, and there for a work of which nothing is heard", async () => {
		const { user } = await opened();
		expect(document.querySelectorAll(".lane-bar")).not.toHaveLength(0);
		await user.click(button("音と時刻"));
		expect(document.querySelectorAll(".lane-bar")).toHaveLength(0);
	});

	it("goes to where one points, and is drawn as large as one likes", async () => {
		const { stage } = await shown();
		expect(document.querySelectorAll(".foot")).not.toHaveLength(0);
		const axis = document.querySelector("button.axis")!;
		fireEvent.click(axis, { clientX: 400 });
		expect(stage.host.now().second).toBe(10);
		fireEvent.change(field("拡大"), { target: { value: "80" } });
		fireEvent.click(axis, { clientX: 400 });
		expect(stage.host.now().second).toBe(5);
	});

	it("is empty with an empty work", async () => {
		await opened(emptyWork());
		expect(document.querySelectorAll(".lane-bar")).toHaveLength(0);
	});
});

describe("how the whole is heard", () => {
	it("begins later, and is told by somebody else", async () => {
		const { user, now, cue } = await shown();
		const { from } = cue("e1");
		write("冒頭の間（秒）", "5");
		expect(cue("e1").from).toBeCloseTo(from + 2);
		write("冒頭の間（秒）", "0");
		await user.selectOptions(field("語りの声"), "man-calm");
		write("語りの話す速さ（倍）", "0.9");
		const told = { name: "man-calm", pace: 0.9 };
		expect(now().work.sound).toEqual({ told });
		write("語りの話す速さ（倍）", "1");
		expect(now().work.sound).toEqual({ told: { name: "man-calm" } });
		await user.selectOptions(field("語りの声"), "声なし");
		expect(now().work).not.toHaveProperty("sound");
	});

	it("has people speak with a voice, faster or higher", async () => {
		const { user, now } = await shown();
		await user.click(button(/^おばあさん 人/));
		await user.selectOptions(field("声"), "woman-lively");
		write("声の高さ（倍）", "1.1");
		expect(now().work.cast[0]!.voice).toEqual({
			name: "woman-lively",
			high: 1.1,
		});
		await user.selectOptions(field("声"), "声なし");
		expect(now().work.cast[0]).not.toHaveProperty("voice");
		expect(now().faults).toEqual([]);
	});

	it("offers the theatre's voices, and one of before only to whom has it", async () => {
		const work = structuredClone(tale);
		work.cast[1]!.voice = { name: "dandy" };
		const { user } = await opened(work);
		const offered = () =>
			within(field("声"))
				.getAllByRole("option")
				.map((it) => (it as HTMLOptionElement).value);
		await user.click(button(/^おばあさん 人/));
		expect(offered()).toHaveLength(21);
		expect(offered()).toContain("girl-gentle");
		await user.click(button(/^おじいさん 人/));
		expect(offered()).toHaveLength(22);
		expect(offered()).toContain("dandy");
	});

	it("has something heard all the time in a scene", async () => {
		const { user, now } = await opened(sample);
		const sound = () => now().work.scenes[0]!.sound;
		await user.click(document.getElementById("scene-river")!);
		const own = () =>
			within(screen.getAllByRole("group", { name: "鳴り続ける音" })[0]!);
		await user.click(own().getByLabelText("川の流れ"));
		expect(sound()).toEqual({ around: [{ sound: "river-1" }] });
		const flows = () => own().getByLabelText("川の流れの音量（dB）");
		write(flows(), "2");
		expect(sound()).toEqual({ around: [{ sound: "river-1", loud: 2 }] });
		write(flows(), "0");
		expect(sound()).toEqual({ around: [{ sound: "river-1" }] });
		await user.selectOptions(own().getByLabelText("BGM"), "music-river-1");
		write(own().getByLabelText("BGM の音量（dB）"), "-4");
		await user.click(own().getByLabelText("川の流れ"));
		expect(sound()).toEqual({ music: { sound: "music-river-1", loud: -4 } });
		await user.selectOptions(own().getByLabelText("BGM"), "なし");
		expect(sound()).toBeUndefined();
		expect(now().faults).toEqual([]);
	});
});

describe("the voices", () => {
	it("are made when somebody asks for it, and heard then", async () => {
		const { user, said, stage, cue } = await shown(false);
		expect(cue("e7")).toBeUndefined();
		const { seconds } = stage.host.now();
		await user.click(button("声を作る（10）"));
		await waitFor(() => expect(cue("e7")).toBeDefined());
		expect(said.asked).toHaveLength(10);
		expect(screen.queryByText(/声を作/)).toBeNull();
		expect(stage.host.now().seconds).not.toBe(seconds);
	});

	it("do not hinder anybody from writing while they are made", async () => {
		const { user, said, event } = await shown(false);
		let go = () => {};
		said.gate.until = new Promise((resolve) => (go = resolve));
		await user.click(button("声を作る（10）"));
		expect(screen.getByText("声を作っています（残り10）")).toBeVisible();
		await user.click(document.getElementById("card-e7")!);
		await user.type(field("文"), "ね。");
		expect(event("e7")).toMatchObject({ text: expect.stringMatching(/ね。$/) });
		await act(async () => go());
		await waitFor(() => expect(screen.queryByText(/声を作/)).toBeNull());
	});

	it("say why they could not be made", async () => {
		const { user, said } = await shown(false);
		said.gate.until = Promise.reject(new TypeError("no way there"));
		said.gate.until.catch(() => {});
		await user.click(button("声を作る（10）"));
		expect(await screen.findByText("サーバーにつながりません。")).toBeVisible();
		expect(button("声を作る（10）")).toBeVisible();
	});

	it("are not offered where nobody can speak, and all else is there", async () => {
		const { event } = await shown(false, false);
		expect(screen.queryByRole("button", { name: /声を作る/ })).toBeNull();
		expect(screen.getByText(/声の無い台詞が10/)).toBeVisible();
		pull(bar("voice-e7"), 0, 40);
		expect(event("e7")).toMatchObject({ voice: { after: 1 } });
	});

	it("read words anew that are read wrongly, and as they are written once they are others", async () => {
		const { user, event } = await shown();
		await user.click(bar("voice-e7"));
		await user.type(field("読み（読み違えるとき）"), "まあ、おおきなもも。");
		await user.tab();
		expect(event("e7")).toMatchObject({
			voice: { read: "まあ、おおきなもも。" },
		});
		await user.type(field("文"), "ね。");
		expect(event("e7")).not.toHaveProperty("voice");
	});
});
