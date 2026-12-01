import { describe, expect, test } from "bun:test";
import { readPlainLink } from "../src/link";

describe("readPlainLink", () => {
	test("reads an Instagram reel, with or without the user in the path", () => {
		expect(
			readPlainLink("https://www.instagram.com/reel/DAbc_12-x/?igsh=xyz"),
		).toEqual({
			platform: "instagram",
			code: "DAbc_12-x",
			url: "https://www.instagram.com/reel/DAbc_12-x/",
		});
		expect(
			readPlainLink("https://www.instagram.com/someone/reels/DAbc12/")?.code,
		).toBe("DAbc12");
	});

	test("keeps an Instagram photo post under /p/", () => {
		expect(readPlainLink("https://instagram.com/p/Cxyz/")?.url).toBe(
			"https://www.instagram.com/p/Cxyz/",
		);
	});

	test("reads a TikTok video", () => {
		expect(
			readPlainLink(
				"https://www.tiktok.com/@maker/video/7312345678901234567?lang=en",
			),
		).toEqual({
			platform: "tiktok",
			code: "7312345678901234567",
			url: "https://www.tiktok.com/@maker/video/7312345678901234567",
		});
	});

	test("reads YouTube Shorts and watch links", () => {
		expect(
			readPlainLink("https://youtube.com/shorts/abcdefghijk?si=1")?.url,
		).toBe("https://www.youtube.com/shorts/abcdefghijk");
		expect(readPlainLink("https://youtu.be/abcdefghijk")?.url).toBe(
			"https://www.youtube.com/watch?v=abcdefghijk",
		);
	});

	test("refuses a link that names no post", () => {
		expect(
			readPlainLink("https://www.instagram.com/share/reel/abc"),
		).toBeNull();
		expect(readPlainLink("https://example.com/reel/abc")).toBeNull();
	});
});
