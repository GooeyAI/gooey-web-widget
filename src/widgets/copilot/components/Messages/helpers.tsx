import axios from "axios";
import IconThumbsUp from "src/assets/SvgIcons/IconThumbsUp";
import IconThumbsDown from "src/assets/SvgIcons/IconThumbsDown";
import IconSheets from "src/assets/SvgIcons/IconSheets";
import IconGoogleDocs from "src/assets/SvgIcons/IconGoogleDocs";
import IconGoogleSlides from "src/assets/SvgIcons/IconGoogleSlides";
import IconPDF from "src/assets/SvgIcons/IconPDF";
import IconYoutube from "src/assets/SvgIcons/IconYoutube";
import IconGlobeNet from "src/assets/SvgIcons/IconGlobeNet";
import { ACTION_ICON_SIZE } from "../constants";

const GOOEY_META_SCRAPPER_API = "https://metascraper.gooey.ai";

export const findSourceIcon = (
  contentType: string,
  url: string,
  size: number = 12,
): JSX.ElementType | null => {
  const urlLower = url.toLowerCase();
  // try to guess from url first
  if (urlLower.includes("youtube.com") || urlLower.includes("youtu.be")) {
    return () => <IconYoutube size={size} />;
  }
  if (urlLower.endsWith(".pdf")) {
    return () => <IconPDF style={{ fill: "#F40F02" }} size={size || 12} />;
  } else if (
    urlLower.endsWith(".xls") ||
    urlLower.endsWith(".xlsx") ||
    (urlLower.includes("docs.google") && urlLower.includes("spreadsheets"))
  ) {
    return () => <IconSheets size={size} />;
  } else if (
    urlLower.endsWith(".docx") ||
    (urlLower.includes("docs.google") && urlLower.includes("document"))
  ) {
    return () => <IconGoogleDocs size={size} />;
  } else if (
    urlLower.endsWith(".pptx") ||
    (urlLower.includes("docs.google") && urlLower.includes("presentation"))
  ) {
    return () => <IconGoogleSlides size={size} />;
  } else if (urlLower.endsWith(".txt")) {
    return () => <IconGoogleDocs size={size} />;
  } else if (urlLower.endsWith(".html")) {
    return null;
  }

  // check for content type now
  contentType = contentType?.toLowerCase().split(";")[0];
  switch (contentType) {
    case "video":
      return () => <IconYoutube />;
    case "application/pdf":
      return () => <IconPDF style={{ fill: "#F40F02" }} size={12} />;
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    case "application/vnd.oasis.opendocument.spreadsheet":
      return () => <IconSheets />;
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return () => <IconGoogleDocs />;
    case "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      return () => <IconGoogleSlides />;
    case "text/plain":
      return () => <IconGoogleDocs />;
    case "text/html":
      return null;
    default:
      return () => <IconGlobeNet size={12} />;
  }
};

export function extractLastPathSegment(str: string) {
  // Extract the last segment of the path
  const parts = str.split("/");
  return parts[parts.length - 1];
}

export function extractFileDetails(str: string) {
  // Extract the last path segment
  const lastSegment = extractLastPathSegment(str);

  // Regular expression to match the last file extension after the final dot
  const fileFormatRegex = /\.([a-zA-Z0-9]+)(\?.*)?$/;
  const match = lastSegment.match(fileFormatRegex);

  if (match) {
    // Extract the extension and the main string without the extension
    const extension = "." + match[1];
    const mainString = lastSegment.slice(0, -extension.length);
    return { mainString, extension };
  } else {
    // No extension found
    return { mainString: lastSegment, extension: null };
  }
}

export function extractMainDomain(url: string) {
  try {
    const parsedUrl = new URL(url);
    const hostName = parsedUrl.hostname;
    const hostnameParts = hostName.split(".");

    if (hostnameParts.length >= 2) {
      const siteName = hostnameParts.slice(-2, -1)[0];
      const ext = hostnameParts.slice(-1)[0];
      if (hostName.includes("google"))
        return [hostnameParts.slice(-3, -1).join("."), hostName];
      // The main domain is the second last part of the hostname
      return [siteName, siteName + "." + ext];
    }
  } catch (e) {
    console.error("Invalid URL:", e);
    return null;
  }
}

export const fetchUrlMeta = async (url: string) => {
  const response: any = await axios.get(
    `${GOOEY_META_SCRAPPER_API}/fetchUrlMeta?url=${url}`,
  );
  return response?.data || {};
};

export type FeedbackSentiment = "up" | "down";

