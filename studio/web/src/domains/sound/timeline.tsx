/** What is heard of the work beside what is seen, along its time: voices and sounds are put earlier or later here. */
import { ChevronDown, ChevronRight } from "lucide-react";
import {
	memo,
	useEffect,
	useRef,
	useState,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
} from "react";
import { namesIn, nameOf, type Cue } from "@shared/play";
import { useEditing, useEditor, usePlaying } from "../editor/context";
import { Chosen } from "./chosen";
import {
	itemsIn,
	marksIn,
	movedTo,
	saying,
	sounding,
	eventsOf,
	walksIn,
	type Item,
} from "./lanes";
import { Making } from "./making";

/** Pixels that a second takes, at the least, as a rule and at the most. */
const ZOOM = [10, 40, 240] as const;
/** Pixels at which a sound that is dragged goes to a mark by itself. */
const NEAR = 6;
/** Seconds that a key moves something by, and with shift. */
const [STEP, STRIDE] = [0.05, 0.5];
const kinds = { voice: "声", effect: "効果音", music: "BGM" };
type Moving = { key: string; by: number };

/** `onPick` is told of an event, by its id, that somebody goes to here. */
export function Timeline({ onPick }: { onPick: (event: string) => void }) {
	const { session, host } = useEditor();
	const { judged, selected } = useEditing();
	const { work } = judged;
	const tables = usePlaying((now) => now.tables);
	const cues = usePlaying((now) => now.cues);
	const heard = usePlaying((now) => now.heard);
	const seconds = usePlaying((now) => now.seconds);
	const [open, setOpen] = useState(true);
	const [zoom, setZoom] = useState<number>(ZOOM[1]);
	const [picked, setPicked] = useState<string>();
	const [moving, setMoving] = useState<Moving>();
	const place = useRef<HTMLDivElement>(null);

	const items = itemsIn(work, tables, cues, namesIn(work));
	const own = items.filter(({ event }) => event === selected);
	const chosen = own.find(({ key }) => key === picked) ?? own[0];
	const pick = (item: Pick<Item, "key" | "event">) => {
		setPicked(item.key);
		if (item.event !== selected) onPick(item.event);
	};
	const settle = (item: Item) => {
		if (moving?.key !== item.key) return;
		setMoving(undefined);
		const after = movedTo(item, moving.by);
		if (after !== item.after) session.edit([saying(work, item, { after })]);
	};
	const remove = ({ event, nth }: Item) =>
		session.edit([
			sounding(eventsOf(work).get(event)!, (all) =>
				all.filter((_, i) => i !== nth),
			),
		]);
	const marks = marksIn(tables);
	const bars = (kind: Item["kind"]) =>
		items
			.filter((it) => it.kind === kind && it.played)
			.map((item) => (
				<Bar
					key={item.key}
					item={item}
					zoom={zoom}
					on={item === chosen}
					marks={marks}
					by={moving?.key === item.key ? moving.by : 0}
					onPick={() => pick(item)}
					onMove={(by) => setMoving({ key: item.key, by })}
					onSettle={() => settle(item)}
					onRemove={() => remove(item)}
				/>
			));
	const Icon = open ? ChevronDown : ChevronRight;

	return (
		<section className="timeline" aria-label="音と時刻">
			<header>
				<button
					type="button"
					className="tool"
					aria-expanded={open}
					onClick={() => setOpen(!open)}
				>
					<Icon className="icon" aria-hidden="true" />
					音と時刻
				</button>
				<div
					className="shots"
					role="group"
					aria-label="聴く音（作品には残らない）"
				>
					{(Object.keys(kinds) as Cue["kind"][]).map((kind) => (
						<button
							key={kind}
							type="button"
							aria-pressed={heard[kind]}
							onClick={() => host.let(kind, !heard[kind])}
						>
							{kinds[kind]}
						</button>
					))}
				</div>
				<Making />
				{open && (
					<label className="zoom">
						拡大
						<input
							type="range"
							min={ZOOM[0]}
							max={ZOOM[2]}
							value={zoom}
							onChange={(event) => setZoom(Number(event.target.value))}
						/>
					</label>
				)}
			</header>
			{open && (
				<>
					<Chosen
						item={chosen}
						by={moving?.key === chosen?.key ? moving?.by : undefined}
						onPick={pick}
						onRemove={remove}
					/>
					<div className="lanes">
						<div className="lane-names" aria-hidden="true">
							<span className="axis" />
							{["絵", "声", "効果音", "足音", "環境音", "BGM"].map((name) => (
								<span key={name}>{name}</span>
							))}
						</div>
						<div className="lanes-room" ref={place}>
							<div className="lanes-all" style={{ width: seconds * zoom + 40 }}>
								<Axis seconds={seconds} zoom={zoom} />
								<Lane>
									{walksIn(tables).map(({ from, to }, i) => (
										<span
											key={i}
											className="walk"
											title="歩く"
											style={{ left: from * zoom, width: (to - from) * zoom }}
										/>
									))}
								</Lane>
								<Lane name="声の帯">{bars("voice")}</Lane>
								<Lane name="効果音の帯">{bars("effect")}</Lane>
								<Lane>
									{cues
										.filter(
											({ kind, event, soft }) =>
												kind === "effect" && !soft && event === undefined,
										)
										.map(({ from }, i) => (
											<span
												key={i}
												className="foot"
												style={{ left: from * zoom }}
											/>
										))}
								</Lane>
								<Lasting cues={cues} kind="effect" zoom={zoom} />
								<Lasting cues={cues} kind="music" zoom={zoom} />
								{marks.map(({ at, label }, i) => (
									<span
										key={i}
										className="lane-mark"
										style={{ left: at * zoom }}
									>
										<i>{label}</i>
									</span>
								))}
								{tables.slice(1).map(({ scene, from }) => (
									<span
										key={scene}
										className="lane-scene"
										style={{ left: from * zoom }}
									/>
								))}
								<Head zoom={zoom} place={place} />
							</div>
						</div>
					</div>
				</>
			)}
		</section>
	);
}

