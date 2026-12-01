/** @jsxImportSource hono/jsx */
import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import { clock } from "./decode";
import { KEYS, keyOf } from "./keys";
import type { Post } from "./store";
import { STYLES } from "./styles";

const PLATFORM_NAMES: Record<Post["platform"], string> = {
	instagram: "Instagram",
	tiktok: "TikTok",
	youtube: "YouTube",
};

const isBusy = (post: Post) =>
	post.state === "waiting" || post.state === "decoding";

function Layout(props: { title: string; refresh?: boolean; children: Child }) {
	return (
		<html lang="en">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				{props.refresh && <meta http-equiv="refresh" content="3" />}
				<title>{props.title}</title>
				<style>{raw(STYLES)}</style>
			</head>
			<body>
				<header class="bar">
					<a class="brand" href="/">
						unscroll
					</a>
					<a href="/keys">Keys</a>
				</header>
				<main>{props.children}</main>
			</body>
		</html>
	);
}

function StateLine({ post }: { post: Post }) {
	if (post.state === "ready") return <span class="state ready">Ready</span>;
	if (post.state === "failed")
		return <span class="state failed">Failed: {post.failure}</span>;
	if (post.state === "waiting") return <span class="state busy">Waiting</span>;
	return <span class="state busy">{post.step ?? "Decoding"}…</span>;
}

function KeysForm({ intro }: { intro: string }) {
	return (
		<section class="card narrow">
			<h1>{intro}</h1>
			<p class="muted">
				Each service has its own key. They stay on this computer, in the{" "}
				<code>.env</code> file beside the code.
			</p>
			<form method="post" action="/keys" class="stack">
				{KEYS.map((key) => (
					<label class="field">
						<span class="field-head">
							<strong>{key.service}</strong>
							<span class={keyOf(key.name) ? "state ready" : "state failed"}>
								{keyOf(key.name) ? "Saved" : "Missing"}
							</span>
						</span>
						<span class="muted">
							{key.job}{" "}
							<a href={key.getAt} target="_blank" rel="noreferrer">
								Get a key
							</a>
						</span>
						<input
							type="password"
							name={key.name}
							autocomplete="off"
							placeholder={
								keyOf(key.name)
									? "Saved. Paste a new one to replace it."
									: key.name
							}
						/>
					</label>
				))}
				<button type="submit">Save the keys</button>
			</form>
		</section>
	);
}

export function KeysPage() {
	return (
		<Layout title="Keys · unscroll">
			<KeysForm intro="Your keys" />
		</Layout>
	);
}

export function HomePage(props: {
	posts: Post[];
	missingKeys: number;
	error?: string;
}) {
	if (props.missingKeys > 0)
		return (
			<Layout title="unscroll">
				<KeysForm intro="Add your keys to start" />
			</Layout>
		);
	return (
		<Layout title="unscroll" refresh={props.posts.some(isBusy)}>
			<section class="card">
				<h1>Turn a post into notes you can act on</h1>
				<form method="post" action="/posts" class="paste">
					<input
						name="url"
						type="url"
						required
						autofocus
						placeholder="Paste an Instagram, TikTok or YouTube link"
					/>
					<button type="submit">Unscroll</button>
				</form>
				{props.error && <p class="error">{props.error}</p>}
			</section>
			{props.posts.length === 0 ? (
				<p class="muted empty">
					Nothing yet. Paste a link above, or send one from your phone.
				</p>
			) : (
				<ul class="grid">
					{props.posts.map((post) => (
						<li>
							<a class="tile" href={`/posts/${post.id}`}>
								<Poster post={post} />
								<span class="tile-text">
									<strong>
										{post.notes?.title ??
											post.caption?.slice(0, 80) ??
											post.url}
									</strong>
									<span class="muted">
										{post.owner ?? PLATFORM_NAMES[post.platform]}
									</span>
									<StateLine post={post} />
								</span>
							</a>
						</li>
					))}
				</ul>
			)}
		</Layout>
	);
}

