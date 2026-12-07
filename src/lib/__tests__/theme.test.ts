import { describe, expect, it } from "vitest";
import { isThemePref, resolveTheme } from "@/lib/theme";

describe("tema", () => {
  it("automático segue o dispositivo", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
  it("escolha explícita ignora o dispositivo", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
  it("rejeita valores inválidos", () => {
    expect(isThemePref("blue")).toBe(false);
    expect(isThemePref("dark")).toBe(true);
  });
});