/**
 * Which thumb a reply button is, or null when it is not a feedback button.
 *
 * Two id shapes mean the same thing. A platform integration sends the bare
 * `FEEDBACK_THUMBS_UP`. An agent that writes its own thumbs reaches us through
 * the server's html parser instead, which keeps only `index,gui-target,
 * gui-action,title` — so there the marker arrives as the `gui-action` field of
 * a csv row and has to be matched inside it, the way `send_location` already
 * is. Lowercasing lets one test cover both spellings.
 */
export const getFeedbackSentiment = (
  buttonId: string,
): FeedbackSentiment | null => {
  const id = buttonId?.toLowerCase() || "";
  if (id.includes("feedback_thumbs_up")) return "up";
  if (id.includes("feedback_thumbs_down")) return "down";
  return null;
};

/**
 * The platform's own thumbs, which a deployment adds when its feedback setting
 * is on. They carry the bare id; an agent's own thumbs reach us as a csv row.
 */
export const isDeploymentFeedbackButton = (buttonId: string): boolean =>
  buttonId === "FEEDBACK_THUMBS_UP" || buttonId === "FEEDBACK_THUMBS_DOWN";

/** A thumb the agent wrote in its answer, rather than one the deployment added. */
export const isAgentFeedbackButton = (buttonId: string): boolean =>
  Boolean(getFeedbackSentiment(buttonId)) && !isDeploymentFeedbackButton(buttonId);

export const getFeedbackButtonIcon = (buttonId: string, isFilled: boolean) => {
  const sentiment = getFeedbackSentiment(buttonId);
  if (!sentiment) return null;
  const Icon = sentiment === "up" ? IconThumbsUp : IconThumbsDown;
  return (
    <Icon size={ACTION_ICON_SIZE} className="text-muted" isFilled={isFilled} />
  );
};

function parseTimestamp(iso?: string): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return isNaN(date.getTime()) ? null : date;
}

/** Clock time alone, e.g. "9:15 PM". Empty when there is nothing usable. */
export function formatClockTime(iso?: string): string {
  const date = parseTimestamp(iso);
  if (!date) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** The date alone, e.g. "Aug 3". Empty when there is nothing usable. */
export function formatMessageDate(iso?: string): string {
  const date = parseTimestamp(iso);
  return date ? formatCalendarDate(date) : "";
}

/**
 * Whether a message is from today, which is what decides between naming an
 * hour and naming a day: "9:15 PM" is unambiguous only while today lasts.
 */
export function isFromToday(iso?: string): boolean {
  const date = parseTimestamp(iso);
  if (!date) return false;
  return date.toDateString() === new Date().toDateString();
}

/**
 * The shortest reading that is still unambiguous: "1:24 PM" while the message
 * is from today, "Aug 3" once it is not. A bare clock time on last week's
 * message names an hour without saying which day, and last week's exact minute
 * is rarely what anyone is after — the tooltip carries both either way.
 */
export function formatMessageTime(iso?: string): string {
  return isFromToday(iso) ? formatClockTime(iso) : formatMessageDate(iso);
}

/**
 * The precise moment a label abbreviates, e.g. "1:24 PM, Aug 3, 2025". The
 * year is always spelled out here because this is the reading someone opens a
 * tooltip to get.
 */
export function formatFullTimestamp(iso?: string): string {
  const date = parseTimestamp(iso);
  if (!date) return "";
  const day = formatCalendarDate(date, { alwaysYear: true });
  return `${formatClockTime(iso)}, ${day}`;
}

/** "Aug 12", naming the year when asked or when it is not the current one. */
function formatCalendarDate(date: Date, { alwaysYear = false } = {}): string {
  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: alwaysYear || !isThisYear ? "numeric" : undefined,
  });
}

/**
 * How long the run took, from the seconds the backend reports on the final
 * response. Empty when absent, unparseable or not positive.
 */