function Poster({ post }: { post: Post }) {
	return post.shots.length > 0 ? (
		<img class="poster" src={`/media/${post.id}/poster.jpg`} alt="" />
	) : (
		<span class="poster blank">{PLATFORM_NAMES[post.platform]}</span>
	);
}

function List({ items, empty }: { items: string[]; empty: string }) {
	return items.length > 0 ? (
		<ul class="list">
			{items.map((item) => (
				<li>{item}</li>
			))}
		</ul>
	) : (
		<p class="muted">{empty}</p>
	);
}

export function PostPage({ post }: { post: Post }) {
	const notes = post.notes;
	return (
		<Layout
			title={`${notes?.title ?? "Post"} · unscroll`}
			refresh={isBusy(post)}
		>
			<a class="back" href="/">
				← All posts
			</a>
			<section class="post-head">
				<div>
					<h1>{notes?.title ?? post.caption?.slice(0, 80) ?? "Post"}</h1>
					<p class="muted">
						{post.owner && <>{post.owner} · </>}
						<a href={post.url} target="_blank" rel="noreferrer">
							Open on {PLATFORM_NAMES[post.platform]}
						</a>
						{post.state === "ready" && (
							<>
								{" · "}
								<a href={`/media/${post.id}/notes.md`}>notes.md</a>
							</>
						)}
					</p>
					<StateLine post={post} />
				</div>
				<div class="actions">
					<form method="post" action={`/posts/${post.id}/decode`}>
						<button class="quiet" type="submit" disabled={isBusy(post)}>
							Decode again
						</button>
					</form>
					<form
						method="post"
						action={`/posts/${post.id}/delete`}
						onsubmit="return confirm('Delete this post and its files?')"
					>
						<button class="quiet danger" type="submit">
							Delete
						</button>
					</form>
				</div>
			</section>

			<div class="split">
				<div class="media">
					{post.hasVideo ? (
						<video
							controls
							playsinline
							preload="metadata"
							poster={`/media/${post.id}/poster.jpg`}
							src={`/media/${post.id}/video.mp4`}
						>
							<track
								kind="captions"
								src={`/media/${post.id}/captions.vtt`}
								srclang={post.language ?? "en"}
								label="Transcript"
							/>
						</video>
					) : (
						post.shots.length > 0 && (
							<img src={`/media/${post.id}/shots/0.jpg`} alt="" />
						)
					)}
				</div>
				<div class="stack">
					{notes ? (
						<>
							<section class="card">
								<h2>Summary</h2>
								<p>{notes.summary}</p>
							</section>
							<section class="card">
								<h2>Action items</h2>
								<List
									items={notes.actions}
									empty="Nothing to do; this one is to know."
								/>
							</section>
							<section class="card">
								<h2>Key points</h2>
								<List items={notes.keyPoints} empty="None." />
							</section>
							<section class="card">
								<h2>Hook</h2>
								<p>{notes.hook}</p>
							</section>
						</>
					) : (
						<section class="card">
							<p class="muted">
								{post.state === "failed"
									? "No notes: decoding failed. Decode again to retry."
									: "The notes appear here once the post is decoded."}
							</p>
						</section>
					)}
				</div>
			</div>

			{post.shots.length > 1 && (
				<section class="card">
					<h2>
						{post.hasVideo
							? `${post.shots.length} shots`
							: `${post.shots.length} pictures`}
					</h2>
					<ol class="shots">
						{post.shots.map((shot) => (
							<li>
								<img
									src={`/media/${post.id}/shots/${shot.index}.jpg`}
									alt=""
									loading="lazy"
								/>
								{post.hasVideo && (
									<span class="muted">
										{clock(shot.start)}–{clock(shot.end)}
									</span>
								)}
							</li>
						))}
					</ol>
				</section>
			)}

			{post.caption && (
				<section class="card">
					<h2>Caption</h2>
					<p class="prose">{post.caption}</p>
				</section>
			)}

			{post.transcript && (
				<section class="card">
					<h2>Transcript</h2>
					<p class="prose">{post.transcript}</p>
				</section>
			)}
		</Layout>
	);
}
