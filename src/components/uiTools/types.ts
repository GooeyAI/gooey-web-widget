import type { FC } from "react";

export interface UIToolProps<I> {
  inputs: I;
  returnValue: unknown;
  isRunning: boolean;
  // false on an older, answered or streaming reply: show the state, take no input
  isInteractive: boolean;
  // false when nothing was sent
  sendMessage: (text: string) => boolean;
}

export interface UITool<I> {
  // Shape check and size cap on model inputs: null for a wrong or still-streaming
  // shape, else the value with strings truncated and lists sliced to the limits.
  parse: (inputs: unknown) => I | null;
  Component: FC<UIToolProps<I>>;
  // When the card shows; always by default. "until-answered": only while it
  // takes input. "while-streaming": only while the reply streams.
  shows?: "until-answered" | "while-streaming";
}
