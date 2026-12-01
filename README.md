# unscroll

You save a reel while scrolling and never open it again. unscroll turns it into something you can
use: paste an Instagram, TikTok or YouTube link, and you get back

- **notes you can act on**: a summary, action items, key points and the hook that grabbed you,
- **the transcript**, with captions on the video,
- **the shots**: the video cut where the scene changes, one frame per shot, with its time,
- **a `notes.md`** per post, ready for Obsidian or any notes app.

It runs on your computer. Your posts, videos and keys stay in this folder.

## Start

You need [Bun](https://bun.sh) (`curl -fsSL https://bun.sh/install | bash`).

```bash
git clone https://github.com/ardaaras99/unscroll.git
cd unscroll
bun install
bun start
```

Your browser opens at `http://127.0.0.1:4545`. The first screen asks for three keys, each with a link
to where you get it:

| Key                                                      | What it does                           |
| -------------------------------------------------------- | -------------------------------------- |
| [Apify](https://console.apify.com/settings/integrations) | Fetches the post and its video.        |
| [Deepgram](https://console.deepgram.com/)                | Turns the voice into text.             |
| [Anthropic](https://console.anthropic.com/settings/keys) | Writes the notes and the action items. |

They are saved to `.env` in this folder. ffmpeg comes with `bun install`; there is nothing else to
set up.

## How it works

Paste a link and the post goes through five steps, one post at a time, its state shown in words on
the page:

1. **Fetching the post**: an [Apify](https://apify.com) actor reads the post: who posted it, the
   caption, the counts and a link to the video (`src/fetchPost.ts`).
2. **Downloading the video** into `data/posts/<platform>-<code>/`.
3. **Listening**: the voice goes to Deepgram's `nova-3`, which detects the language and returns
   every word with its time (`src/transcribe.ts`).
4. **Cutting into shots**: ffmpeg scores every frame for a scene change; a cut is a score above
   0.12 once the shot has lasted 0.4 s (`src/video.ts`).
5. **Writing the notes**: Claude reads up to eight shot frames, the caption and the transcript and
   writes the notes (`src/notes.ts`).

Each post is a folder of plain files: `post.json`, `video.mp4`, `captions.vtt`, `poster.jpg`,
`shots/*.jpg` and `notes.md`. There is no database: delete a folder and the post is gone.

## Make it yours

It is a small codebase on purpose. Some places to start:

- **What the notes say**: the prompt and the schema are at the top of `src/notes.ts`.
- **Where the notes go**: `markdownOf` in `src/decode.ts` writes `notes.md`; point it at your
  Obsidian vault, or post it to Notion.
- **How cuts are found**: `CUT_SCORE` and `MIN_SHOT_SECONDS` in `src/video.ts`.
- **The look**: `src/styles.ts` and `src/pages.tsx`.

```bash
bun dev          # restarts on every change
bun test         # the link reader and the cut finder
bun run check    # types and lint
```

## Send links from your phone

The app takes a link as JSON too:

```bash
curl -X POST http://127.0.0.1:4545/api/posts \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://www.instagram.com/reel/..."}'
```

An iOS Shortcut can do the same from the share sheet: **Receive URLs from Share Sheet** → **Get
Contents of URL** (method POST, JSON body with `url` set to the Shortcut Input) → **Show
Notification**. Your phone has to reach the computer: run the app with `HOST=0.0.0.0` and use the
computer's address on the same Wi-Fi, or put both on [Tailscale](https://tailscale.com).

## Run it on a server

If you have a server, Docker runs the same app. Write `.env` beside the code first:

```bash
APIFY_TOKEN=...
DEEPGRAM_API_KEY=...
ANTHROPIC_API_KEY=...
UNSCROLL_PASSWORD=...
```

```bash
docker compose up -d --build
```

With `UNSCROLL_PASSWORD` set, every page and the API ask for the user `unscroll` and that password
(the Shortcut sends it as Basic auth); set it on any server. Posts are kept in `./data`. In Docker
the keys come from `.env`; a key saved on the Keys page lasts only until the container restarts.

| Variable            | Default     |                                                |
| ------------------- | ----------- | ---------------------------------------------- |
| `HOST`              | `127.0.0.1` | `0.0.0.0` to reach it from other devices.      |
| `PORT`              | `4545`      |                                                |
| `DATA_DIR`          | `./data`    | Where the posts are kept.                      |
| `UNSCROLL_PASSWORD` | none        | Turns on the password.                         |
| `NO_OPEN`           | none        | Set to stop the browser from opening at start. |

## Costs and terms

Each service bills your own account. Apify's actors charge per post, at the free plan's prices
they list: $0.0027 for an Instagram post, about $0.006 for a TikTok, and for YouTube $0.004 plus
$0.006 for every MB of video it downloads. Deepgram bills per minute of audio, and Claude per token
for one call with eight small frames.

Fetching posts from Instagram, TikTok and YouTube is done by Apify's actors under your Apify
account; using them is between you, Apify and those platforms' terms.

## License

MIT
