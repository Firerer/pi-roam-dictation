import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
const integration =
	existsSync(join(homedir(), ".t3/userdata/speech/models/Qwen3-ASR-0.6B-Q8_0.gguf")) &&
	existsSync("/usr/share/sounds/alsa/Front_Center.wav")
		? test
		: test.skip;
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { recognize } from "../engine.ts";
integration("local Qwen recognizes a system speech sample", async () => {
	const pcm = execFileSync("ffmpeg", [
		"-loglevel",
		"error",
		"-i",
		"/usr/share/sounds/alsa/Front_Center.wav",
		"-ac",
		"1",
		"-ar",
		"16000",
		"-f",
		"s16le",
		"-",
	]);
	assert.match(await recognize(pcm.toString("base64")), /front,? cent(er|re)/i);
});
integration("long dictation retains repeated words", async () => {
	const bytes = execFileSync("ffmpeg", [
		"-loglevel",
		"error",
		"-stream_loop",
		"-1",
		"-i",
		"/usr/share/sounds/alsa/Front_Center.wav",
		"-t",
		"30",
		"-ac",
		"1",
		"-ar",
		"16000",
		"-f",
		"s16le",
		"-",
	]);
	const result = await recognize(bytes.toString("base64"));
	assert.ok((result.match(/front/gi) ?? []).length >= 15, result);
});
import { pieces, encode, rate, limit } from "../audio.ts";
test("full five minutes split at pauses with no loss or duplication", () => {
	const input = new Int16Array(limit * rate).fill(4000);
	input.fill(0, 11 * rate, 11 * rate + 3200);
	const parts = pieces(input);
	assert.ok(parts[0]!.length > 11 * rate && parts[0]!.length < 11.2 * rate);
	let offset = 0;
	for (const part of parts) {
		assert.equal(part.byteOffset, offset);
		assert.ok(part.length <= 14 * rate);
		offset += part.byteLength;
	}
	assert.equal(offset, input.byteLength);
});
integration("60 seconds via browser encoding and local recognizer", async () => {
	const pcm = execFileSync(
		"ffmpeg",
		[
			"-loglevel",
			"error",
			"-stream_loop",
			"-1",
			"-i",
			"/usr/share/sounds/alsa/Front_Center.wav",
			"-t",
			"60",
			"-ac",
			"1",
			"-ar",
			"16000",
			"-f",
			"s16le",
			"-",
		],
		{ maxBuffer: 2000000 },
	);
	const results = [];
	for (const part of pieces(new Int16Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 2))) {
		const text = await recognize(encode(part));
		results.push(text);
	}
	assert.ok((results.join(" ").match(/front/gi) ?? []).length >= 32);
});
