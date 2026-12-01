import { keyOf } from "./keys";

export type Word = { text: string; start: number; end: number };

export type Transcription = {
	transcript: string;
	language: string | null;
	words: Word[];
};

type DeepgramChannel = {
	detected_language?: string;
	alternatives?: {
		transcript?: string;
		words?: {
			word: string;
			punctuated_word?: string;
			start: number;
			end: number;
		}[];
	}[];
};

export async function transcribe(wav: string): Promise<Transcription> {
	const response = await fetch(
		"https://api.deepgram.com/v1/listen?model=nova-3&detect_language=true&punctuate=true&smart_format=true",
		{
			method: "POST",
			headers: {
				Authorization: `Token ${keyOf("DEEPGRAM_API_KEY")}`,
				"Content-Type": "audio/wav",
			},
			body: Bun.file(wav),
			signal: AbortSignal.timeout(120_000),
		},
	);
	if (!response.ok)
		throw new Error(
			`Deepgram answered ${response.status}: ${(await response.text()).slice(0, 200)}`,
		);
	const result = (await response.json()) as {
		results?: { channels?: DeepgramChannel[] };
	};
	const channel = result.results?.channels?.[0];
	const alternative = channel?.alternatives?.[0];
	return {
		transcript: alternative?.transcript ?? "",
		language: channel?.detected_language ?? null,
		words: (alternative?.words ?? []).map((word) => ({
			text: word.punctuated_word ?? word.word,
			start: word.start,
			end: word.end,
		})),
	};
}
