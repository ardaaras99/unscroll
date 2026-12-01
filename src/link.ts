export type Platform = "instagram" | "tiktok" | "youtube";

export type ReadLink = { platform: Platform; code: string; url: string };

const INSTAGRAM_POST =
	/instagram\.com\/(?:(?!share\/)[^/]+\/)?(reels?|p|tv)\/([A-Za-z0-9_-]+)/;
const TIKTOK_POST = /tiktok\.com\/(@[^/?#]+)\/(video|photo)\/(\d+)/;
const YOUTUBE_WATCH = /youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})/;
const YOUTUBE_SHORT_LINK = /youtu\.be\/([A-Za-z0-9_-]{11})/;
const YOUTUBE_SHORTS = /youtube\.com\/(shorts|live)\/([A-Za-z0-9_-]{11})/;
const REDIRECTING = [
	/^https:\/\/(?:www\.)?instagram\.com\/share\//,
	/^https:\/\/(?:vm|vt)\.tiktok\.com\//,
	/^https:\/\/(?:www\.)?tiktok\.com\/t\//,
];

async function linkBehindRedirects(link: string): Promise<string> {
	let current = link;
	for (let hop = 0; hop < 3; hop++) {
		if (!REDIRECTING.some((pattern) => pattern.test(current))) return current;
		try {
			const response = await fetch(current, {
				redirect: "manual",
				signal: AbortSignal.timeout(10_000),
			});
			const next = response.headers.get("location");
			if (!next) return current;
			current = new URL(next, current).toString();
		} catch {
			return current;
		}
	}
	return current;
}

export function readPlainLink(link: string): ReadLink | null {
	const instagram = link.match(INSTAGRAM_POST);
	if (instagram) {
		const [, path = "reel", code = ""] = instagram;
		const folder = path === "p" ? "p" : "reel";
		return {
			platform: "instagram",
			code,
			url: `https://www.instagram.com/${folder}/${code}/`,
		};
	}
	const tiktok = link.match(TIKTOK_POST);
	if (tiktok) {
		const [, user = "", path = "video", code = ""] = tiktok;
		return {
			platform: "tiktok",
			code,
			url: `https://www.tiktok.com/${user}/${path}/${code}`,
		};
	}
	const shorts = link.match(YOUTUBE_SHORTS);
	if (shorts) {
		const [, path = "shorts", code = ""] = shorts;
		return {
			platform: "youtube",
			code,
			url: `https://www.youtube.com/${path}/${code}`,
		};
	}
	const youtube = link.match(YOUTUBE_WATCH) ?? link.match(YOUTUBE_SHORT_LINK);
	if (youtube) {
		const [, code = ""] = youtube;
		return {
			platform: "youtube",
			code,
			url: `https://www.youtube.com/watch?v=${code}`,
		};
	}
	return null;
}

export async function readLink(link: string): Promise<ReadLink | null> {
	return readPlainLink(await linkBehindRedirects(link.trim()));
}
