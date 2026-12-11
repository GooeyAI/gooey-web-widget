import type { ToolCall } from "src/components/shared/ToolCalls";
import { askUserQuestionTool } from "./AskUserQuestion";
import { nextStepTool } from "./NextStep";
import { todoListTool } from "./TodoList";
import type { UITool } from "./types";

// Each tool's input type differs, so the map's value type can't be one UITool<I>.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const UI_TOOLS: Record<string, UITool<any>> = {
  AskUserQuestion: askUserQuestionTool,
  NextStep: nextStepTool,
  TodoList: todoListTool,
};

function isRegistered(ui: string | undefined): ui is string {
  // own keys only: a model-chosen "constructor" must not match Object.prototype
  return !!ui && Object.prototype.hasOwnProperty.call(UI_TOOLS, ui);
}

/**
 * One call per registered `ui`, in call order: the latest drawable, else the
 * latest. Keeps the last good todo list on screen while its next update streams.
 */
export function splitUIToolCalls(toolCalls: ToolCall[]): {
  uiCalls: ToolCall[];
  otherCalls: ToolCall[];
} {
  const shownByUI = new Map<string, ToolCall>();
  const otherCalls: ToolCall[] = [];
  for (const toolCall of toolCalls) {
    if (!isRegistered(toolCall.ui)) {
      otherCalls.push(toolCall);
      continue;
    }
    const shown = shownByUI.get(toolCall.ui);
    if (!shown || isDrawable(toolCall) || !isDrawable(shown)) {
      shownByUI.set(toolCall.ui, toolCall);
    }
  }
  const uiCalls = toolCalls.filter(
    (toolCall) => !!toolCall.ui && shownByUI.get(toolCall.ui) === toolCall,
  );
  return { uiCalls, otherCalls };
}

function isDrawable(toolCall: ToolCall): boolean {
  return (
    !isErrorResult(toolCall.return_value) &&
    UI_TOOLS[toolCall.ui!].parse(toolCall.inputs) !== null
  );
}

// The server rejected the call's arguments, so the user never saw it.
export function isErrorResult(returnValue: unknown): boolean {
  return (
    typeof returnValue === "object" &&
    returnValue !== null &&
    Object.prototype.hasOwnProperty.call(returnValue, "error")
  );
}
