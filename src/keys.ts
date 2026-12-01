import { readFile, writeFile } from "node:fs/promises";

export const KEYS = [
	{
		name: "APIFY_TOKEN",
		service: "Apify",
		job: "Fetches the post and its video.",
		getAt: "https://console.apify.com/settings/integrations",
	},
	{
		name: "DEEPGRAM_API_KEY",
		service: "Deepgram",
		job: "Turns the voice into text.",
		getAt: "https://console.deepgram.com/",
	},
	{
		name: "ANTHROPIC_API_KEY",
		service: "Anthropic",
		job: "Writes the notes and the action items.",
		getAt: "https://console.anthropic.com/settings/keys",
	},
] as const;

export type KeyName = (typeof KEYS)[number]["name"];

const ENV_FILE = ".env";

export const keyOf = (name: KeyName): string => process.env[name]?.trim() ?? "";

export const missingKeys = () => KEYS.filter((key) => !keyOf(key.name));

export async function saveKeys(
	values: Partial<Record<KeyName, string>>,
): Promise<void> {
	const lines = (await readFile(ENV_FILE, "utf8").catch(() => ""))
		.split("\n")
		.filter((line) => line.trim() !== "");
	for (const { name } of KEYS) {
		const value = values[name]?.replace(/\s+/g, "");
		if (!value) continue;
		const line = `${name}=${value}`;
		const at = lines.findIndex((existing) => existing.startsWith(`${name}=`));
		if (at === -1) lines.push(line);
		else lines[at] = line;
		process.env[name] = value;
	}
	await writeFile(ENV_FILE, `${lines.join("\n")}\n`, { mode: 0o600 });
}
