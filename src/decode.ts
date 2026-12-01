import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { download, FETCH_POST } from "./fetchPost";
import { missingKeys } from "./keys";
import { readLink } from "./link";
import { writeNotes } from "./notes";
import { folderOf, listPosts, type Post, readPost, writePost } from "./store";
import { transcribe, type Word } from "./transcribe";
import {
	ffmpeg,
	frame,
	frameJpeg,
	probe,
	type Shot,
	sceneScores,
	shotsOf,
} from "./video";

const FRAME_WIDTH = 720;
const PICTURE_WIDTH = 1440;
const POSTER_AT = 0.5;
const FRAMES_FOR_NOTES = 8;
const NOTES_FRAME_WIDTH = 512;

const queue: string[] = [];
let running = false;

export async function saveLink(link: string): Promise<Post> {
	const read = await readLink(link);
	if (!read)
		throw new Error(
			"This is not a link to an Instagram, TikTok or YouTube post",
		);
	const id = `${read.platform}-${read.code}`;
	const existing = await readPost(id);
	if (existing && existing.state !== "failed") return existing;
	const post: Post = {
		id,
		...read,
		savedAt: existing?.savedAt ?? new Date().toISOString(),
		state: "waiting",
		step: null,
		failure: null,
		kind: null,
		owner: null,
		caption: null,
		durationSeconds: null,
		plays: null,
		likes: null,
		comments: null,
		music: null,
		hasVideo: false,
		transcript: null,
		language: null,
		words: [],
		shots: [],
		notes: null,
	};
	await writePost(post);
	enqueue(id);
	return post;
}

export async function decodeAgain(post: Post): Promise<void> {
	await writePost({ ...post, state: "waiting", step: null, failure: null });
	enqueue(post.id);
}

export async function resumeUnfinished(): Promise<void> {
	for (const post of await listPosts())
		if (post.state === "waiting" || post.state === "decoding") enqueue(post.id);
}

function enqueue(id: string): void {
	if (!queue.includes(id)) queue.push(id);
	void drain();
}

async function drain(): Promise<void> {
	if (running) return;
	running = true;
	try {
		for (let id = queue.shift(); id; id = queue.shift()) await decode(id);
	} finally {
		running = false;
	}
}

async function decode(id: string): Promise<void> {
	const post = await readPost(id);
	if (!post) return;
	const folder = folderOf(id);
	const set = async (change: Partial<Post>) => {
		Object.assign(post, change);
		if (await readPost(id)) await writePost(post);
	};
	try {
		const missing = missingKeys();
		if (missing.length > 0)
			throw new Error(
				`Add your ${missing.map((key) => key.service).join(", ")} key first`,
			);
		await set({ state: "decoding", step: "Fetching the post", failure: null });
		const fetched = await FETCH_POST[post.platform](post.url);
		const { videoUrl, imageUrls, ...facts } = fetched;
		await set(facts);
		await rm(join(folder, "shots"), { recursive: true, force: true });
		await mkdir(join(folder, "shots"), { recursive: true });

		let framesForNotes: Buffer[] = [];
		if (!videoUrl) {
			if (imageUrls.length === 0)
				throw new Error("The post has neither a video nor a picture");
			await set({ step: "Saving the pictures" });
			const shots: Shot[] = [];
			for (const [index, link] of imageUrls.entries()) {
				const picture = join(folder, `picture-${index}`);
				await download(link, picture);
				await frame(picture, 0, shotPath(folder, index), PICTURE_WIDTH);
				if (index === 0)
					await frame(picture, 0, join(folder, "poster.jpg"), FRAME_WIDTH);
				await rm(picture, { force: true });
				shots.push({ index, start: 0, end: 0 });
			}
			await set({
				hasVideo: false,
				transcript: "",
				language: null,
				words: [],
				shots,
			});
			framesForNotes = await Promise.all(
				evenlyPicked(shots, FRAMES_FOR_NOTES).map((shot) =>
					readFile(shotPath(folder, shot.index)),
				),
			);
		} else {
			await set({ step: "Downloading the video" });
			const video = join(folder, "video.mp4");
			await download(videoUrl, video);
			const { seconds, hasAudio } = await probe(video);
			await set({ hasVideo: true });

			await set({ step: "Listening" });
			if (hasAudio) {
				const wav = join(folder, "audio.wav");
				await ffmpeg(["-i", video, "-vn", "-ac", "1", "-ar", "16000", wav]);
				const heard = await transcribe(wav).finally(() =>
					rm(wav, { force: true }),
				);
				await set(heard);
			} else await set({ transcript: "", language: null, words: [] });
			await writeFile(join(folder, "captions.vtt"), captionsOf(post.words));

			await set({ step: "Cutting into shots" });
			const scores = await sceneScores(video);
			const pictureEnds = scores.at(-1)?.time ?? seconds;
			const shots = shotsOf(scores, pictureEnds);
			for (const shot of shots)
				await frame(
					video,
					shot.start + (shot.end - shot.start) / 2,
					shotPath(folder, shot.index),
					FRAME_WIDTH,
				);
			await frame(
				video,
				Math.min(POSTER_AT, pictureEnds / 2),
				join(folder, "poster.jpg"),
				FRAME_WIDTH,
			);
			await set({ shots, durationSeconds: post.durationSeconds ?? seconds });
			const sampled = await Promise.all(
				Array.from({ length: FRAMES_FOR_NOTES }, (_, at) =>
					frameJpeg(
						video,
						(pictureEnds * (at + 0.5)) / FRAMES_FOR_NOTES,
						NOTES_FRAME_WIDTH,
					),
				),
			);
			framesForNotes = sampled.filter((jpeg): jpeg is Buffer => jpeg !== null);
		}

		await set({ step: "Writing the notes" });
		const notes = await writeNotes({
			owner: post.owner,
			caption: post.caption,
			transcript: post.transcript ?? "",
			frames: framesForNotes,
		});
		await set({ notes });
		await writeFile(join(folder, "notes.md"), markdownOf(post));
		await set({ state: "ready", step: null });
	} catch (error) {
		console.error(`[unscroll] ${id} failed:`, error);
		await set({ state: "failed", step: null, failure: firstLineOf(error) });
	}
}

