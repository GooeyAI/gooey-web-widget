import { useId, useState } from "react";
import { addInlineStyle } from "src/addStyles";
import Button from "src/components/shared/Buttons/Button";
import { formatAnswers } from "./formatAnswers";
import style from "./askUserQuestion.scss?inline";
import type { UITool, UIToolProps } from "./types";

addInlineStyle(style);

const MAX_QUESTIONS = 4;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 4;
const MAX_HEADER_LENGTH = 12;
const MAX_TEXT_LENGTH = 200;

interface Option {
  label: string;
  description?: string;
}

interface Question {
  question: string;
  header: string;
  multi_select?: boolean;
  options: Option[];
}

interface AskUserQuestionInputs {
  questions: Question[];
}

// Option indices rather than labels, since a model may repeat a label.
interface Choice {
  selected: number[];
  isOtherChosen: boolean;
  otherText: string;
}

const EMPTY_CHOICE: Choice = {
  selected: [],
  isOtherChosen: false,
  otherText: "",
};

function AskUserQuestion({
  inputs,
  isInteractive,
  sendMessage,
}: UIToolProps<AskUserQuestionInputs>) {
  const { questions } = inputs;
  const cardId = useId();
  const [choices, setChoices] = useState<Choice[]>(() =>
    questions.map(() => EMPTY_CHOICE),
  );
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  if (!isInteractive || submitted) {
    return <AskedQuestions questions={questions} />;
  }

  const current = Math.min(step, questions.length - 1);
  const isLast = current === questions.length - 1;
  const choice = choices[current] ?? EMPTY_CHOICE;
  const canSubmit = questions.every((_, index) =>
    isAnswered(choices[index] ?? EMPTY_CHOICE),
  );

  const updateChoice = (next: Choice, advance: boolean) => {
    setChoices((prev) =>
      questions.map((_, i) => (i === current ? next : prev[i] ?? EMPTY_CHOICE)),
    );
    if (advance && !isLast) setStep(current + 1);
  };

  const submit = () => {
    if (!canSubmit) return;
    const sent = sendMessage(
      formatAnswers(
        questions,
        questions.map((question, index) =>
          toAnswer(question, choices[index] ?? EMPTY_CHOICE),
        ),
      ),
    );
    if (sent) setSubmitted(true);
  };

  return (
    <div className="gooey-ask-card">
      <QuestionField
        // a fresh field per step, so the Other box never keeps the previous text
        key={current}
        name={`${cardId}-q${current}`}
        question={questions[current]}
        progress={
          questions.length > 1 ? `${current + 1} of ${questions.length}` : ""
        }
        choice={choice}
        onChange={updateChoice}
      />
      <div className="gooey-ask-actions">
        {current > 0 && (
          <Button variant="text" onClick={() => setStep(current - 1)}>
            Back
          </Button>
        )}
        {isLast ? (
          <Button variant="filled" onClick={submit} disabled={!canSubmit}>
            Submit
          </Button>
        ) : (
          <Button
            variant="filled"
            onClick={() => setStep(current + 1)}
            disabled={!isAnswered(choice)}
          >
            Next
          </Button>
        )}
      </div>
    </div>
  );
}