const Lane = ({ name, children }: { name?: string; children: ReactNode }) =>
	name === undefined ? (
		<div className="lane" aria-hidden="true">
			{children}
		</div>
	) : (
		<div className="lane" role="group" aria-label={name}>
			{children}
		</div>
	);

/** The seconds, of which one can go to any. (With keys that is done at the clock below the picture.) */
function Axis({ seconds, zoom }: { seconds: number; zoom: number }) {
	const { host } = useEditor();
	const each = [0.5, 1, 2, 5].find((it) => it * zoom >= 45) ?? 10;
	return (
		<button
			type="button"
			className="axis"
			tabIndex={-1}
			aria-hidden="true"
			onClick={({ currentTarget, clientX }) =>
				host.to(
					Math.max(
						0,
						(clientX - currentTarget.getBoundingClientRect().left) / zoom,
					),
				)
			}
		>
			{Array.from({ length: Math.floor(seconds / each) + 1 }, (_, i) => (
				<span key={i} style={{ left: i * each * zoom }}>
					{Number((i * each).toFixed(1))}秒
				</span>
			))}
		</button>
	);
}

/** What goes on all the time: what is heard at once lies on lines of its own. */
function Lasting({
	cues,
	kind,
	zoom,
}: {
	cues: readonly Cue[];
	kind: Cue["kind"];
	zoom: number;
}) {
	const own = cues.filter((it) => it.soft && it.kind === kind);
	/** Until when each line is taken. */
	const lines: number[] = [];
	const lineOf = own.map(({ from, to }) => {
		const free = lines.findIndex((until) => until <= from + 0.01);
		const line = free < 0 ? lines.length : free;
		lines[line] = to;
		return line;
	});
	return (
		<Lane>
			{own.map(({ clip, from, to }, i) => (
				<span
					key={`${clip} ${from}`}
					className="lasting"
					style={{
						left: from * zoom,
						width: (to - from) * zoom,
						top: `${(lineOf[i]! / lines.length) * 100}%`,
						height: `${100 / lines.length}%`,
					}}
				>
					{nameOf(clip)}
				</span>
			))}
		</Lane>
	);
}

