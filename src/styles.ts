export const STYLES = `
:root {
	--bg: #f6f5f2;
	--surface: #ffffff;
	--text: #1c1b19;
	--muted: #6b6862;
	--line: #e4e1db;
	--accent: #d9481c;
	--accent-text: #ffffff;
	--ready: #1f7a4d;
	--failed: #b42318;
	--busy: #8a5a00;
	color-scheme: light dark;
}
@media (prefers-color-scheme: dark) {
	:root {
		--bg: #141413;
		--surface: #1e1d1b;
		--text: #eceae5;
		--muted: #a19d95;
		--line: #2f2d2a;
		--accent: #f0663a;
		--accent-text: #141413;
		--ready: #4fbf86;
		--failed: #f2766b;
		--busy: #e0b04f;
	}
}
* { box-sizing: border-box; }
body {
	margin: 0;
	background: var(--bg);
	color: var(--text);
	font: 15px/1.55 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
}
a { color: inherit; }
code { font-family: ui-monospace, Menlo, monospace; font-size: 0.9em; }
h1 { font-size: 1.35rem; line-height: 1.3; margin: 0 0 6px; }
h2 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin: 0 0 8px; }
p { margin: 0; }
.bar {
	display: flex; justify-content: space-between; align-items: center;
	max-width: 1080px; margin: 0 auto; padding: 18px 16px;
}
.bar a { text-decoration: none; color: var(--muted); }
.bar .brand { color: var(--text); font-weight: 700; font-size: 1.1rem; letter-spacing: -0.01em; }
main { max-width: 1080px; margin: 0 auto; padding: 0 16px 64px; display: grid; gap: 16px; }
.card { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 18px; }
.muted { color: var(--muted); }
.narrow { max-width: 640px; width: 100%; margin: 0 auto; }
.card > form.stack { margin-top: 18px; }
.stack { display: grid; gap: 14px; align-content: start; }
.field { display: grid; gap: 4px; }
.field-head { display: flex; gap: 8px; align-items: baseline; }
input {
	width: 100%; font: inherit; color: var(--text); background: var(--bg);
	border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px;
}
input:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
button {
	font: inherit; font-weight: 600; cursor: pointer; border: 0; border-radius: 10px;
	padding: 10px 16px; background: var(--accent); color: var(--accent-text);
}
button.quiet { background: transparent; color: var(--text); border: 1px solid var(--line); }
button.danger { color: var(--failed); }
button:disabled { opacity: 0.5; cursor: default; }
.paste { display: flex; gap: 8px; margin-top: 12px; }
.error { color: var(--failed); margin-top: 10px; }
.empty { text-align: center; padding: 32px 0; }
.state { font-size: 0.85rem; font-weight: 600; }
.state.ready { color: var(--ready); }
.state.failed { color: var(--failed); }
.state.busy { color: var(--busy); }
.grid {
	list-style: none; margin: 0; padding: 0;
	display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
}
.tile {
	display: grid; text-decoration: none; background: var(--surface);
	border: 1px solid var(--line); border-radius: 14px; overflow: hidden; height: 100%;
}
.tile:hover { border-color: var(--muted); }
.tile-text { display: grid; gap: 2px; padding: 12px 14px 14px; align-content: start; }
.tile-text strong { overflow-wrap: anywhere; }
.poster { width: 100%; aspect-ratio: 9 / 12; object-fit: cover; display: block; background: var(--line); }
.poster.blank { display: grid; place-items: center; color: var(--muted); font-weight: 600; }
.back { color: var(--muted); text-decoration: none; }
.post-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; }
.actions { display: flex; gap: 8px; }
.actions form { margin: 0; }
.split { display: grid; gap: 16px; grid-template-columns: minmax(0, 340px) minmax(0, 1fr); align-items: start; }
.media video, .media img { width: 100%; border-radius: 14px; display: block; background: #000; }
.list { margin: 0; padding-left: 20px; display: grid; gap: 6px; }
.prose { white-space: pre-wrap; overflow-wrap: anywhere; }
.shots {
	list-style: none; margin: 0; padding: 0;
	display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
}
.shots li { display: grid; gap: 4px; font-size: 0.8rem; }
.shots img { width: 100%; border-radius: 8px; display: block; }
@media (max-width: 720px) {
	.split { grid-template-columns: 1fr; }
	.post-head { flex-direction: column; }
	.paste { flex-direction: column; }
}
`;
