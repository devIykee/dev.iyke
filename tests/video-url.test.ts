import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatVideoInput, parseVideoUrl } from "../lib/video.ts";

describe("parseVideoUrl", () => {
  it("parses YouTube watch, short, embed, shorts and bare IDs", () => {
    const id = "dQw4w9WgXcQ";
    for (const input of [
      id,
      `https://www.youtube.com/watch?v=${id}`,
      `https://www.youtube.com/watch?v=${id}&t=12s`,
      `https://youtu.be/${id}`,
      `https://www.youtube.com/embed/${id}`,
      `https://youtube.com/shorts/${id}`,
      `www.youtube.com/watch?v=${id}`,
    ]) {
      const parsed = parseVideoUrl(input);
      assert.equal(parsed?.provider, "youtube", input);
      assert.equal(parsed?.id, id, input);
    }
  });

  it("parses Vimeo URLs, including private hash links", () => {
    const id = "123456789";
    const hash = "abc12def";
    assert.deepEqual(parseVideoUrl(`https://vimeo.com/${id}`), {
      provider: "vimeo",
      id,
      privacyHash: undefined,
      sourceUrl: `https://vimeo.com/${id}`,
    });
    assert.deepEqual(parseVideoUrl(`https://vimeo.com/${id}/${hash}`), {
      provider: "vimeo",
      id,
      privacyHash: hash,
      sourceUrl: `https://vimeo.com/${id}/${hash}`,
    });
    assert.deepEqual(
      parseVideoUrl(`https://player.vimeo.com/video/${id}?h=${hash}`),
      {
        provider: "vimeo",
        id,
        privacyHash: hash,
        sourceUrl: `https://vimeo.com/${id}/${hash}`,
      }
    );
    assert.equal(parseVideoUrl(`https://vimeo.com/channels/staffpicks/${id}`)?.id, id);
  });

  it("parses X and Twitter status URLs", () => {
    const id = "1234567890123456789";
    for (const input of [
      `https://x.com/deviykee/status/${id}`,
      `https://twitter.com/deviykee/status/${id}?s=20`,
      `https://mobile.twitter.com/i/status/${id}`,
      `https://x.com/i/status/${id}`,
    ]) {
      const parsed = parseVideoUrl(input);
      assert.equal(parsed?.provider, "x", input);
      assert.equal(parsed?.id, id, input);
      assert.equal(parsed?.sourceUrl, `https://x.com/i/status/${id}`, input);
    }
  });

  it("rejects empty, garbage, and non-video URLs", () => {
    for (const input of ["", "   ", "not a url", "https://example.com/watch?v=dQw4w9WgXcQ", "12345"]) {
      assert.equal(parseVideoUrl(input), null, input);
    }
  });
});

describe("formatVideoInput", () => {
  it("prefers the stored source URL and otherwise rebuilds one", () => {
    assert.equal(
      formatVideoInput({ source_url: "https://youtu.be/dQw4w9WgXcQ", youtube_id: "dQw4w9WgXcQ" }),
      "https://youtu.be/dQw4w9WgXcQ"
    );
    assert.equal(
      formatVideoInput({ provider: "vimeo", youtube_id: "123", privacy_hash: "ab" }),
      "https://vimeo.com/123/ab"
    );
    assert.equal(
      formatVideoInput({ provider: "x", youtube_id: "99" }),
      "https://x.com/i/status/99"
    );
  });
});