function QuestionField({
  name,
  question,
  progress,
  choice,
  onChange,
}: {
  name: string;
  question: Question;
  progress: string;
  choice: Choice;
  // advance: a single-select pick answers the question, so move to the next one
  onChange: (choice: Choice, advance: boolean) => void;
}) {
  const isMulti = question.multi_select === true;
  const inputType = isMulti ? "checkbox" : "radio";
  const legendId = `${name}-legend`;

  const toggleOption = (index: number) => {
    if (!isMulti) {
      onChange({ ...choice, selected: [index], isOtherChosen: false }, true);
      return;
    }
    const selected = choice.selected.includes(index)
      ? choice.selected.filter((i) => i !== index)
      : [...choice.selected, index];
    onChange({ ...choice, selected }, false);
  };

  const toggleOther = () => {
    if (!isMulti) {
      onChange({ ...choice, selected: [], isOtherChosen: true }, false);
      return;
    }
    onChange({ ...choice, isOtherChosen: !choice.isOtherChosen }, false);
  };

  // Typing picks Other, which clears the options for a single-select question.
  const typeOther = (otherText: string) =>
    onChange(
      {
        selected: isMulti ? choice.selected : [],
        isOtherChosen: true,
        otherText,
      },
      false,
    );

  return (
    <fieldset className="gooey-ask-question" aria-labelledby={legendId}>
      <div id={legendId}>
        <div className="gooey-ask-heading">
          {question.header && (
            <span className="gooey-ask-chip">{question.header}</span>
          )}
          {progress && <span className="gooey-ask-progress">{progress}</span>}
        </div>
        <div className="gooey-ask-text">{question.question}</div>
      </div>
      {question.options.map((option, index) => (
        <label key={index} className="gooey-ask-option">
          <input
            type={inputType}
            name={name}
            checked={choice.selected.includes(index)}
            onChange={() => toggleOption(index)}
          />
          <span>
            <span className="gooey-ask-label">{option.label}</span>
            {option.description && (
              <span className="gooey-ask-description">
                {option.description}
              </span>
            )}
          </span>
        </label>
      ))}
      <label className="gooey-ask-option">
        <input
          type={inputType}
          name={name}
          checked={choice.isOtherChosen}
          onChange={toggleOther}
        />
        <span className="gooey-ask-label">Other</span>
      </label>
      <input
        type="text"
        className="gooey-ask-other-input"
        aria-label={`Other answer: ${question.question}`}
        placeholder="Type your answer"
        maxLength={MAX_TEXT_LENGTH}
        value={choice.otherText}
        onChange={(event) => typeOther(event.target.value)}
      />
    </fieldset>
  );
}

// Answered or older cards: the answers are in the user's next message.
function AskedQuestions({ questions }: { questions: Question[] }) {
  return (
    <div className="gooey-ask-card is-locked">
      {questions.map((question, index) => (
        <div key={index} className="gooey-ask-asked">
          {question.header && (
            <span className="gooey-ask-chip">{question.header}</span>
          )}
          <div className="gooey-ask-text">{question.question}</div>
        </div>
      ))}
    </div>
  );
}

function isAnswered(choice: Choice): boolean {
  return (
    choice.selected.length > 0 ||
    (choice.isOtherChosen && choice.otherText.trim() !== "")
  );
}

function toAnswer(question: Question, choice: Choice) {
  return {
    // option order, not click order
    selected: question.options
      .filter((_, index) => choice.selected.includes(index))
      .map((option) => option.label),
    other: choice.isOtherChosen ? choice.otherText : "",
  };
}

// Runs on every render, so it must stay cheap and never throw.
function parse(inputs: unknown): AskUserQuestionInputs | null {
  if (typeof inputs !== "object" || inputs === null) return null;
  const { questions } = inputs as Record<string, unknown>;
  if (!Array.isArray(questions)) return null;
  const parsed = questions
    .slice(0, MAX_QUESTIONS)
    .map(parseQuestion)
    .filter((question): question is Question => question !== null);
  if (parsed.length === 0) return null;
  return { questions: parsed };
}

function parseQuestion(item: unknown): Question | null {
  if (typeof item !== "object" || item === null) return null;
  const { question, header, multi_select, options } = item as Record<
    string,
    unknown
  >;
  if (typeof question !== "string" || !question.trim()) return null;
  if (!Array.isArray(options)) return null;
  const parsedOptions = options
    .slice(0, MAX_OPTIONS)
    .map(parseOption)
    .filter((option): option is Option => option !== null);
  if (parsedOptions.length < MIN_OPTIONS) return null;
  return {
    question: question.slice(0, MAX_TEXT_LENGTH),
    // a missing header only costs the chip, so keep the question
    header:
      typeof header === "string" ? header.slice(0, MAX_HEADER_LENGTH) : "",
    multi_select: multi_select === true,
    options: parsedOptions,
  };
}

function parseOption(item: unknown): Option | null {
  if (typeof item !== "object" || item === null) return null;
  const { label, description } = item as Record<string, unknown>;
  if (typeof label !== "string" || !label.trim()) return null;
  const option: Option = { label: label.slice(0, MAX_TEXT_LENGTH) };
  if (typeof description === "string" && description.trim()) {
    option.description = description.slice(0, MAX_TEXT_LENGTH);
  }
  return option;
}

export const askUserQuestionTool: UITool<AskUserQuestionInputs> = {
  parse,
  Component: AskUserQuestion,
};