export function formatRunTime(seconds?: number | string | null): string {
  const value = typeof seconds === "string" ? Number(seconds) : seconds;
  if (typeof value !== "number" || !isFinite(value) || value <= 0) return "";
  // One decimal is worth showing while it says something ("3.2s"), but "2.0s"
  // reads like spurious precision, so drop a zero tenth.
  if (value < 10) return `${value.toFixed(1).replace(/\.0$/, "")}s`;
  const total = Math.round(value);
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`;
}

export function truncateMiddle(str: string, charLimit: number) {
  // Early return if the string length is within the limit
  if (str.length <= charLimit) {
    return str;
  }

  const ellipsis = "...";
  const ellipsisLength = ellipsis.length;
  const charsToShow = charLimit - ellipsisLength;

  // Calculate the number of characters to show from the start and end
  const frontChars = Math.ceil(charsToShow / 2);
  const backChars = Math.floor(charsToShow / 2);

  // Return the truncated string
  return str.slice(0, frontChars) + ellipsis + str.slice(-backChars);
}

export function isGoogleDocsEmbeddable(input: string): boolean {
  const supportedMimeTypes = new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
    "application/rtf",
    "text/csv",
  ]);

  const supportedExtensions = new Set([
    ".pdf",
    ".doc",
    ".docx",
    ".ppt",
    ".pptx",
    ".xls",
    ".xlsx",
    ".txt",
    ".rtf",
  ]);

  // MIME type
  if (input.includes("/") && !input.startsWith("http")) {
    return supportedMimeTypes.has(input);
  }

  try {
    const url = new URL(input);
    let pathname = url.pathname.toLowerCase();

    // Remove trailing slash if present
    if (pathname.endsWith("/")) {
      pathname = pathname.slice(0, -1);
    }

    // Extract filename from path
    const filename = pathname.split("/").pop() || "";

    // Check if the filename ends with any of the supported extensions
    let match = false;
    for (const ext of supportedExtensions) {
      if (filename.endsWith(ext)) {
        match = true;
        break;
      }
    }
    return match;
  } catch {
    return false;
  }
}
// Extracts a Google Drive file ID from a share URL (`/file/d/<id>/`, `?id=<id>`,
// `/d/<id>`). IDs are URL-safe base64, typically ~33 chars. Returns null if none.
export function extractGoogleDriveFileId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /\/file\/d\/([-\w]{25,})/, // .../file/d/<id>/view
    /[?&]id=([-\w]{25,})/, // ...?id=<id>
    /\/d\/([-\w]{25,})/, // .../d/<id>
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export const getEmbedUrl = (url: string) => {
  try {
    // Check if it's a YouTube URL
    const youtubeRegex =
      /(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const match = url.match(youtubeRegex);

    if (match && match[1]) {
      // Return the embedded YouTube URL format
      return `https://www.youtube.com/embed/${match[1]}`;
    }

    // Google Drive share links (.../view) fail in iframes; use the /preview
    // embed instead. NOTE: the file must be shared as "Anyone with the link".
    try {
      const parsed = new URL(url);
      if (parsed.hostname === "drive.google.com") {
        const fileId = extractGoogleDriveFileId(url);
        // Pre-2021 share links need their resourcekey; rebuilding the URL would
        // drop it and break the preview, so keep the original URL for those.
        if (fileId && !parsed.searchParams.has("resourcekey")) {
          return `https://drive.google.com/file/d/${fileId}/preview`;
        }
        return url;
      }
    } catch {
      // not a valid absolute URL; fall through
    }

    // gview ignores #page=N in the encoded url param; native PDF viewer does not
    try {
      const parsed = new URL(url);
      const pageMatch = parsed.hash.match(/^#?page=(\d+)$/i);
      if (pageMatch && parsed.pathname.toLowerCase().endsWith(".pdf")) {
        parsed.hash = "";
        return `${parsed.toString()}#page=${pageMatch[1]}`;
      }
    } catch {
      // fall through
    }

    if (isGoogleDocsEmbeddable(url)) {
      return `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`;
    }

    // Return original
    return url;
  } catch (error) {
    console.error("Error processing URL:", error);
    return url;
  }
};

export function renderImageInIframe(imgBlobUrl: string) {
  const html = `
    <html>
      <head>
        <style>
          html, body {
            margin: 0;
            padding: 0;
            height: 100%;
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            background: white;
          }
          img {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
          }
        </style>
      </head>
      <body>
        <img src="${imgBlobUrl}" />
      </body>
    </html>
  `;

  const blob = new Blob([html], { type: "text/html" });
  const blobUrl = URL.createObjectURL(blob);
  return blobUrl;
}

export const isMobile = () =>
  typeof window !== "undefined" &&
  /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(
    navigator.userAgent,
  );

export async function copyRenderedMessageToClipboard({
  currentTarget,
  messageId,
}: {
  currentTarget: HTMLElement;
  messageId: string;
}) {
  if (!currentTarget) return;
  // Copy the "final output" as rendered in the widget, not the raw markdown.
  // Note: since this widget is rendered inside a Shadow DOM, we must query via getRootNode().
  const rootNode = currentTarget?.getRootNode();
  const el =
    (rootNode as ShadowRoot | Document)?.getElementById?.(messageId) ||
    document.getElementById(messageId);
  if (!el) return;

  try {
    if (
      navigator.clipboard?.write &&
      typeof ClipboardItem !== "undefined" &&
      el.innerHTML
    ) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([el.innerHTML], {
            type: "text/html",
          }),
          "text/plain": new Blob([el.innerText], {
            type: "text/plain",
          }),
        }),
      ]);
      return;
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(el.innerText);
      return;
    }
  } catch (err) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(el.innerText).catch((fallbackErr) => {
        console.error("Failed to copy to clipboard", fallbackErr);
      });
      return;
    }
    console.error("Failed to copy to clipboard", err);
  }
}
