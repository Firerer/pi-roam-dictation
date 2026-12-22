import { Composer, IconButton } from "@earendil-works/elanor-react";
import { rate, limit, pieces, encode, dictationText, level } from "./audio.ts";
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { composerPart, type ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef, useState } from "react";
import { Speech } from "./contract.ts";
import { dictationPlugin } from "./plugin.ts";

export default defineFacet((_host, self) => {
	composerPart(self, { slot: "controls", part: dictationPlugin.id("mic"), component: Mic });
});
const none = [] as const;
function Mic({ where, insert, focus }: ComposerButtonProps) {
	const editor = Composer.useActions();
	const [bars, setBars] = useState([0, 0, 0, 0, 0]);
	const hold = useHeld(Speech, {}, none);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { run } = useAction(held);
	const [phase, setPhase] = useState<"idle" | "opening" | "recording" | "working">("idle");
	const [error, setError] = useState("");
	const [status, setStatus] = useState("");
	const current = useRef<{ stop: (cancel: boolean) => void } | null>(null);
	useEffect(
		() => () => {
			current.current?.stop(true);
		},
		[where.session, where.conversation],
	);
	async function start() {
		if (!held || current.current) return;
		setError("");
		if (!navigator.mediaDevices?.getUserMedia) {
			setError("Microphone needs HTTPS or localhost.");
			return;
		}
		setPhase("opening");
		setBars([0, 0, 0, 0, 0]);
		let stream: MediaStream | undefined,
			context: AudioContext | undefined,
			processor: ScriptProcessorNode | undefined;
		let clock = 0;
		let timer = 0,
			length = 0,
			peak = 0,
			stopped = false;
		const audio = new Int16Array(limit * rate);
		const job = { stop };
		current.current = job;
		function release() {
			window.clearTimeout(timer);
			window.clearInterval(clock);
			if (processor) {
				processor.onaudioprocess = null;
				processor.disconnect();
			}
			stream?.getTracks().forEach((track) => track.stop());
			if (context && context.state !== "closed") void context.close().catch(() => {});
		}
		function reset() {
			current.current = null;
			setPhase("idle");
			setStatus("");
		}
		function stop(cancel: boolean) {
			if (current.current !== job) return;
			if (cancel) {
				release();
				reset();
				return;
			}
			if (stopped) return;
			stopped = true;
			release();
			if (!held || length < 3200 || peak < 0.002) {
				setError("No speech detected. Try again.");
				reset();
				return;
			}
			setPhase("working");
			const parts = pieces(audio.subarray(0, length));
			const remote = held.plain;
			const words: string[] = [];
			async function transcribe() {
				try {
					for (const [i, part] of parts.entries()) {
						if (current.current !== job) return;
						setStatus(parts.length > 1 ? `Transcribing ${i + 1}/${parts.length}` : "Transcribing…");
						const pcm = encode(part);
						const result = await run((ctx) => remote.transcribe({ pcm }, ctx));
						if (result.kind !== "done") throw Error("failed");
						if (result.value) words.push(result.value);
					}
					if (!words.length && current.current === job) setError("No speech detected. Try again.");
				} catch {
					if (current.current === job)
						setError(
							words.length
								? "Transcription stopped. Only part was inserted."
								: "Could not transcribe. Try again.",
						);
				} finally {
					if (current.current === job) {
						reset();
						if (words.length) {
							insert(dictationText(editor.getValue(), words.join(" ")));
							focus();
						}
					}
				}
			}
			void transcribe();
		}

		try {
			context = new AudioContext({ sampleRate: 16000 });
			const resumed = context.resume();
			stream = await navigator.mediaDevices.getUserMedia({
				audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
			});
			if (current.current !== job) {
				release();
				return;
			}
			await resumed;
			if (current.current !== job) {
				release();
				return;
			}
			const source = context.createMediaStreamSource(stream);
			let amplitude = 0;
			processor = context.createScriptProcessor(1024, 1, 1);
			processor.onaudioprocess = (e) => {
				if (stopped || current.current !== job) return;
				const data = e.inputBuffer.getChannelData(0);
				amplitude = level(data, amplitude);
				const next = amplitude;
				setBars((history) => [...history.slice(1), next]);
				for (let i = 0; i < data.length && length < audio.length; i++) {
					const x = data[i] ?? 0;
					peak = Math.max(peak, Math.abs(x));
					audio[length++] = Math.round(Math.min(1, Math.max(-1, x)) * 32767);
				}
				if (length === audio.length) stop(false);
			};
			source.connect(processor);
			processor.connect(context.destination);
			stream.getAudioTracks()[0]?.addEventListener("ended", () => stop(false));
			timer = window.setTimeout(() => stop(false), limit * 1000);
			const since = Date.now();
			function tick() {
				const seconds = Math.floor((Date.now() - since) / 1000);
				setStatus(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
			}
			tick();
			clock = window.setInterval(tick, 1000);
			setPhase("recording");
		} catch {
			release();
			if (current.current === job) {
				reset();
				setError("Cannot record. Check microphone permissions.");
			}
		}
	}
	const recording = phase === "recording";
	const working = phase === "working";
	const label = error
		? `${error} Click to retry.`
		: recording
			? `Stop and transcribe (${status}). Esc or right-click to discard.`
			: working
				? status || "Transcribing…"
				: phase === "opening"
					? "Cancel microphone request"
					: "Dictate (up to 5 minutes)";
	useEffect(() => {
		if (!error) return;
		const timeout = window.setTimeout(() => setError(""), 6000);
		return () => window.clearTimeout(timeout);
	}, [error]);
	useEffect(() => {
		if (!recording && phase !== "opening") return;
		function escape(e: KeyboardEvent) {
			if (e.key === "Escape") {
				e.preventDefault();
				e.stopPropagation();
				current.current?.stop(true);
			}
		}
		window.addEventListener("keydown", escape, true);
		return () => window.removeEventListener("keydown", escape, true);
	}, [recording, phase]);
	return (
		<IconButton
			density="default"
			hierarchy="tertiary"
			semantic={recording || error ? "negative" : "information"}
			type="button"
			aria-label={label}
			title={recording || working ? undefined : label}
			onContextMenu={(e) => {
				if (recording) {
					e.preventDefault();
					current.current?.stop(true);
				}
			}}
			disabled={!held || working}
			onClick={() => {
				if (phase === "idle") void start();
				else current.current?.stop(!recording);
			}}
		>
			<svg
				aria-hidden="true"
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			>
				{error ? (
					<>
						<circle cx="12" cy="12" r="9" />
						<path d="M12 7v6m0 4v.1" />
					</>
				) : recording ? (
					<>
						<rect x="2" y="2" width="20" height="20" rx="4" fill="currentColor" stroke="none" />
						{bars.map((value, i) => (
							<path
								key={i}
								d={`M${6 + 3 * i} 6v12`}
								stroke="white"
								strokeWidth="1.8"
								style={{
									transformOrigin: "12px 12px",
									transform: `scaleY(${0.15 + 0.85 * value})`,
									transition: "transform 60ms linear",
								}}
							/>
						))}
					</>
				) : working ? (
					<path d="M12 3a9 9 0 1 1-9 9">
						<animateTransform
							attributeName="transform"
							type="rotate"
							from="0 12 12"
							to="360 12 12"
							dur="1s"
							repeatCount="indefinite"
						/>
					</path>
				) : phase === "opening" ? (
					<path d="M6 6l12 12M18 6L6 18" />
				) : (
					<>
						<rect x="9" y="2" width="6" height="13" rx="3" />
						<path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6" />
					</>
				)}
			</svg>
		</IconButton>
	);
}
