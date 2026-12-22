export const rate = 16000;
export const limit = 300;
// Keep each request below 600 KiB including base64. Prefer the quietest
// 100 ms near the end, leaving at least two seconds for the final piece.
export function pieces(audio: Int16Array) {
	const parts: Int16Array[] = [];
	let start = 0;
	while (audio.length - start > 14 * rate) {
		const last = Math.min(start + 14 * rate, audio.length - 2 * rate);
		let cut = last,
			best = Infinity;
		for (let i = last; i >= start + 9 * rate; i -= 320) {
			let energy = 0;
			for (let j = i - 800; j < i + 800; j++) energy += Math.abs(audio[j] ?? 0);
			if (energy < best) {
				cut = i;
				best = energy;
			}
		}
		parts.push(audio.subarray(start, cut));
		start = cut;
	}
	parts.push(audio.subarray(start));
	return parts;
}
export function encode(samples: Int16Array) {
	const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
	let binary = "";
	for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
	return btoa(binary);
}

export function dictationText(draft: readonly unknown[], text: string) {
	return draft.some((segment) => typeof segment === "string" && segment.includes("[Dictated]"))
		? text
		: `[Dictated] ${text}`;
}

// Map block RMS from -58 to -14 dBFS. Fast attack and slower release.
export function level(block: Float32Array, previous: number) {
	let energy = 0;
	for (const sample of block) energy += sample * sample;
	const db = 10 * Math.log10(energy / Math.max(1, block.length));
	const target = Math.min(1, Math.max(0, (db + 58) / 44));
	return Math.max(target, previous * 0.72);
}
