import { describe, expect, it } from "vitest";
import { parseYouTubeId } from "@/lib/learning";

describe("links de vídeo do YouTube", () => {
  it("aceita formatos comuns", () => {
    expect(parseYouTubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeId("https://youtu.be/dQw4w9WgXcQ?t=3")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeId("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });
  it("rejeita outros sites e IDs inválidos", () => {
    expect(parseYouTubeId("https://vimeo.com/123")).toBeNull();
    expect(parseYouTubeId("https://youtube.com/watch?v=curto")).toBeNull();
  });
});
