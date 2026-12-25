/** Playing, stopping, going to a second, and seeing it from elsewhere. */
import { Pause, Play, SkipBack } from "lucide-react";
import { nameOf, registered } from "@shared/play";
import { useEditing, useEditor, usePlaying } from "../editor/context";

export function Transport() {
	const { host } = useEditor();
	const { judged } = useEditing();
	const { state, playing, second, seconds, shot, lulls, scene } = usePlaying(
		(now) => now,
	);
	const { scenes } = judged.work;
	// (Before anything is shown it is known what will be.)
	const { stage = "" } =
		scenes.find(({ id }) => id === scene) ?? scenes[0] ?? {};
	const shots = Object.keys(registered.stages[stage]?.shots ?? {});
	const off = state !== "ready" && !playing;
	return (
		<div className="transport">
			<button
				type="button"
				className="icon-button"
				aria-label="最初へ"
				title="最初へ"
				disabled={off}
				onClick={() => host.to(0)}
			>
				<SkipBack className="icon" aria-hidden="true" />
			</button>
			<button
				type="button"
				className="play primary"
				disabled={off}
				onClick={playing ? host.stop : host.play}
			>
				{playing ? (
					<Pause className="icon" aria-hidden="true" />
				) : (
					<Play className="icon" aria-hidden="true" />
				)}
				{playing
					? "止める"
					: seconds > 0 && second >= seconds
						? "最初から"
						: "試写する"}
			</button>
			<input
				type="range"
				aria-label="時刻（秒）"
				min={0}
				max={seconds}
				step={0.1}
				value={second}
				disabled={off}
				onChange={(event) => host.to(Number(event.target.value))}
			/>
			<span className="clock">
				{second.toFixed(1)} / {seconds.toFixed(1)} 秒
			</span>
			<div
				className="shots"
				role="group"
				aria-label="見る場所（作品には残らない）"
			>
				{[undefined, ...shots].map((it) => (
					<button
						key={it ?? "work"}
						type="button"
						aria-pressed={shot === it}
						onClick={() => host.see(it)}
					>
						{it === undefined ? "作品どおり" : nameOf(it)}
					</button>
				))}
			</div>
			{lulls.length > 0 && (
				<p className="lulls">
					{lulls.map(({ from, to }) => (
						<button key={from} type="button" onClick={() => host.to(from)}>
							{from.toFixed(1)}秒から{(to - from).toFixed(1)}
							秒、誰も話さず動きません
						</button>
					))}
				</p>
			)}
		</div>
	);
}
