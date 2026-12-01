import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { keyOf } from "./keys";

export const NotesSchema = z.object({
	title: z.string(),
	summary: z.string(),
	actions: z.array(z.string()),
	keyPoints: z.array(z.string()),
	hook: z.string(),
});

export type Notes = z.infer<typeof NotesSchema>;

const SYSTEM = `Someone saved a short video while scrolling. Turn it into notes they can act on.

You get the video's frames in order, its caption and what is said in it.

- title: what the video is about, at most eight words.
- summary: two or three sentences, the video's point in plain words.
- actions: concrete things the viewer can do after watching, each one sentence starting with a verb. Only what the video supports; an empty list when it offers nothing to do.
- keyPoints: the facts, steps or claims worth keeping, one short sentence each.
- hook: how the video grabs attention in its first seconds, in one sentence; quote the opening line when it is spoken.

Write in the language the video speaks; when nothing is spoken, in the caption's language.`;

export async function writeNotes(input: {
	owner: string | null;
	caption: string | null;
	transcript: string;
	frames: Buffer[];
}): Promise<Notes> {
	const client = new Anthropic({ apiKey: keyOf("ANTHROPIC_API_KEY") });
	const response = await client.messages.parse({
		model: "claude-opus-5-5",
		max_tokens: 16000,
		system: SYSTEM,
		messages: [
			{
				role: "user",
				content: [
					...input.frames.map((frame) => ({
						type: "image" as const,
						source: {
							type: "base64" as const,
							media_type: "image/jpeg" as const,
							data: frame.toString("base64"),
						},
					})),
					{
						type: "text",
						text: [
							`Posted by: ${input.owner ?? "unknown"}`,
							`Caption:\n${input.caption ?? "(none)"}`,
							`What is said:\n${input.transcript || "(nothing is spoken)"}`,
						].join("\n\n"),
					},
				],
			},
		],
		output_config: { format: zodOutputFormat(NotesSchema) },
	});
	if (response.stop_reason === "refusal")
		throw new Error("Claude declined to write notes for this post");
	if (!response.parsed_output)
		throw new Error("Claude's notes could not be read");
	return response.parsed_output;
}
