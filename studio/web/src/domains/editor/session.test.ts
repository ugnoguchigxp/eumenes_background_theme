import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { sample, type Edit, type Work } from "@shared/play";
import { fakeServer } from "../../../test/server";
import { createSession, type Editing } from "./session";

const wait: Edit = {
	op: "addBeat",
	to: "home",
	beat: { events: [{ do: "wait", long: "short" }] },
};
const textOf = ({ judged }: Editing, id: string) => textIn(judged.work, id);
const textIn = ({ scenes }: Work, id: string) =>
	scenes
		.flatMap(({ beats }) => beats.flatMap(({ events }) => events))
		.flatMap((event) =>
			event.id === id && "text" in event ? [event.text] : [],
		)[0];
const says = (id: string, text: string): Edit => ({
	op: "change",
	id,
	set: { text },
});
function begun(work?: Work) {
	const fake = fakeServer(work);
	const session = createSession(fake.opened(), fake.server);
	const saved = () => vi.waitFor(() => expect(session.unsaved()).toBe(false));
	return { ...fake, session, saved };
}
/** Something that can be let go or broken off by hand. */
const gate = () => Promise.withResolvers<void>();

describe("a work that is being edited", () => {
	it("shows at once what is done, and sends it in its order", async () => {
		const { session, opened, asked, saved } = begun();
		const seen: string[] = [];
		const leave = session.subscribe(() => seen.push(session.now().doing));
		expect(session.edit([says("e6", "おや。")])).toEqual([]);
		expect(session.edit([wait])).toEqual(["b8", "e12"]);
		expect(session.edit([says("e11", "うれしいねえ。")])).toEqual([]);
		expect(textOf(session.now(), "e11")).toBe("うれしいねえ。");
		expect(opened().revision).toBe(1);
		await saved();
		expect(opened().work).toEqual(session.now().judged.work);
		expect(asked).toEqual(["せりふを直した", "間を足した", "せりふを直した"]);
		expect(session.now()).toMatchObject({
			doing: "nothing",
			saved: { revision: 4, before: true },
		});
		expect(seen).toContain("saving");
		leave();
		seen.length = 0;
		session.select("e6");
		expect([session.now().selected, seen]).toEqual(["e6", []]);
	});

	it("tells what is wrong with a work, and does nothing that would spoil it", async () => {
		const { session, asked } = begun();
		expect(session.edit([{ op: "remove", id: "e99" }])).toBeUndefined();
		expect(session.now().told).toMatchObject({ wrong: true });
		expect(session.now().judged.work).toEqual(sample);
		session.quiet();
		expect(session.now().told).toBeUndefined();
		session.edit([{ op: "remove", id: "e4" }]);
		expect(session.now().judged.faults).toMatchObject([
			{ of: "e5", kind: "apart" },
		]);
		expect(asked).toHaveLength(1);
	});

	it("does once more what was not sent when somebody else was faster", async () => {
		const { session, others, saved, opened } = begun();
		others([says("e1", "むかしむかし。")]);
		session.edit([says("e6", "おや。")]);
		session.edit([wait]);
		await saved();
		const { work } = opened();
		expect(["e1", "e6"].map((id) => textIn(work, id))).toEqual([
			"むかしむかし。",
			"おや。",
		]);
		expect(work.scenes[1]!.beats).toHaveLength(4);
		expect(session.now().judged.work).toEqual(work);
		expect(session.now().told).toBeUndefined();
	});

	it("leaves out what can no longer be done, and tells of it: the rest is done with what it was meant for", async () => {
		const { session, others, saved, opened } = begun();
		others([{ op: "remove", id: "e6" }, wait]);
		session.edit([says("e6", "おや。")]);
		// Here that is e12; there it will be another.
		const [, made] = session.edit([wait])!;
		session.edit([{ op: "change", id: made!, set: { long: "long" } }]);
		session.edit([says("e11", "うれしいねえ。")]);
		await saved();
		const { work } = opened();
		expect(session.now().told).toMatchObject({ wrong: true });
		expect(session.now().judged.work).toEqual(work);
		expect(textIn(work, "e11")).toBe("うれしいねえ。");
		const waits = work.scenes[1]!.beats.slice(3).map(({ events }) => events[0]);
		expect(waits).toMatchObject([{ long: "short" }, { long: "long" }]);
	});

	it("keeps what cannot be sent, and sends it when the server is there again", async () => {
		const { session, gate: door, saved, opened } = begun();
		door.until = Promise.reject(new TypeError("no connection"));
		session.edit([says("e6", "おや。")]);
		await vi.waitFor(() => expect(session.now().cut).toBe(true));
		expect(session.unsaved()).toBe(true);
		await session.goTo("before");
		expect(session.now().judged.work).not.toEqual(sample);
		door.until = undefined;
		await session.look();
		await saved();
		expect(session.now().cut).toBe(false);
		expect(textIn(opened().work, "e6")).toBe("おや。");
	});

	it("goes on with words that are being written when somebody else was faster", async () => {
		const { session, others, saved, opened, gate: door } = begun();
		const { promise, resolve } = gate();
		door.until = promise;
		session.edit([wait]);
		session.type("e6", { text: "お" });
		others([says("e1", "むかしむかし。"), { op: "remove", id: "e7" }]);
		resolve();
		await vi.waitFor(() => expect(session.now().saved.revision).toBe(3));
		// All three are there: what the others did, what was sent, and what is being written.
		expect(textOf(session.now(), "e1")).toBe("むかしむかし。");
		expect(textOf(session.now(), "e6")).toBe("お");
		session.type("e6", { text: "おや" });
		expect(textOf(session.now(), "e1")).toBe("むかしむかし。");
		session.settle();
		await saved();
		expect(textIn(opened().work, "e6")).toBe("おや");
		expect(session.now().judged.work).toEqual(opened().work);
	});

	it("tells when what is being written has gone meanwhile", async () => {
		const { session, others, gate: door } = begun();
		const { promise, resolve } = gate();
		door.until = promise;
		session.edit([wait]);
		session.type("e6", { text: "お" });
		others([{ op: "remove", id: "e6" }]);
		resolve();
		await vi.waitFor(() => expect(session.now().told?.wrong).toBe(true));
		expect(session.unsaved()).toBe(false);
	});

	it("goes on in the card that was put in here when somebody else's gets its id", async () => {
		const { session, others, saved, opened, gate: door } = begun();
		const { promise, resolve } = gate();
		door.until = promise;
		const said = (text: string): Edit => ({
			op: "addBeat",
			to: "home",
			beat: { events: [{ do: "narrate", text }] },
		});
		const [, made] = session.edit([said("ここ")])!;
		others([said("よそ")]);
		session.select(made);
		session.edit([
			{ op: "addEvent", to: "b8", event: { do: "narrate", text: "e12" } },
		]);
		session.type(made, { text: "ここの続き" });
		resolve();
		await vi.waitFor(() => expect(session.now().saved.revision).toBe(4));
		expect(made).toBe("e12");
		expect(session.now().selected).toBe("e13");
		expect([...session.now().names!]).toEqual([
			["b8", "b9"],
			["e12", "e13"],
			["e13", "e14"],
		]);
		session.settle();
		await saved();
		const { work } = opened();
		expect(["e12", "e13", "e14"].map((id) => textIn(work, id))).toEqual([
			"よそ",
			"ここの続き",
			// (Words are left as they are.)
			"e12",
		]);
		expect(session.now().told).toBeUndefined();
	});

	it("leaves out what was put in where nothing is any more, with what was done to it", async () => {
		const { session, others, saved, opened, gate: door } = begun();
		const { promise, resolve } = gate();
		door.until = promise;
		others([{ op: "remove", id: "home" }]);
		const [, made] = session.edit([wait])!;
		session.edit([{ op: "change", id: made!, set: { long: "long" } }]);
		session.select(made);
		resolve();
		await saved();
		expect(session.now().judged.work).toEqual(opened().work);
		expect(session.now().selected).toBeUndefined();
		expect(session.now().told).toMatchObject({ wrong: true });
	});

	it.each([[], [wait]])(
		"does nothing twice when only the answer was lost, whatever others did since",
		async (...since) => {
			const { session, server, saved, opened, others } = begun();
			const { edit } = server;
			vi.spyOn(server, "edit").mockImplementationOnce(async (asked) => {
				await edit(asked);
				throw new TypeError("no connection");
			});
			session.edit([wait]);
			await vi.waitFor(() => expect(session.now().cut).toBe(true));
			if (since.length) others(since);
			session.edit([says("e6", "おや。")]);
			await saved();
			const { work, revision } = opened();
			expect(revision).toBe(3 + since.length);
			expect(work.scenes[1]!.beats).toHaveLength(4 + since.length);
			expect(session.now().judged.work).toEqual(work);
			expect(session.now()).toMatchObject({ cut: false });
			expect(session.now().told).toBeUndefined();
		},
	);

	it("tells what the server says went wrong there, and sends it again later", async () => {
		const { session, server, saved, opened } = begun();
		const { ApiStatusError } = await import("../../api");
		vi.spyOn(server, "edit").mockImplementationOnce(async () => {
			throw new ApiStatusError(500, { message: "書き込めません。" });
		});
		session.edit([says("e6", "おや。")]);
		await vi.waitFor(() => expect(session.now().cut).toBe(true));
		expect(session.now().told).toEqual({
			text: "書き込めません。",
			wrong: true,
		});
		await session.look();
		await saved();
		expect(textIn(opened().work, "e6")).toBe("おや。");
	});

	it("holds to what the server says, should it have made something else of it", async () => {
		const { session, server, opened } = begun();
		const { edit } = server;
		vi.spyOn(server, "edit").mockImplementationOnce(async (asked) =>
			edit({ ...asked, edits: [says("e6", "ほう。")] }),
		);
		session.edit([says("e6", "おや。")]);
		await vi.waitFor(() => expect(textOf(session.now(), "e6")).toBe("ほう。"));
		expect(session.now().judged.work).toEqual(opened().work);
	});

	it("gives up what the server will never take", async () => {
		const { session, server, saved } = begun();
		const edit = vi.spyOn(server, "edit");
		const { ApiStatusError } = await import("../../api");
		edit.mockImplementationOnce(async () => {
			throw new ApiStatusError(404, { message: "作品がありません。" });
		});
		session.edit([says("e6", "おや。")]);
		await saved();
		expect(session.now().told?.text).toBe("作品がありません。");
		expect(session.now().judged.work).toEqual(sample);
	});
});

