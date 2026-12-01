# unscroll

A local web app: a link to an Instagram, TikTok or YouTube post goes in; the post's video,
transcript, shots and notes come out, as files under `data/posts/<platform>-<code>/`.

- `src/index.tsx`: the routes and the server. `src/pages.tsx` and `src/styles.ts`: every screen.
- `src/decode.ts`: the steps a post goes through, one post at a time, its state in `post.json`.
- `src/fetchPost.ts` (Apify), `src/transcribe.ts` (Deepgram), `src/notes.ts` (Claude),
  `src/video.ts` (ffmpeg): one outside service or tool each.
- `src/keys.ts`: the three keys, read from the environment and saved to `.env` by the Keys page.

There is no database and no build step; Bun runs the TypeScript as it is. Pages are rendered on the
server with Hono's JSX; a page with a post in progress reloads itself every three seconds.

Check a change with `bun run check` (types and lint) and `bun test`.
