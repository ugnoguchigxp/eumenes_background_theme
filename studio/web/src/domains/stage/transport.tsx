/** Playing, stopping, going to a second or a scene, and seeing it faster or from elsewhere. */
import { Pause, Play, SkipBack, StepBack, StepForward } from "lucide-react";
import { nameOf, registered, sceneFrom, speeds, withOwn } from "@shared/play";
import { Choose } from "../../components/ui/choose";
import { useEditing, useEditor, usePlaying } from "../editor/context";

export function Transport() {
	const { host } = useEditor();
	const { judged } = useEditing();
	const now = usePlaying((now) => now);
	const { state, playing, second, seconds, speed, shot, lulls, scene } = now;
	const { scenes } = judged.work;
	// (Before anything is shown it is known what will be.)
	const { stage = "" } =
		scenes.find(({ id }) => id === scene) ?? scenes[0] ?? {};
	const shots = Object.keys(
		withOwn(judged.work, registered).stages[stage]?.shots ?? {},
	);
	const off = state !== "ready" && !playing;
	const beside = (by: 1 | -1) => {
		const from = sceneFrom(now.scenes, second, by);
		const label = by > 0 ? "次の場面へ" : "前の場面へ";
		const Icon = by > 0 ? StepForward : StepBack;
		return (
			<button
				type="button"
				className="icon-button"
				aria-label={label}
				title={label}
				disabled={off || from === undefined}
				onClick={() => host.to(from!)}
			>
				<Icon className="icon" aria-hidden="true" />
			</button>
		);
	};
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
			{beside(-1)}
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
			{beside(1)}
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
			<Choose
				label="再生の速さ"
				hidden
				value={String(speed)}
				options={speeds}
				onChoose={(value) => host.hasten(Number(value))}
			/>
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
