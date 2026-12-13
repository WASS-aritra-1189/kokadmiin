/** Allow web destinations only; never execute URLs received from API data. */
export function safeWebUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const clean = value.trim();
  if (
    !clean ||
    Array.from(clean).some(
      (character) =>
        character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127 || character === "\\",
    )
  )
    return undefined;
  if (clean.startsWith("//")) return undefined;
  try {
    const parsed = new URL(clean, "https://local.invalid");
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password)
      return undefined;
    // Relative resources and explicit HTTP(S) URLs preserve existing destinations.
    if (!clean.startsWith("/") && !/^https?:\/\//i.test(clean)) return undefined;
    return clean;
  } catch {
    return undefined;
  }
}

export function openSafeWebUrl(value: unknown): void {
  const url = safeWebUrl(value);
  if (!url) throw new Error("The destination URL is unsafe or invalid.");
  window.open(url, "_blank", "noopener,noreferrer");
}
