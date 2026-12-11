import type { FC } from "react";

// The server's Text200: the longest text a card's arguments carry
export const MAX_TEXT_LENGTH = 200;

export interface UIToolProps<I> {
  inputs: I;
  returnValue: unknown;
  isRunning: boolean;
  // "pending": the reply still streams, so input can't be sent yet.
  // "open": takes input. "closed": an older or answered reply.
  state: "pending" | "open" | "closed";
  // false when nothing was sent
  sendMessage: (text: string) => boolean;
}

export interface UITool<I> {
  // Shape check and size cap on model inputs: null for a wrong or still-streaming
  // shape, else the value with strings truncated and lists sliced to the limits.
  parse: (inputs: unknown) => I | null;
  Component: FC<UIToolProps<I>>;
  // Drawn while the call's inputs still stream in; nothing when absent.
  Placeholder?: FC;
  // When the card shows; always by default. "until-answered": only while it
  // takes input. "while-streaming": only while the reply streams.
  shows?: "until-answered" | "while-streaming";
}