describe("going back and forward", () => {
	it("brings back the very same work", async () => {
		const { session, saved } = begun();
		session.edit([says("e6", "おや。")]);
		session.edit([wait]);
		const last = JSON.stringify(session.now().judged.work);
		await session.goTo("before");
		await session.goTo("before");
		expect(JSON.stringify(session.now().judged.work)).toBe(
			JSON.stringify(sample),
		);
		expect(session.now().saved).toMatchObject({ before: false, after: true });
		await session.goTo("after");
		await session.goTo("after");
		expect(JSON.stringify(session.now().judged.work)).toBe(last);
		expect(session.now().changed).toEqual(["home", "b8", "e12"]);
		await session.goTo("after");
		expect(session.now().told).toMatchObject({ text: "ありません。" });
		await session.goTo(1);
		expect(session.now().judged.work).toEqual(sample);
		await saved();
	});

	it("lets nothing else be done meanwhile, and does not go when somebody else was faster", async () => {
		const { session, others, gate: door } = begun();
		await session.goTo("before");
		others([says("e6", "おや。")]);
		const { promise, resolve } = gate();
		door.until = promise;
		const going = session.goTo("before");
		await vi.waitFor(() => expect(session.now().doing).toBe("going"));
		expect(session.edit([wait])).toBeUndefined();
		session.type("e6", { text: "あ" });
		expect(await session.ask("直して")).toBeUndefined();
		resolve();
		await going;
		expect(textOf(session.now(), "e6")).toBe("おや。");
		expect(session.now().told?.text).toContain("先に直されていました。");
	});
});

