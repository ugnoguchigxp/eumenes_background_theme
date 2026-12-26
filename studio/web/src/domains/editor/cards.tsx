/** The scene that is open, as cards: one for each event, and those that begin together in one frame. */
import {
	ArrowDown,
	ArrowUp,
	Copy,
	GripVertical,
	Merge,
	Split,
	Trash2,
} from "lucide-react";
import { useState, type DragEvent, type ReactNode } from "react";
import {
	deeds,
	namesIn,
	told,
	type Edit,
	type Event,
	type NameOf,
	type Work,
} from "@shared/play";
import { best, draftsOf, thereIs, type Draft, type ThereIs } from "./choices";
import { useEditing, useEditor, usePlaying } from "./context";
import { Faults } from "./faults";
import { Fields } from "./fields";
import { useFocusNext } from "./focus";

type SceneScript = Work["scenes"][number];
type Beat = SceneScript["beats"][number];
const kinds: Record<Event["do"], "narrate" | "say" | "act" | "picture"> = {
	narrate: "narrate",
	say: "say",
	walk: "act",
	look: "act",
	pickUp: "act",
	putDown: "act",
	give: "act",
	open: "act",
	comeOpen: "act",
	use: "act",
	feel: "act",
	startle: "act",
	sit: "act",
	stand: "act",
	gesture: "act",
	together: "act",
	cast: "act",
	drift: "act",
	act: "act",
	shot: "picture",
	light: "picture",
	wait: "picture",
};
/** Where something goes to come before the one at `i` of its list. */
export const before = (list: readonly { id: string }[], i: number) =>
	i > 0 ? { after: list[i - 1]!.id } : ("first" as const);

export function Cards({ scene }: { scene: SceneScript }) {
	const { session } = useEditor();
	const { judged, selected } = useEditing();
	const nameOf = namesIn(judged.work);
	const there = thereIs(judged, scene);
	const focusNext = useFocusNext();
	/** The beat that is being dragged, and the place between two that it is over. */
	const [dragged, setDragged] = useState<string>();
	const [over, setOver] = useState<number>();
	const { beats } = scene;
	const at = beats.findIndex(({ events }) =>
		events.some(({ id }) => id === selected),
	);

	const placeOf = (event: DragEvent<HTMLElement>, i: number) => {
		const { top, height } = event.currentTarget.getBoundingClientRect();
		return event.clientY < top + height / 2 ? i : i + 1;
	};
	const drop = () => {
		const from = beats.findIndex(({ id }) => id === dragged);
		if (from >= 0 && over !== undefined && over !== from && over !== from + 1)
			session.edit([{ op: "move", id: dragged!, place: before(beats, over) }]);
		setDragged(undefined);
		setOver(undefined);
	};
	/** Puts in what is asked for: with what is selected, after it, or at the end. */
	const add = (deed: Event["do"], together: boolean) => {
		const put = (event: Draft): Edit[] => [
			together && at >= 0
				? { op: "addEvent", to: beats[at]!.id, event }
				: {
						op: "addBeat",
						to: scene.id,
						beat: { events: [event] },
						...(at >= 0 && { place: { after: beats[at]!.id } }),
					},
		];
		const draft = best(judged.work, draftsOf(deed, there), put);
		const id = draft && session.edit(put(draft))?.at(-1);
		if (id === undefined) return;
		session.select(id);
		focusNext(`card-${id}`);
	};

	return (
		<div className="script">
			<ol className="beats" aria-label={`「${scene.title}」の脚本`}>
				{beats.map((beat, i) => (
					<li
						key={beat.id}
						className="beat"
						data-together={beat.events.length > 1}
						data-over={over === i ? "before" : over === i + 1 ? "after" : null}
						onDragOver={(event) => {
							if (!dragged) return;
							event.preventDefault();
							setOver(placeOf(event, i));
						}}
						onDrop={drop}
					>
						<span
							className="grip"
							draggable
							title="つまんで並べ替える"
							aria-hidden="true"
							onDragStart={(event) => {
								event.dataTransfer.effectAllowed = "move";
								event.dataTransfer.setData("text/plain", beat.id);
								setDragged(beat.id);
							}}
							onDragEnd={() => {
								setDragged(undefined);
								setOver(undefined);
							}}
						>
							<GripVertical className="icon" />
						</span>
						<ul className="events">
							{beat.events.map((event) => (
								<Card
									key={event.id}
									event={event}
									there={there}
									nameOf={nameOf}
								>
									<Tools
										event={event}
										beat={beat}
										scene={scene}
										i={i}
										focusNext={focusNext}
									/>
								</Card>
							))}
						</ul>
					</li>
				))}
			</ol>
			{!beats.length && <p className="hint">まだ何も起きない場面です。</p>}
			<Adding there={there} add={add} inside={at >= 0} />
		</div>
	);
}

