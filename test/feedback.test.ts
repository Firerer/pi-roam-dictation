import { test } from "node:test";
import assert from "node:assert/strict";
import { dictationText, level } from "../audio.ts";
test("one marker per draft, including mixed language and chips", () => {
	const first = dictationText([], "Nice.");
	assert.equal(first, "[Dictated] Nice.");
	assert.equal(dictationText([{ id: "file" }, first], "你好"), "你好");
	assert.equal(dictationText(["Typed text"], "Next"), "[Dictated] Next");
	assert.equal(dictationText([], "New draft"), "[Dictated] New draft");
});
test("meter follows input, falls back to silence", () => {
	const block = new Float32Array(1024);
	assert.equal(level(block, 0), 0);
	const quiet = level(block.fill(0.008), 0);
	const loud = level(block.fill(0.16), quiet);
	assert.ok(quiet > 0 && loud > quiet && loud <= 1);
	let decay = loud;
	block.fill(0);
	for (let i = 0; i < 16; i++) decay = level(block, decay);
	assert.ok(decay < 0.01);
});