describe("one thing at a time", () => {
	it("goes back once when that is asked for twice while something is being saved", async () => {
		const { session, server, gate: door, opened } = begun();
		await session.goTo("after");
		session.edit([wait]);
		session.edit([says("e6", "おや。")]);
		const goTo = vi.spyOn(server, "goTo");
		const { promise, resolve } = gate();
		door.until = promise;
		const both = [session.goTo("before"), session.goTo("before")];
		const asked = session.ask("直して");
		resolve();
		await Promise.all(both);
		expect(await asked).toBeUndefined();
		expect(goTo).toHaveBeenCalledTimes(1);
		expect(session.now().told).toBeUndefined();
		expect(session.now().judged.work).toEqual(opened().work);
		expect(opened().work.scenes[1]!.beats).toHaveLength(4);
		await session.goTo("before");
		expect(session.now().judged.work).toEqual(sample);
	});
});

describe("words while they are written", () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	it("are seen with every letter and saved once, after a pause", () => {
		const { session, asked } = begun();
		for (const text of ["お", "おや", "おや。"]) {
			session.type("e6", { text });
			expect(textOf(session.now(), "e6")).toBe(text);
			vi.advanceTimersByTime(600);
		}
		expect(asked).toEqual([]);
		vi.advanceTimersByTime(600);
		expect(asked).toEqual(["せりふを直した"]);
	});

	it("are saved at once when something else is done or written, or the page is left", () => {
		const { session, asked } = begun();
		session.type(undefined, { title: "大きな桃" });
		session.type("river", { title: "川" });
		session.edit([wait]);
		session.type("e6", { text: "おや。" });
		expect(session.unsaved()).toBe(true);
		session.close();
		// (The first is on its way, the others after it.)
		expect(asked).toEqual(["題を直した"]);
		expect(session.now().judged.work.title).toBe("大きな桃");
		expect(session.now().judged.work.scenes[0]!.title).toBe("川");
	});

	it("that are again what they were are not saved, and those that are no words are not taken", () => {
		const { session, asked } = begun();
		session.type("e6", { text: "おや。" });
		session.type("e6", { text: "まあ、大きな桃だこと。" });
		session.settle();
		session.type("e6", { text: "あ".repeat(121) });
		expect(asked).toEqual([]);
		expect(session.unsaved()).toBe(false);
	});
});

