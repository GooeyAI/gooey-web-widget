import type { ToolCall } from "src/components/shared/ToolCalls";
import { askUserQuestionTool } from "./AskUserQuestion";
import { todoListTool } from "./TodoList";
import type { UITool } from "./types";

// Each tool's input type differs, so the map's value type can't be one UITool<I>.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const UI_TOOLS: Record<string, UITool<any>> = {
  AskUserQuestion: askUserQuestionTool,
  TodoList: todoListTool,
};

/**
 * Registered UI calls (the latest per `ui` only, in call order) apart from
 * everything else. A later call replaces an earlier one, e.g. an updated todo
 * list supersedes the last, so only one is drawn.
 */
function isRegistered(ui: string | undefined): ui is string {
  // own keys only: a model-chosen "constructor" must not match Object.prototype
  return !!ui && Object.prototype.hasOwnProperty.call(UI_TOOLS, ui);
}

export function splitUIToolCalls(toolCalls: ToolCall[]): {
  uiCalls: ToolCall[];
  otherCalls: ToolCall[];
} {
  const latestByUI = new Map<string, ToolCall>();
  const otherCalls: ToolCall[] = [];
  for (const toolCall of toolCalls) {
    if (isRegistered(toolCall.ui)) {
      latestByUI.set(toolCall.ui, toolCall);
    } else {
      otherCalls.push(toolCall);
    }
  }
  const uiCalls = toolCalls.filter(
    (toolCall) => !!toolCall.ui && latestByUI.get(toolCall.ui) === toolCall,
  );
  return { uiCalls, otherCalls };
}