/** Where the work is, which is kept in view while it plays. */
function Head({
	zoom,
	place,
}: {
	zoom: number;
	place: { current: HTMLDivElement | null };
}) {
	const second = usePlaying((now) => now.second);
	const playing = usePlaying((now) => now.playing);
	const left = second * zoom;
	useEffect(() => {
		const room = place.current;
		if (!playing || !room) return;
		const { scrollLeft: from, clientWidth: wide } = room;
		if (left < from || left > from + wide - 40)
			room.scrollLeft = Math.max(0, left - 80);
	}, [left, playing, place]);
	return <span className="lane-head" style={{ left }} />;
}

/** A voice or a sound that is taken hold of, by hand or with the keys. */
function Bar({
	item,
	zoom,
	on,
	marks,
	by,
	onPick,
	onMove,
	onSettle,
	onRemove,
}: {
	item: Item;
	zoom: number;
	on: boolean;
	marks: readonly { at: number }[];
	/** Seconds by which it is being moved. */
	by: number;
	onPick: () => void;
	onMove: (by: number) => void;
	onSettle: () => void;
	onRemove: () => void;
}) {
	const { kind, label, from, to, clip, after } = item;
	/** Where it was taken hold of. */
	const held = useRef<number>(undefined);
	const moved = movedTo(item, by) - after;
	const drag = ({ clientX }: PointerEvent) => {
		if (held.current === undefined) return;
		const by = (clientX - held.current) / zoom;
		const near = marks.find(
			({ at }) => kind === "effect" && Math.abs(at - from - by) * zoom < NEAR,
		);
		onMove(near ? near.at - from : by);
	};
	const let_ = () => {
		held.current = undefined;
		onSettle();
	};
	const press = (event: KeyboardEvent) => {
		const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (way) {
			event.preventDefault();
			onPick();
			onMove(moved + way * (event.shiftKey ? STRIDE : STEP));
		} else if (
			kind === "effect" &&
			(event.key === "Delete" || event.key === "Backspace")
		) {
			event.preventDefault();
			// (The next sound is in its place then: a key that is held down is not meant for that.)
			if (!event.repeat) onRemove();
		}
	};
	return (
		<button
			type="button"
			id={`bar-${item.key}`}
			className="lane-bar"
			data-kind={kind}
			data-silent={clip === undefined}
			data-moved={after !== 0}
			aria-pressed={on}
			aria-label={`${label}、${(from + moved).toFixed(2)}秒から`}
			title={label}
			style={{
				left: (from + moved) * zoom,
				width: Math.max(4, (to - from) * zoom),
			}}
			onClick={onPick}
			onPointerDown={(event) => {
				if (event.button) return;
				held.current = event.clientX;
				event.currentTarget.setPointerCapture(event.pointerId);
				// (Before another is chosen: what is written of the last one is still its own.)
				event.currentTarget.focus();
				onPick();
			}}
			onPointerMove={drag}
			onPointerUp={let_}
			onPointerCancel={let_}
			onKeyDown={press}
			onKeyUp={onSettle}
			onBlur={onSettle}
		>
			{clip !== undefined && <Wave clip={clip} />}
			<span>{label}</span>
		</button>
	);
}

const Wave = memo(function Wave({ clip }: { clip: string }) {
	const { host } = useEditor();
	usePlaying((now) => now.came);
	const wave = host.wave(clip);
	return (
		wave && (
			<svg
				viewBox={`0 0 ${wave.length} 2`}
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				<path
					d={wave
						.map(
							(it, i) => `M${i} ${(1 - it).toFixed(2)}V${(1 + it).toFixed(2)}`,
						)
						.join("")}
				/>
			</svg>
		)
	);
});