describe("having it written on", () => {
	it("takes what was written, and says what it was", async () => {
		const { session, asked } = begun();
		session.edit([wait]);
		const done = await session.ask("もっと驚かせて", { selected: ["e6"] });
		expect(done).toEqual({});
		expect(asked).toEqual(["間を足した", "もっと驚かせて e6"]);
		expect(session.now()).toMatchObject({
			doing: "nothing",
			told: { text: "驚きを強めました。", wrong: false, without: ["踊り"] },
			changed: ["e6"],
		});
		expect(textOf(session.now(), "e6")).toBe("ひゃあ、桃！");
		await session.goTo("before");
		expect(textOf(session.now(), "e6")).toBe("まあ、大きな桃だこと。");
	});

	it("tells how far it has been watched, and what the show is to do", async () => {
		const { session, asked, besides } = begun();
		besides.order = { do: "again", of: "b4" };
		const watched = { played: { scene: "river", beat: "b2" }, shot: "wide" };
		expect(await session.ask("驚かせて", { watched })).toEqual({
			order: { do: "again", of: "b4" },
		});
		expect(asked).toEqual(["驚かせて river b2"]);
	});

	it("can be given up", async () => {
		const { session, gate: door } = begun();
		door.until = gate().promise;
		const asking = session.ask("直して");
		await vi.waitFor(() => expect(session.now().doing).toBe("asking"));
		session.giveUp();
		expect(await asking).toBeUndefined();
		expect(session.now()).toMatchObject({
			doing: "nothing",
			told: { text: "やめました。" },
		});
		expect(session.now().judged.work).toEqual(sample);
	});

	it("has words sent first that are written while something else is being saved", async () => {
		const { session, asked, gate: door } = begun();
		const { promise, resolve } = gate();
		door.until = promise;
		session.edit([wait]);
		const asking = session.ask("直して");
		session.type("e11", { text: "うれしいねえ。" });
		resolve();
		expect(await asking).toEqual({});
		expect(asked).toEqual(["間を足した", "せりふを直した", "直して"]);
		expect(session.unsaved()).toBe(false);
		expect(textOf(session.now(), "e11")).toBe("うれしいねえ。");
	});

	it("tells what the server says when nobody could write", async () => {
		const { session, server } = begun();
		const { ApiStatusError } = await import("../../api");
		vi.spyOn(server, "ask").mockImplementationOnce(async () => {
			throw new ApiStatusError(502, { message: "claude の命令が使えません。" });
		});
		expect(await session.ask("直して")).toBeUndefined();
		expect(session.now()).toMatchObject({
			cut: false,
			told: { text: "claude の命令が使えません。", wrong: true },
		});
	});

	it("tells when no answer comes", async () => {
		const { session, gate: door } = begun();
		door.until = Promise.reject(new TypeError("no connection"));
		expect(await session.ask("直して")).toBeUndefined();
		expect(session.now().told).toMatchObject({ wrong: true });
	});
});

describe("looking whether somebody else was at work", () => {
	it("takes what they did, and shows where", async () => {
		const { session, others } = begun();
		await session.look();
		expect(session.now().told).toBeUndefined();
		others([says("e1", "むかしむかし。")]);
		await session.look();
		expect(session.now().changed).toEqual(["e1"]);
		expect(session.now().told).toMatchObject({ wrong: false });
		expect(textOf(session.now(), "e1")).toBe("むかしむかし。");
	});

	it("does not come between what is being done here", async () => {
		const { session, others, server, saved } = begun();
		others([says("e1", "むかしむかし。")]);
		session.type("e6", { text: "おや。" });
		await session.look();
		expect(textOf(session.now(), "e1")).not.toBe("むかしむかし。");
		session.settle();
		await saved();
		others([wait]);
		const open = vi.spyOn(server, "open");
		open.mockImplementationOnce(async () => {
			session.type("e6", { text: "おやおや。" });
			return fakeServer().opened();
		});
		await session.look();
		expect(textOf(session.now(), "e6")).toBe("おやおや。");
		session.close();
	});

	it("tells when the server cannot be reached, until it can be", async () => {
		const { session, gate: door } = begun();
		door.until = Promise.reject(new TypeError("no connection"));
		await session.look();
		expect(session.now().cut).toBe(true);
		door.until = undefined;
		await session.look();
		expect(session.now().cut).toBe(false);
	});
});
