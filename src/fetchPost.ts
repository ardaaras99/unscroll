import { keyOf } from "./keys";
import type { Platform } from "./link";

export type PostKind = "video" | "photo" | "carousel";

export type FetchedPost = {
	kind: PostKind;
	owner: string | null;
	caption: string | null;
	durationSeconds: number | null;
	plays: number | null;
	likes: number | null;
	comments: number | null;
	music: string | null;
	videoUrl: string | null;
	imageUrls: string[];
};

type Item = Record<string, unknown>;

const text = (value: unknown): string | null =>
	typeof value === "string" && value.trim() ? value : null;
const count = (value: unknown): number | null =>
	typeof value === "number" && Number.isFinite(value) ? value : null;
const record = (value: unknown): Item =>
	value && typeof value === "object" ? (value as Item) : {};
const songOf = (artist: unknown, song: unknown): string | null =>
	text(artist) && text(song) ? `${artist} – ${song}` : null;

const RUN_LIMIT_SECONDS = 900;
const FINISHED = ["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"];

async function apify(path: string, init: RequestInit = {}): Promise<Item> {
	const response = await fetch(`https://api.apify.com/v2${path}`, {
		...init,
		headers: {
			Authorization: `Bearer ${keyOf("APIFY_TOKEN")}`,
			"Content-Type": "application/json",
		},
		signal: AbortSignal.timeout(90_000),
	});
	const body = await response.text();
	if (!response.ok) {
		const reason = (() => {
			try {
				return text(record(record(JSON.parse(body)).error).message);
			} catch {
				return null;
			}
		})();
		throw new Error(
			`Apify answered ${response.status}: ${reason ?? body.slice(0, 200).replace(/\s+/g, " ")}`,
		);
	}
	return JSON.parse(body) as Item;
}

async function runActor(actor: string, input: unknown): Promise<Item> {
	let run = record(
		(
			await apify(
				`/acts/${actor}/runs?timeout=${RUN_LIMIT_SECONDS}&waitForFinish=60`,
				{ method: "POST", body: JSON.stringify(input) },
			)
		).data,
	);
	while (!FINISHED.includes(String(run.status)))
		run = record((await apify(`/actor-runs/${run.id}?waitForFinish=60`)).data);
	if (run.status !== "SUCCEEDED")
		throw new Error(
			`Apify ${actor} ${String(run.status).toLowerCase()}: ${text(run.statusMessage) ?? "no reason given"}`,
		);
	const items = (await apify(
		`/datasets/${run.defaultDatasetId}/items?clean=true`,
	)) as unknown as Item[];
	const [item] = items;
	if (!item) throw new Error(`Apify ${actor} found nothing at this link`);
	const error = text(item.error) ?? text(item.errorDescription);
	if (error) throw new Error(`Apify ${actor}: ${error}`);
	return item;
}

async function fetchInstagram(url: string): Promise<FetchedPost> {
	const item = await runActor("apify~instagram-scraper", {
		directUrls: [url],
		resultsType: "posts",
		resultsLimit: 1,
	});
	const children = Array.isArray(item.childPosts)
		? item.childPosts.map(record)
		: [];
	const images = Array.isArray(item.images)
		? item.images.flatMap((image) => text(image) ?? [])
		: [];
	const slides =
		images.length > 0
			? images
			: children.flatMap((child) => text(child.displayUrl) ?? []);
	const video = text(item.videoUrl);
	const music = record(item.musicInfo);
	const kind: PostKind =
		item.type === "Sidecar" || slides.length > 1
			? "carousel"
			: video
				? "video"
				: "photo";
	const picture = text(item.displayUrl);
	return {
		kind,
		owner: text(item.ownerUsername),
		caption: text(item.caption),
		durationSeconds: count(item.videoDuration),
		plays: count(item.videoPlayCount) ?? count(item.videoViewCount),
		likes: count(item.likesCount),
		comments: count(item.commentsCount),
		music: songOf(music.artist_name, music.song_name),
		videoUrl: kind === "video" ? video : null,
		imageUrls:
			kind === "carousel"
				? slides
				: kind === "photo" && picture
					? [picture]
					: [],
	};
}

async function fetchTikTok(url: string): Promise<FetchedPost> {
	const item = await runActor("clockworks~tiktok-scraper", {
		postURLs: [url],
		resultsPerPage: 1,
		shouldDownloadVideos: true,
	});
	if (item.isSlideshow === true)
		throw new Error("A TikTok photo slideshow is not read yet");
	const author = record(item.authorMeta);
	const music = record(item.musicMeta);
	const meta = record(item.videoMeta);
	const stored = Array.isArray(item.mediaUrls)
		? item.mediaUrls.flatMap((link) => text(link) ?? [])
		: [];
	const video = text(meta.downloadAddr) ?? stored[0] ?? null;
	if (!video) throw new Error("Apify gave no video for this TikTok");
	return {
		kind: "video",
		owner: text(author.name),
		caption: text(item.text),
		durationSeconds: count(meta.duration),
		plays: count(item.playCount),
		likes: count(item.diggCount),
		comments: count(item.commentCount),
		music: songOf(music.musicAuthor, music.musicName),
		videoUrl: video,
		imageUrls: [],
	};
}

const secondsOf = (clock: unknown): number | null => {
	const parts = text(clock)?.split(":").map(Number);
	if (!parts || parts.some((part) => !Number.isFinite(part))) return null;
	return parts.reduce((total, part) => total * 60 + part, 0);
};

async function fetchYouTube(url: string): Promise<FetchedPost> {
	const [facts, file] = await Promise.all([
		runActor("streamers~youtube-scraper", {
			startUrls: [{ url }],
			maxResults: 1,
			maxResultsShorts: 0,
			maxResultStreams: 0,
		}),
		runActor("streamers~youtube-video-downloader", {
			videos: [{ url }],
			storeInKVStore: true,
			preferredQuality: "720p",
			preferredFormat: "mp4",
		}),
	]);
	const video = text(file.downloadedFileUrl);
	if (!video) throw new Error("Apify gave no video for this YouTube link");
	const title = text(facts.title);
	const description = text(facts.text);
	return {
		kind: "video",
		owner: text(facts.channelUsername) ?? text(facts.channelName),
		caption: [title, description].filter(Boolean).join("\n\n") || null,
		durationSeconds: count(file.durationSeconds) ?? secondsOf(facts.duration),
		plays: count(facts.viewCount),
		likes: count(facts.likes),
		comments: count(facts.commentsCount),
		music: null,
		videoUrl: video,
		imageUrls: [],
	};
}

export const FETCH_POST: Record<
	Platform,
	(url: string) => Promise<FetchedPost>
> = {
	instagram: fetchInstagram,
	tiktok: fetchTikTok,
	youtube: fetchYouTube,
};

export async function download(link: string, path: string): Promise<void> {
	const response = await fetch(link, {
		headers: link.startsWith("https://api.apify.com/")
			? { Authorization: `Bearer ${keyOf("APIFY_TOKEN")}` }
			: {},
		signal: AbortSignal.timeout(180_000),
	});
	if (!response.ok) throw new Error(`The download answered ${response.status}`);
	await Bun.write(path, await response.arrayBuffer());
}