function Card({
	event,
	there,
	nameOf,
	children,
}: {
	event: Event;
	there: ThereIs;
	nameOf: NameOf;
	children: ReactNode;
}) {
	const { session, host } = useEditor();
	const { selected, changed } = useEditing();
	const { id } = event;
	const from = usePlaying(({ times }) => times.get(id)?.from);
	const now = usePlaying(({ events }) => events.includes(id));
	const open = selected === id;
	return (
		<li
			className="card"
			data-kind={kinds[event.do]}
			data-open={open}
			data-now={now}
			data-changed={changed.includes(id)}
		>
			<button
				type="button"
				id={`card-${id}`}
				className="card-head"
				aria-expanded={open}
				onClick={() => {
					session.select(open ? undefined : id);
					if (!open) host.again(id);
				}}
			>
				<span className="tag">{deeds[event.do]}</span>
				<span className="told">
					{event.do === "narrate" ? `「${event.text}」` : told(event, nameOf)}
				</span>
				<span className="second">
					{from === undefined ? "—" : from.toFixed(1)}
				</span>
			</button>
			<Faults of={id} nameOf={nameOf} />
			{open && (
				<>
					<Fields event={event} there={there} nameOf={nameOf} />
					{children}
				</>
			)}
		</li>
	);
}

function Tools({
	event,
	beat,
	scene: { id: scene, beats },
	i,
	focusNext,
}: {
	event: Event;
	beat: Beat;
	scene: SceneScript;
	i: number;
	focusNext: (id: string) => void;
}) {
	const { session } = useEditor();
	const together = beat.events.length > 1;
	const all = beats.flatMap(({ events }) => events);
	const next = all[all.indexOf(event) + 1] ?? all.at(-2);
	/** Puts the same in once more, after all that begins with it. */
	const again = () => {
		const { id: _, ...copy } = event;
		const id = session
			.edit([
				{
					op: "addBeat",
					to: scene,
					beat: { events: [copy] },
					place: { after: beat.id },
				},
			])
			?.at(-1);
		if (id === undefined) return;
		session.select(id);
		focusNext(`card-${id}`);
	};
	return (
		<div className="tools">
			<Tool
				id={`up-${event.id}`}
				label="上へ"
				off={i === 0}
				does={() => {
					session.edit([
						{ op: "move", id: beat.id, place: before(beats, i - 1) },
					]);
					focusNext(`up-${event.id}`);
				}}
			>
				<ArrowUp className="icon" />
			</Tool>
			<Tool
				id={`down-${event.id}`}
				label="下へ"
				off={i === beats.length - 1}
				does={() => {
					session.edit([
						{ op: "move", id: beat.id, place: { after: beats[i + 1]!.id } },
					]);
					focusNext(`down-${event.id}`);
				}}
			>
				<ArrowDown className="icon" />
			</Tool>
			{together ? (
				<Tool
					id={`apart-${event.id}`}
					label="後に分ける"
					does={() => {
						session.edit([
							{
								op: "move",
								id: event.id,
								to: scene,
								place: { after: beat.id },
							},
						]);
						focusNext(`card-${event.id}`);
					}}
				>
					<Split className="icon" />
				</Tool>
			) : (
				<Tool
					id={`with-${event.id}`}
					label="前と同時に"
					off={i === 0}
					does={() => {
						session.edit([{ op: "move", id: event.id, to: beats[i - 1]!.id }]);
						focusNext(`card-${event.id}`);
					}}
				>
					<Merge className="icon" />
				</Tool>
			)}
			<Tool id={`copy-${event.id}`} label="複製" does={again}>
				<Copy className="icon" />
			</Tool>
			<Tool
				id={`remove-${event.id}`}
				label="消す"
				does={() => {
					session.edit([{ op: "remove", id: event.id }]);
					session.select(undefined);
					focusNext(next ? `card-${next.id}` : "add-narrate");
				}}
			>
				<Trash2 className="icon" />
			</Tool>
		</div>
	);
}

export function Tool({
	id,
	label,
	off = false,
	does,
	children,
}: {
	id: string;
	label: string;
	off?: boolean;
	does: () => void;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			id={id}
			className="tool"
			disabled={off}
			onClick={does}
		>
			{children}
			{label}
		</button>
	);
}

function Adding({
	there,
	add,
	inside,
}: {
	there: ThereIs;
	add: (deed: Event["do"], together: boolean) => void;
	/** Something in this scene is selected. */
	inside: boolean;
}) {
	const [together, setTogether] = useState(false);
	return (
		<fieldset className="adding">
			<legend>
				{inside
					? together
						? "選んだカードと同時に足す"
						: "選んだカードの次に足す"
					: "最後に足す"}
			</legend>
			<div className="deeds">
				{(Object.keys(deeds) as Event["do"][]).map((deed) => (
					<button
						key={deed}
						type="button"
						id={`add-${deed}`}
						data-kind={kinds[deed]}
						disabled={!draftsOf(deed, there).length}
						onClick={() => add(deed, together)}
					>
						{deeds[deed]}
					</button>
				))}
			</div>
			<label className="check">
				<input
					type="checkbox"
					checked={together && inside}
					disabled={!inside}
					onChange={(event) => setTogether(event.target.checked)}
				/>
				選んだカードと同時に始める
			</label>
			{!there.people.length && !there.things.length && (
				<p className="hint">人と小道具を足すと、せりふや動作を入れられます。</p>
			)}
		</fieldset>
	);
}
