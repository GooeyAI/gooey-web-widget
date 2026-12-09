import type { FC } from "react";

export interface UIToolProps<I> {
  inputs: I;
  returnValue: unknown;
  isRunning: boolean;
  // false on an older reply or while streaming: show the state, take no input
  isInteractive: boolean;
  sendMessage: (text: string) => void;
}

export interface UITool<I> {
  // The widget's own shape check and size cap, since the inputs come from the
  // model. null for a still-streaming string or a wrong shape; otherwise the
  // value with strings truncated and lists sliced to the limits.
  parse: (inputs: unknown) => I | null;
  Component: FC<UIToolProps<I>>;
}
