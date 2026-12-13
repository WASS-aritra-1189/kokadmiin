import DOMPurify from "dompurify";

export function isSafePolicyLink(value: string): boolean {
  const url = value.trim();
  if (
    !url ||
    Array.from(url).some(
      (character) =>
        character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127 || character === "\\",
    )
  )
    return false;
  if (url.startsWith("#")) return true;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    return ["https:", "http:", "mailto:", "tel:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

/** Restrict policy HTML to document formatting; never allow executable content. */
export function sanitizePolicyHtml(value: string): string {
  if (typeof window === "undefined") return "";
  const fragment = DOMPurify.sanitize(value, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "strike",
      "ul",
      "ol",
      "li",
      "blockquote",
      "a",
      "hr",
      "pre",
      "code",
    ],
    ALLOWED_ATTR: ["href", "title", "target", "rel", "start"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });
  if (!fragment) return "";
  fragment.querySelectorAll("a").forEach((link) => {
    if (!isSafePolicyLink(link.getAttribute("href") || "")) link.removeAttribute("href");
    if (link.getAttribute("target") === "_blank") link.setAttribute("rel", "noopener noreferrer");
    else link.removeAttribute("target");
  });
  const container = document.createElement("div");
  container.append(fragment);
  return container.innerHTML;
}
