import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { promisify } from "node:util";
import ffmpegStatic from "ffmpeg-static";

const run = promisify(execFile);
const FFMPEG = ffmpegStatic ?? "ffmpeg";

const CUT_SCORE = 0.12;
const MIN_SHOT_SECONDS = 0.4;

export type Shot = { index: number; start: number; end: number };

export async function ffmpeg(args: string[]): Promise<string> {
	const { stdout } = await run(
		FFMPEG,
		["-hide_banner", "-nostats", "-loglevel", "error", "-y", ...args],
		{ maxBuffer: 64 * 1024 * 1024 },
	);
	return stdout;
}

export async function probe(
	video: string,
): Promise<{ seconds: number; hasAudio: boolean }> {
	const printed = await run(FFMPEG, ["-hide_banner", "-i", video]).then(
		({ stderr }) => stderr,
		(error: { stderr?: string }) => error.stderr ?? "",
	);
	const length = printed.match(/Duration: (\d+):(\d+):([\d.]+)/);
	if (!length) throw new Error("ffmpeg could not read the video's length");
	const [, hours = "0", minutes = "0", seconds = "0"] = length;
	return {
		seconds: Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds),
		hasAudio: /Stream #.*Audio:/.test(printed),
	};
}

export async function sceneScores(
	video: string,
): Promise<{ time: number; score: number }[]> {
	const printed = await ffmpeg([
		"-i",
		video,
		"-an",
		"-vf",
		"select='gte(scene,0)',metadata=print:key=lavfi.scene_score:file=-",
		"-f",
		"null",
		"-",
	]);
	const scores: { time: number; score: number }[] = [];
	let time: number | null = null;
	for (const line of printed.split("\n")) {
		const frame = line.match(/pts_time:([\d.]+)/);
		if (frame) time = Number(frame[1]);
		const score = line.match(/lavfi\.scene_score=([\d.]+)/);
		if (score && time !== null) scores.push({ time, score: Number(score[1]) });
	}
	return scores;
}

export function shotsOf(
	scores: readonly { time: number; score: number }[],
	duration: number,
): Shot[] {
	const shots: Shot[] = [];
	let start = 0;
	for (const { time, score } of scores) {
		if (score > CUT_SCORE && time - start >= MIN_SHOT_SECONDS) {
			shots.push({ index: shots.length, start, end: time });
			start = time;
		}
	}
	const last = shots.at(-1);
	if (last && duration - start < MIN_SHOT_SECONDS) last.end = duration;
	else if (duration > start)
		shots.push({ index: shots.length, start, end: duration });
	return shots;
}

export async function frame(
	source: string,
	at: number,
	path: string,
	width: number,
): Promise<void> {
	await rm(path, { force: true });
	await ffmpeg([
		"-ss",
		at.toFixed(3),
		"-i",
		source,
		"-frames:v",
		"1",
		"-vf",
		`scale='min(${width},iw)':-2`,
		"-q:v",
		"3",
		path,
	]);
	if (!(await Bun.file(path).exists()))
		throw new Error(`ffmpeg found no frame at ${at.toFixed(2)} s`);
}

export async function frameJpeg(
	source: string,
	at: number,
	width: number,
): Promise<Buffer | null> {
	const { stdout } = await run(
		FFMPEG,
		[
			"-hide_banner",
			"-loglevel",
			"error",
			"-ss",
			at.toFixed(3),
			"-i",
			source,
			"-frames:v",
			"1",
			"-vf",
			`scale='min(${width},iw)':-2`,
			"-q:v",
			"4",
			"-f",
			"image2pipe",
			"-c:v",
			"mjpeg",
			"-",
		],
		{ encoding: "buffer", maxBuffer: 16 * 1024 * 1024 },
	);
	return stdout.length > 0 ? stdout : null;
}
