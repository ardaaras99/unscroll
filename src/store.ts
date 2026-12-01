import {
	mkdir,
	readdir,
	readFile,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import type { PostKind } from "./fetchPost";
import type { Platform } from "./link";
import type { Notes } from "./notes";
import type { Word } from "./transcribe";
import type { Shot } from "./video";

export type PostState = "waiting" | "decoding" | "ready" | "failed";

export type Post = {
	id: string;
	platform: Platform;
	code: string;
	url: string;
	savedAt: string;
	state: PostState;
	step: string | null;
	failure: string | null;
	kind: PostKind | null;
	owner: string | null;
	caption: string | null;
	durationSeconds: number | null;
	plays: number | null;
	likes: number | null;
	comments: number | null;
	music: string | null;
	hasVideo: boolean;
	transcript: string | null;
	language: string | null;
	words: Word[];
	shots: Shot[];
	notes: Notes | null;
};

export const POST_ID = /^(instagram|tiktok|youtube)-[A-Za-z0-9_-]+$/;

const POSTS_DIR = join(resolve(process.env.DATA_DIR ?? "data"), "posts");

export const folderOf = (id: string): string => {
	if (!POST_ID.test(id)) throw new Error(`Not a post id: ${id}`);
	return join(POSTS_DIR, id);
};

export async function readPost(id: string): Promise<Post | null> {
	if (!POST_ID.test(id)) return null;
	const saved = await readFile(join(folderOf(id), "post.json"), "utf8").catch(
		() => null,
	);
	return saved ? (JSON.parse(saved) as Post) : null;
}

export async function writePost(post: Post): Promise<void> {
	const folder = folderOf(post.id);
	await mkdir(folder, { recursive: true });
	const path = join(folder, "post.json");
	await writeFile(`${path}.tmp`, JSON.stringify(post, null, 2));
	await rename(`${path}.tmp`, path);
}

export async function listPosts(): Promise<Post[]> {
	const ids = await readdir(POSTS_DIR).catch(() => []);
	const posts = await Promise.all(ids.map(readPost));
	return posts
		.filter((post): post is Post => post !== null)
		.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function deletePost(id: string): Promise<void> {
	await rm(folderOf(id), { recursive: true, force: true });
}
