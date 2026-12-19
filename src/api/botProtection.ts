import axios from "axios";
import type { CancelToken } from "axios";
import { addInlineStyle } from "src/addStyles";
import botProtectionStyle from "./botProtection.scss?inline";

addInlineStyle(botProtectionStyle);

// How long the challenge may take without asking the visitor for anything. A
// host page whose CSP blocks the iframe never sends a message at all.
const BACKGROUND_TIMEOUT_MS = 30_000;

// Tokens are valid for 5 minutes. Stop using them a bit before that.
const TOKEN_MAX_AGE_MS = 4 * 60_000;

export class BotProtectionError extends Error {}

export const isBotProtectionRequired = (e: unknown) =>
  axios.isAxiosError(e) &&
  e.response?.status === 403 &&
  parseDetail(e.response.data)?.code === "bot_protection_required";

/**
 * Keeps the next message's token ready, because getting one takes a few seconds.
 */
export class BotProtectionTokens {
  private next?: {
    token: Promise<string>;
    container: Element;
    expiresAt: number;
  };

  prefetch(apiUrl: string, container: Element) {
    // closing the popup removes the container, along with a running challenge
    if (
      this.next?.container === container &&
      Date.now() < this.next.expiresAt
    ) {
      return this.next.token;
    }
    const next = {
      token: getBotProtectionToken(apiUrl, container),
      container,
      expiresAt: Infinity,
    };
    this.next = next;
    next.token.then(
      () => (next.expiresAt = Date.now() + TOKEN_MAX_AGE_MS),
      () => (next.expiresAt = 0),
    );
    return next.token;
  }

  async take(apiUrl: string, container: Element, cancelToken: CancelToken) {
    cancelToken.throwIfRequested();
    const token = await Promise.race([
      this.prefetch(apiUrl, container),
      cancelToken.promise.then((reason) => Promise.reject(reason)),
    ]);
    this.next = undefined; // it can only be used once
    return token;
  }
}

/**
 * Get a single-use bot protection token from the Gooey server.
 *
 * The challenge runs in an iframe served by Gooey, because the bot
 * protection service only runs on hostnames registered with it, and this widget
 * is embedded on customers' own websites. The iframe is invisible unless the
 * visitor is asked to click while a message is waiting to be sent.
 */
const getBotProtectionToken = async (
  apiUrl: string,
  container: Element,
): Promise<string> => {
  const url = new URL("/v3/integrations/bot-protection/", apiUrl);
  const iframe = document.createElement("iframe");
  iframe.src = url.toString();
  iframe.title = "Verify you are human";
  iframe.className = "gooey-bot-protection";

  let onMessage: (event: MessageEvent) => void;
  let timeout: ReturnType<typeof setTimeout>;
  try {
    return await new Promise<string>((resolve, reject) => {
      timeout = setTimeout(
        () => reject(new BotProtectionError("timeout")),
        BACKGROUND_TIMEOUT_MS,
      );
      onMessage = ({ source, origin, data }) => {
        if (source !== iframe.contentWindow || origin !== url.origin) return;
        if (data?.type !== "gooey-bot-protection") return;
        if (data.event === "token") {
          resolve(data.token);
        } else if (data.event === "interactive") {
          clearTimeout(timeout);
          iframe.classList.add("gooey-bot-protection-interactive");
        } else if (data.event === "error") {
          reject(new BotProtectionError(String(data.code)));
        }
      };
      window.addEventListener("message", onMessage);
      container.appendChild(iframe);
    });
  } finally {
    clearTimeout(timeout!);
    window.removeEventListener("message", onMessage!);
    iframe.remove();
  }
};

// createStreamApi asks for a "stream" response, so the body may be left as text
const parseDetail = (data: unknown) => {
  if (typeof data !== "string") return (data as any)?.detail;
  try {
    return JSON.parse(data)?.detail;
  } catch {
    return undefined;
  }
};
