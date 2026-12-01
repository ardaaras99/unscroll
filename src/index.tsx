/** @jsxImportSource hono/jsx */
import { join } from "node:path";
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { decodeAgain, resumeUnfinished, saveLink } from "./decode";
import { KEYS, type KeyName, missingKeys, saveKeys } from "./keys";
import { HomePage, KeysPage, PostPage } from "./pages";
import { deletePost, folderOf, listPosts, readPost } from "./store";

const HOST = process.env.HOST ?? "127.0.0.1";
const PORT = Number(process.env.PORT ?? 4545);
const PASSWORD = process.env.UNSCROLL_PASSWORD;
const MEDIA_FILE =
	/^(poster\.jpg|video\.mp4|captions\.vtt|notes\.md|shots\/\d+\.jpg)$/;

const app = new Hono();

if (PASSWORD) app.use(basicAuth({ username: "unscroll", password: PASSWORD }));

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

app.get("/", async (c) =>
	c.html(
		<HomePage
			posts={await listPosts()}
			missingKeys={missingKeys().length}
			error={c.req.query("error")}
		/>,
	),
);

app.get("/keys", (c) => c.html(<KeysPage />));

app.post("/keys", async (c) => {
	const form = await c.req.parseBody();
	await saveKeys(
		Object.fromEntries(
			KEYS.map(({ name }) => [name, String(form[name] ?? "")]),
		) as Record<KeyName, string>,
	);
	return c.redirect("/");
});

app.post("/posts", async (c) => {
	const form = await c.req.parseBody();
	try {
		const post = await saveLink(String(form.url ?? ""));
		return c.redirect(`/posts/${post.id}`);
	} catch (error) {
		return c.redirect(`/?error=${encodeURIComponent(messageOf(error))}`);
	}
});

app.post("/api/posts", async (c) => {
	const body = await c.req
		.json<{ url?: unknown }>()
		.catch(() => ({}) as { url?: unknown });
	try {
		const post = await saveLink(String(body.url ?? ""));
		return c.json({ id: post.id, state: post.state }, 202);
	} catch (error) {
		return c.json({ error: messageOf(error) }, 400);
	}
});

app.get("/posts/:id", async (c) => {
	const post = await readPost(c.req.param("id"));
	return post ? c.html(<PostPage post={post} />) : c.notFound();
});

app.post("/posts/:id/decode", async (c) => {
	const post = await readPost(c.req.param("id"));
	if (!post) return c.notFound();
	if (post.state !== "waiting" && post.state !== "decoding")
		await decodeAgain(post);
	return c.redirect(`/posts/${post.id}`);
});

app.post("/posts/:id/delete", async (c) => {
	const post = await readPost(c.req.param("id"));
	if (post) await deletePost(post.id);
	return c.redirect("/");
});

app.get("/media/:id/:file{.+}", async (c) => {
	const post = await readPost(c.req.param("id"));
	const name = c.req.param("file");
	if (!post || !MEDIA_FILE.test(name)) return c.notFound();
	const file = Bun.file(join(folderOf(post.id), name));
	if (!(await file.exists())) return c.notFound();
	return new Response(file, {
		headers: name.endsWith(".md")
			? { "Content-Type": "text/markdown; charset=utf-8" }
			: {},
	});
});

const server = Bun.serve({ hostname: HOST, port: PORT, fetch: app.fetch });
const address = `http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${server.port}`;
console.log(`unscroll is running at ${address}`);
await resumeUnfinished();

if (!process.env.NO_OPEN) {
	const opener =
		process.platform === "darwin"
			? ["open", address]
			: process.platform === "win32"
				? ["cmd", "/c", "start", address]
				: ["xdg-open", address];
	try {
		Bun.spawn(opener, { stdout: "ignore", stderr: "ignore" });
	} catch {}
}
