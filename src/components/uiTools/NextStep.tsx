import clsx from "clsx";
import { useState } from "react";
import { addInlineStyle } from "src/addStyles";
import IconClose from "src/assets/SvgIcons/IconClose";
import Button from "src/components/shared/Buttons/Button";
import IconButton from "src/components/shared/Buttons/IconButton";
import style from "./nextStep.scss?inline";
import { MAX_TEXT_LENGTH, type UITool, type UIToolProps } from "./types";

addInlineStyle(style);

const MAX_SUMMARY_LENGTH = 400;
const MAX_ACTIONS = 3;
const MAX_ACTION_LENGTH = 40;

interface NextStepInputs {
  summary: string;
  question: string;
  actions: string[];
}

// Uses the question card's text and button styles (askUserQuestion.scss).
function NextStep({ inputs, state, sendMessage }: UIToolProps<NextStepInputs>) {
  const { summary, question, actions } = inputs;
  // Set by X or a click: the card keeps what it said, without its buttons.
  const [isHandled, setHandled] = useState(false);
  const showActions = state !== "closed" && !isHandled;

  const choose = (action: string) => {
    if (state === "open" && sendMessage(action)) setHandled(true);
  };

  return (
    <div className="gooey-ask-card gooey-next-step">
      <div className="gooey-next-step-body">
        <div className="gooey-next-step-text">
          {summary && (
            <div className="gooey-ask-question-description gooey-next-step-summary">
              {summary}
            </div>
          )}
          <div className="gooey-ask-text">{question}</div>
        </div>
        {showActions && (
          <IconButton
            type="button"
            className="gooey-next-step-close"
            aria-label="Dismiss"
            onClick={() => setHandled(true)}
          >
            <IconClose size={16} />
          </IconButton>
        )}
      </div>
      {showActions && (
        <div className="gooey-next-step-actions">
          {actions.map((action, index) => (
            <Button
              // order is the only identity an action has; the card is replaced whole
              key={index}
              variant="contained"
              className={clsx("gooey-ask-button", index === 0 && "is-primary")}
              disabled={state !== "open"}
              onClick={() => choose(action)}
            >
              {action}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

// Runs on every render, so it must stay cheap and never throw.
function parse(inputs: unknown): NextStepInputs | null {
  if (typeof inputs !== "object" || inputs === null) return null;
  const { summary, question, actions } = inputs as Record<string, unknown>;
  if (typeof question !== "string" || !question.trim()) return null;
  if (!Array.isArray(actions)) return null;
  const labels = actions
    .filter((action): action is string => typeof action === "string")
    .filter((action) => action.trim() !== "")
    .slice(0, MAX_ACTIONS)
    .map((action) => action.slice(0, MAX_ACTION_LENGTH));
  if (labels.length === 0) return null;
  return {
    summary:
      typeof summary === "string" ? summary.slice(0, MAX_SUMMARY_LENGTH) : "",
    question: question.slice(0, MAX_TEXT_LENGTH),
    actions: labels,
  };
}

export const nextStepTool: UITool<NextStepInputs> = {
  parse,
  Component: NextStep,
};