const shotPath = (folder: string, index: number) =>
	join(folder, "shots", `${index}.jpg`);

function evenlyPicked<T>(items: readonly T[], most: number): T[] {
	if (items.length <= most) return [...items];
	return Array.from(
		{ length: most },
		(_, at) => items[Math.floor((at * items.length) / most)] as T,
	);
}

const CAPTION_WORDS = 7;

const cueTime = (seconds: number) =>
	new Date(seconds * 1000).toISOString().slice(11, 23);

export function captionsOf(words: readonly Word[]): string {
	const cues: string[] = [];
	for (let at = 0; at < words.length; at += CAPTION_WORDS) {
		const line = words.slice(at, at + CAPTION_WORDS);
		const first = line[0];
		const last = line[line.length - 1];
		if (first && last)
			cues.push(
				`${cueTime(first.start)} --> ${cueTime(last.end)}\n${line.map((word) => word.text).join(" ")}`,
			);
	}
	return ["WEBVTT", ...cues].join("\n\n").concat("\n");
}

export const clock = (seconds: number): string =>
	`${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function markdownOf(post: Post): string {
	const notes = post.notes;
	if (!notes) return "";
	const list = (items: string[], mark: string) =>
		items.length > 0 ? items.map((item) => `${mark}${item}`).join("\n") : "—";
	return [
		`# ${notes.title}`,
		`${post.url}${post.owner ? ` · ${post.owner}` : ""}`,
		`## Summary\n\n${notes.summary}`,
		`## Action items\n\n${list(notes.actions, "- [ ] ")}`,
		`## Key points\n\n${list(notes.keyPoints, "- ")}`,
		`## Hook\n\n> ${notes.hook}`,
		post.caption ? `## Caption\n\n${post.caption}` : null,
		post.transcript ? `## Transcript\n\n${post.transcript}` : null,
		post.hasVideo && post.shots.length > 1
			? `## Shots\n\n${post.shots.map((shot) => `${shot.index + 1}. ${clock(shot.start)}–${clock(shot.end)} ![](shots/${shot.index}.jpg)`).join("\n")}`
			: null,
	]
		.filter(Boolean)
		.join("\n\n")
		.concat("\n");
}

const firstLineOf = (error: unknown): string =>
	(error instanceof Error ? error.message : String(error))
		.split("\n")[0]
		?.slice(0, 300) ?? "";
