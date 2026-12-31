import { useState } from "react";

type FileDropPasteOptions = {
  /** Attachments are turned on for this embed. When false, events are left alone. */
  enabled: boolean;
  /** Attachments are on, but the composer cannot take any right now. */
  paused?: boolean;
};

/**
 * Lets the composer take files by drag-and-drop and by paste.
 *
 * Spread `dropProps` on the element that acts as the drop zone, and pass
 * `onPaste` to the text box.
 */
export function useFileDropPaste(
  { enabled, paused = false }: FileDropPasteOptions,
  onFiles: (files: File[]) => void,
) {
  const [isDragging, setIsDragging] = useState(false);

  const onDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!enabled || !hasFiles(e.dataTransfer)) return;
    // Without this the browser opens the dropped file in place of the host page.
    e.preventDefault();
    e.dataTransfer.dropEffect = paused ? "none" : "copy";
    setIsDragging(!paused);
  };

  const onDragLeave = (e: React.DragEvent<HTMLElement>) => {
    // Also fires when moving between children, which is not a real exit.
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent<HTMLElement>) => {
    setIsDragging(false);
    if (!enabled || !hasFiles(e.dataTransfer)) return;
    e.preventDefault();
    if (paused) return;
    onFiles(Array.from(e.dataTransfer.files));
  };

  const onPaste = (e: React.ClipboardEvent<HTMLElement>) => {
    if (!enabled || paused || isRichTextPaste(e.clipboardData)) return;
    const files = Array.from(e.clipboardData.files);
    if (!files.length) return; // plain text: let the browser insert it
    e.preventDefault();
    onFiles(files);
  };

  return {
    isDragging,
    dropProps: { onDragEnter: onDragOver, onDragOver, onDragLeave, onDrop },
    onPaste,
  };
}

// Dragged text and links also raise drag events; those keep their native behaviour.
function hasFiles(data: DataTransfer) {
  return Array.from(data.types).includes("Files");
}

// Word, Excel and similar put a picture of the copied text next to the text
// itself, and the text is what the user means to paste. An image copied from a
// web page has HTML but no plain text, and a file copied from a file manager may
// have its name as plain text but no HTML, so neither is caught by this.
function isRichTextPaste(data: DataTransfer) {
  return !!data.getData("text/plain").trim() && !!data.getData("text/html");
}
