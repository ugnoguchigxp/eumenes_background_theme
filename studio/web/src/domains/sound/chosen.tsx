/** What is said of the voice or the sound that is chosen in the timeline; without one, of the whole work. */
import { Headphones, Trash2 } from "lucide-react";
import { readOut, sounds, type Edit } from "@shared/play";
import { Choose } from "../../components/ui/choose";
import { Much } from "../../components/ui/much";
import { useEditing, useEditor } from "../editor/context";
import {
	BOUNDS,
	eventsOf,
	LOUD,
	movedTo,
	saying,
	sounding,
	type Item,
} from "./lanes";
import { Speaking } from "./speaking";

/** Seconds that are heard before and after what one listens to. */
const [BEFORE, AFTER] = [1.2, 0.8];
const effects = Object.entries(sounds).flatMap(([value, { kind, label }]) =>
	kind === "effect" ? [{ value, label }] : [],
);

export function Chosen({
	item,
	by,
	onPick,
	onRemove,
}: {
	item: Item | undefined;
	/** Seconds by which it is being moved just now. */
	by: number | undefined;
	onPick: (item: Pick<Item, "key" | "event">) => void;
	onRemove: (item: Item) => void;
}) {
	const { session, host } = useEditor();
	const { judged, selected } = useEditing();
	const { work } = judged;
	const event = eventsOf(work).get(selected ?? "");
	const edit = (one: Edit) => session.edit([one]);
	/** The work's own sound with something else in it; nothing is said of what is as usual. */
	const ofWork = (next: object): Edit => {
		const own = Object.fromEntries(
			Object.entries({ ...work.sound, ...next }).filter(([, it]) => it),
		);
		return {
			op: "change",
			set: { sound: Object.keys(own).length ? own : null },
		};
	};
	if (!event)
		return (
			<div className="chosen">
				<Much
					label="冒頭の間（秒）"
					value={work.sound?.prelude ?? 0}
					low={0}
					high={15}
					step={0.5}
					onChoose={(prelude) => edit(ofWork({ prelude }))}
				/>
				<Speaking
					whose="語りの"
					value={work.sound?.told}
					onChoose={(told) => edit(ofWork({ told }))}
				/>
				<p className="hint">
					帯を選ぶと、ここで直せます。左右に引くか、選んで←→で0.05秒ずつ動きます。
				</p>
			</div>
		);

	const [low, high] = item ? BOUNDS[item.kind] : [0, 0];
	const said = "text" in event ? event : undefined;
	return (
		<div className="chosen">
			{item && (
				<>
					<strong>{item.label}</strong>
					{/* (Each has fields of its own: what was written into those of the last is not left there.) */}
					<Much
						key={`after ${item.key}`}
						label={
							item.kind === "voice"
								? "前に置く間（秒）"
								: "動きからのずれ（秒）"
						}
						value={by === undefined ? item.after : movedTo(item, by)}
						low={low}
						high={high}
						step={0.05}
						onChoose={(after) => edit(saying(work, item, { after }))}
					/>
					<Much
						key={`loud ${item.key}`}
						label="音量（dB）"
						value={item.loud}
						low={LOUD[0]}
						high={LOUD[1]}
						step={1}
						onChoose={(loud) => edit(saying(work, item, { loud }))}
					/>
					{item.played && (
						<button
							type="button"
							className="tool"
							onClick={() =>
								host.listen(Math.max(0, item.from - BEFORE), item.to + AFTER)
							}
						>
							<Headphones className="icon" aria-hidden="true" />
							ここだけ聴く
						</button>
					)}
				</>
			)}
			{item?.kind === "voice" && said && (
				<Reading
					key={`${said.id} ${said.voice?.read ?? ""}`}
					text={said.text}
					read={said.voice?.read}
					onChoose={(read) => edit(saying(work, item, { read }))}
				/>
			)}
			{item?.kind === "effect" && (
				<>
					<Choose
						label="音"
						value={event.sounds![item.nth!]!.sound}
						options={effects}
						onChoose={(sound) =>
							edit(
								sounding(event, (all) =>
									all.map((it, i) => (i === item.nth ? { ...it, sound } : it)),
								),
							)
						}
					/>
					<button type="button" className="tool" onClick={() => onRemove(item)}>
						<Trash2 className="icon" aria-hidden="true" />
						この音を消す
					</button>
				</>
			)}
			{(event.sounds?.length ?? 0) < 4 && (
				<Choose
					label="効果音を足す"
					value=""
					options={effects}
					onChoose={(sound) => {
						const nth = event.sounds?.length ?? 0;
						if (edit(sounding(event, (all) => [...all, { sound }])))
							onPick({ key: `effect-${event.id}-${nth}`, event: event.id });
					}}
				/>
			)}
		</div>
	);
}

/** What the voice reads in place of what is written. */
function Reading({
	text,
	read,
	onChoose,
}: {
	text: string;
	read: string | undefined;
	onChoose: (read: string) => void;
}) {
	return (
		<label className="reading">
			読み（読み違えるとき）
			<input
				maxLength={150}
				placeholder={readOut(text)}
				defaultValue={read}
				onBlur={({ target }) => {
					const next = target.value.trim();
					if (next !== (read ?? "")) onChoose(next === text ? "" : next);
				}}
			/>
		</label>
	);
}
