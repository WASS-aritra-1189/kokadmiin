import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Link2,
  Unlink,
  Undo2,
  Redo2,
  RemoveFormatting,
  Eye,
  Pencil,
  Minus,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { isSafePolicyLink, sanitizePolicyHtml } from "@/lib/policy-html";

function editorSnapshot(current: NonNullable<ReturnType<typeof useEditor>> | null) {
  return current
    ? {
        bold: current.isActive("bold"),
        italic: current.isActive("italic"),
        underline: current.isActive("underline"),
        strike: current.isActive("strike"),
        bullet: current.isActive("bulletList"),
        ordered: current.isActive("orderedList"),
        quote: current.isActive("blockquote"),
        link: current.isActive("link"),
        heading: current.isActive("heading")
          ? String(current.getAttributes("heading").level)
          : "paragraph",
        undo: current.can().undo(),
        redo: current.can().redo(),
        text: current.getText(),
        html: current.getHTML(),
      }
    : null;
}

function Tool({
  label,
  icon: Icon,
  active = false,
  disabled = false,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition disabled:opacity-40 ${active ? "bg-[#e5e2ff] text-[#353583]" : "text-[#555570] hover:bg-[#ededfa]"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

export function PolicyEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
}) {
  const [preview, setPreview] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const lastValue = useRef(value);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: {
          openOnClick: false,
          autolink: false,
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
          isAllowedUri: (url, context) => context.defaultValidate(url) && isSafePolicyLink(url),
        },
      }),
    ],
    content: sanitizePolicyHtml(value),
    immediatelyRender: false,
    editable: !disabled,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": "Page content",
        "aria-multiline": "true",
        class: "policy-document min-h-72 px-5 py-5 outline-none sm:px-6",
        spellcheck: "true",
      },
      transformPastedHTML: sanitizePolicyHtml,
    },
    onUpdate: ({ editor: current }) => {
      const html = current.isEmpty ? "" : current.getHTML();
      lastValue.current = html;
      onChange(html);
    },
  });
  const observedState = useEditorState({
    editor,
    selector: ({ editor: current }) => editorSnapshot(current),
  });
  const state = observedState ?? editorSnapshot(editor);

  useEffect(() => {
    if (editor && value !== lastValue.current) {
      editor.commands.setContent(sanitizePolicyHtml(value), { emitUpdate: false });
      lastValue.current = value;
    }
  }, [editor, value]);
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  if (!editor || !state)
    return (
      <div role="status" className="rounded-xl border border-[#dfe4ef] p-8 text-sm text-[#687087]">
        Loading editor…
      </div>
    );
  const locked = disabled || preview;
  const applyLink = () => {
    const url = linkUrl.trim();
    if (!isSafePolicyLink(url)) {
      setLinkError("Use an https://, http://, mailto: or tel: link, or a local /path or #anchor.");
      return;
    }
    if (editor.state.selection.empty && !editor.isActive("link")) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: url,
          marks: [
            { type: "link", attrs: { href: url, target: "_blank", rel: "noopener noreferrer" } },
          ],
        })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    }
    setLinkOpen(false);
    setLinkError("");
  };
  const words = state.text.trim() ? state.text.trim().split(/\s+/).length : 0;

  return (
    <div className="overflow-hidden rounded-xl border border-[#cbd2e3] bg-white focus-within:ring-2 focus-within:ring-[#ededfa]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfe4ef] bg-[#f7f8fc] px-3 py-2.5">
        <span className="text-xs font-semibold text-[#444762]">Policy content</span>
        <div
          role="group"
          aria-label="Editor view"
          className="flex rounded-lg border border-[#dfe4ef] bg-white p-0.5"
        >
          <button
            type="button"
            disabled={disabled}
            aria-pressed={!preview}
            onClick={() => setPreview(false)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs ${!preview ? "bg-[#ededfa] font-semibold text-[#353583]" : "text-[#687087]"}`}
          >
            <Pencil className="h-3.5 w-3.5" />
            Write
          </button>
          <button
            type="button"
            disabled={disabled}
            aria-pressed={preview}
            onClick={() => {
              setPreview(true);
              setLinkOpen(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs ${preview ? "bg-[#ededfa] font-semibold text-[#353583]" : "text-[#687087]"}`}
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
        </div>
      </div>
      {!preview && (
        <div
          role="group"
          aria-label="Text formatting"
          className="flex flex-wrap items-center gap-0.5 border-b border-[#edf0f6] px-2 py-2"
        >
          <select
            aria-label="Text style"
            disabled={locked}
            value={state.heading}
            onChange={(event) => {
              const level = event.target.value;
              if (level === "paragraph") editor.chain().focus().setParagraph().run();
              else
                editor
                  .chain()
                  .focus()
                  .setHeading({ level: Number(level) as 1 | 2 | 3 | 4 | 5 | 6 })
                  .run();
            }}
            className="mr-1 h-9 max-w-full border border-[#dfe4ef] bg-white px-2 text-xs text-[#444762]"
          >
            <option value="paragraph">Normal text</option>
            {[1, 2, 3, 4, 5, 6].map((level) => (
              <option key={level} value={level}>
                Heading {level}
              </option>
            ))}
          </select>
          <Tool
            label="Bold"
            icon={Bold}
            active={state.bold}
            disabled={locked}
            onClick={() => editor.chain().focus().toggleBold().run()}
          />
          <Tool
            label="Italic"
            icon={Italic}
            active={state.italic}
            disabled={locked}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          />
          <Tool
            label="Underline"
            icon={Underline}
            active={state.underline}
            disabled={locked}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          />
          <Tool
            label="Strikethrough"
            icon={Strikethrough}
            active={state.strike}
            disabled={locked}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          />
          <span className="mx-1 h-5 w-px bg-[#dfe4ef]" />
          <Tool
            label="Bullet list"
            icon={List}
            active={state.bullet}
            disabled={locked}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          />
          <Tool
            label="Numbered list"
            icon={ListOrdered}
            active={state.ordered}
            disabled={locked}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          />
          <Tool
            label="Quote"
            icon={Quote}
            active={state.quote}
            disabled={locked}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          />
          <Tool
            label="Insert link"
            icon={Link2}
            active={state.link}
            disabled={locked}
            onClick={() => {
              setLinkUrl(editor.getAttributes("link").href || "");
              setLinkError("");
              setLinkOpen((open) => !open);
            }}
          />
          <Tool
            label="Remove link"
            icon={Unlink}
            disabled={locked || !state.link}
            onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}
          />
          <Tool
            label="Divider"
            icon={Minus}
            disabled={locked}
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          />
          <Tool
            label="Clear formatting"
            icon={RemoveFormatting}
            disabled={locked}
            onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
          />
          <span className="mx-1 h-5 w-px bg-[#dfe4ef]" />
          <Tool
            label="Undo"
            icon={Undo2}
            disabled={locked || !state.undo}
            onClick={() => editor.chain().focus().undo().run()}
          />
          <Tool
            label="Redo"
            icon={Redo2}
            disabled={locked || !state.redo}
            onClick={() => editor.chain().focus().redo().run()}
          />
        </div>
      )}
      {linkOpen && !preview && (
        <div className="border-b border-[#dfe4ef] bg-[#fafbfe] p-3">
          <label htmlFor="policy-link" className="mb-2 block text-xs font-medium text-[#444762]">
            Link URL
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="policy-link"
              type="text"
              autoFocus
              disabled={disabled}
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyLink();
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  setLinkOpen(false);
                  editor.commands.focus();
                }
              }}
              placeholder="https://example.com/policy"
              aria-invalid={!!linkError}
              aria-describedby={linkError ? "policy-link-error" : undefined}
              className="h-9 min-w-0 flex-1 border bg-white px-3 text-sm"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={applyLink}
              className="h-9 rounded-lg bg-[#353583] px-3 text-xs font-medium text-white"
            >
              Apply link
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-label="Cancel link"
              onClick={() => setLinkOpen(false)}
              className="rounded-lg p-2 text-[#687087]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {linkError && (
            <p id="policy-link-error" role="alert" className="mt-2 text-xs text-[#b3261e]">
              {linkError}
            </p>
          )}
        </div>
      )}
      <div className="max-h-[45vh] min-h-72 overflow-y-auto">
        {preview ? (
          <div
            role="region"
            aria-label="Content preview"
            className="policy-document min-h-72 px-5 py-5 sm:px-6"
            dangerouslySetInnerHTML={{ __html: sanitizePolicyHtml(state.html) }}
          />
        ) : (
          <EditorContent editor={editor} />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0f6] bg-[#fafbfe] px-4 py-2.5 text-[11px] text-[#687087]">
        <span>
          {words} {words === 1 ? "word" : "words"} · {state.text.length} characters
        </span>
        <span>Format text with the toolbar or keyboard shortcuts.</span>
      </div>
    </div>
  );
}
