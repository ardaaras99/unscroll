import { expect, test } from "bun:test";
import { shotsOf } from "../src/video";

test("a cut needs a high scene score and a shot of at least 0.4 s", () => {
	const scores = [
		{ time: 0.2, score: 0.5 },
		{ time: 1.0, score: 0.05 },
		{ time: 2.0, score: 0.3 },
		{ time: 2.1, score: 0.9 },
		{ time: 4.0, score: 0.2 },
	];
	expect(shotsOf(scores, 5)).toEqual([
		{ index: 0, start: 0, end: 2 },
		{ index: 1, start: 2, end: 4 },
		{ index: 2, start: 4, end: 5 },
	]);
});

test("a cut too close to the end joins its sliver to the shot before", () => {
	const scores = [
		{ time: 6, score: 0.4 },
		{ time: 17.05, score: 0.9 },
	];
	expect(shotsOf(scores, 17.09)).toEqual([
		{ index: 0, start: 0, end: 6 },
		{ index: 1, start: 6, end: 17.09 },
	]);
});

test("a video with no cut is one shot", () => {
	expect(shotsOf([], 3.5)).toEqual([{ index: 0, start: 0, end: 3.5 }]);
});
