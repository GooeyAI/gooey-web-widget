import { useEffect, useId, useRef, useState } from "react";
import { addInlineStyle } from "src/addStyles";
import Button from "src/components/shared/Buttons/Button";
import checkIcon from "src/assets/figma/check.svg";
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
  description?: string;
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
  state,
  sendMessage,
}: UIToolProps<AskUserQuestionInputs>) {
  const { questions } = inputs;
  const cardId = useId();
  const [choices, setChoices] = useState<Choice[]>(() =>
    questions.map(() => EMPTY_CHOICE),
  );
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const hasDrawn = useRef(false);
  // After each pick or step change, bring the whole card into view; never on
  // first draw, so a new card doesn't move the list.
  useEffect(() => {
    if (!hasDrawn.current) {
      hasDrawn.current = true;
      return;
    }
    cardRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [step, choices]);
  // the message draws an answered card only when the reply has no text
  if (state === "closed") return <AskedQuestions questions={questions} />;
  if (submitted) return null;

  const current = Math.min(step, questions.length - 1);
  const isLast = current === questions.length - 1;
  const choice = choices[current] ?? EMPTY_CHOICE;
  const answered = questions.map((_, index) =>
    isAnswered(choices[index] ?? EMPTY_CHOICE),
  );
  const canSubmit = state === "open" && answered.every(Boolean);

  const updateChoice = (next: Choice, advance: boolean) => {
    setChoices((prev) =>
      questions.map((_, i) =>
        i === current ? next : (prev[i] ?? EMPTY_CHOICE),
      ),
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
    <div ref={cardRef} className="gooey-ask-card">
      <div className="gooey-ask-header">
        <div className="gooey-ask-steps">
          {questions.map((question, index) => (
            <button
              // order is the only identity a question has; the card is replaced whole
              key={index}
              type="button"
              className="gooey-ask-step"
              aria-current={index === current ? "step" : undefined}
              onClick={() => setStep(index)}
            >
              {index + 1}&nbsp;&nbsp;{question.header || "Question"}
            </button>
          ))}
        </div>
        {questions.length > 1 && (
          <span className="gooey-ask-progress">
            {current + 1} of {questions.length}
          </span>
        )}
      </div>
      <QuestionField
        // a fresh field per step, so the Other box never keeps the previous text
        key={current}
        name={`${cardId}-q${current}`}
        question={questions[current]}
        choice={choice}
        onChange={updateChoice}
      />
      <div className="gooey-ask-footer">
        {current > 0 && (
          <Button
            variant="contained"
            className="gooey-ask-button"
            onClick={() => setStep(current - 1)}
          >
            Back
          </Button>
        )}
        {isLast ? (
          <Button
            variant="contained"
            className="gooey-ask-button is-primary"
            onClick={submit}
            disabled={!canSubmit}
          >
            Submit
          </Button>
        ) : (
          <Button
            variant="contained"
            className="gooey-ask-button is-primary"
            onClick={() => setStep(current + 1)}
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
  choice,
  onChange,
}: {
  name: string;
  question: Question;
  choice: Choice;
  // advance: a single-select pick answers the question, so move to the next one
  onChange: (choice: Choice, advance: boolean) => void;
}) {
  const isMulti = question.multi_select === true;
  const inputType = isMulti ? "checkbox" : "radio";
  const legendId = `${name}-legend`;
  const descriptionId = `${name}-description`;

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

  // The box only shows once Other is picked; typing keeps it picked.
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
    <fieldset
      className="gooey-ask-body"
      aria-labelledby={legendId}
      aria-describedby={question.description ? descriptionId : undefined}
    >
      <div id={legendId} className="gooey-ask-text">
        {question.question}
      </div>
      {question.description && (
        <div id={descriptionId} className="gooey-ask-question-description">
          {question.description}
        </div>
      )}
      <div className="gooey-ask-options">
        {question.options.map((option, index) => (
          <OptionRow
            key={index}
            name={name}
            inputType={inputType}
            checked={choice.selected.includes(index)}
            label={option.label}
            description={option.description}
            onChange={() => toggleOption(index)}
          />
        ))}
        <OptionRow
          name={name}
          inputType={inputType}
          checked={choice.isOtherChosen}
          label="Other"
          onChange={toggleOther}
        />
        {choice.isOtherChosen && (
          <input
            type="text"
            // shown by the click on Other, so the user can type straight away
            autoFocus
            className="gooey-ask-other-input"
            aria-label={`Other answer: ${question.question}`}
            placeholder="Type your answer"
            maxLength={MAX_TEXT_LENGTH}
            value={choice.otherText}
            onChange={(event) => typeOther(event.target.value)}
          />
        )}
      </div>
    </fieldset>
  );
}

function OptionRow({
  name,
  inputType,
  checked,
  label,
  description,
  onChange,
}: {
  name: string;
  inputType: "checkbox" | "radio";
  checked: boolean;
  label: string;
  description?: string;
  onChange: () => void;
}) {
  return (
    <label className="gooey-ask-option">
      <input
        type={inputType}
        name={name}
        className="gooey-ask-native"
        checked={checked}
        onChange={onChange}
      />
      <span className={`gooey-ask-box is-${inputType}`} aria-hidden="true">
        {checked && inputType === "checkbox" && (
          <img src={checkIcon} width={12} height={12} alt="" />
        )}
      </span>
      <span className="gooey-ask-option-text">
        <span className="gooey-ask-label">{label}</span>
        {description && (
          <span className="gooey-ask-description">{description}</span>
        )}
      </span>
    </label>
  );
}

// What an answered card leaves behind when the reply has no text of its own.
function AskedQuestions({ questions }: { questions: Question[] }) {
  return (
    <div className="gooey-ask-asked">
      <p>Asked questions:</p>
      <ol>
        {questions.map((question, index) => (
          <li key={index}>{question.question}</li>
        ))}
      </ol>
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
  const { question, description, header, multi_select, options } =
    item as Record<string, unknown>;
  if (typeof question !== "string" || !question.trim()) return null;
  if (!Array.isArray(options)) return null;
  const parsedOptions = options
    .slice(0, MAX_OPTIONS)
    .map(parseOption)
    .filter((option): option is Option => option !== null);
  if (parsedOptions.length < MIN_OPTIONS) return null;
  return {
    question: question.slice(0, MAX_TEXT_LENGTH),
    description:
      typeof description === "string" && description.trim()
        ? description.slice(0, MAX_TEXT_LENGTH)
        : undefined,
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

// The card's own layout in skeleton bars: tabs, question, options, button.
function AskUserQuestionPlaceholder() {
  return (
    <div
      className="gooey-ask-card gooey-ask-placeholder"
      aria-busy="true"
      aria-label="Loading questions"
    >
      <div className="gooey-ask-header">
        <div className="gooey-ask-steps">
          <span className="gooey-skeleton-bar" />
          <span className="gooey-skeleton-bar" />
          <span className="gooey-skeleton-bar" />
        </div>
      </div>
      <div className="gooey-ask-body">
        <span className="gooey-skeleton-bar" />
        <div className="gooey-ask-options">
          {[0, 1, 2].map((index) => (
            <div key={index} className="gooey-ask-placeholder-option">
              <span className="gooey-skeleton-bar" />
              <span className="gooey-skeleton-bar" />
            </div>
          ))}
        </div>
      </div>
      <div className="gooey-ask-footer">
        <span className="gooey-skeleton-bar" />
      </div>
    </div>
  );
}

export const askUserQuestionTool: UITool<AskUserQuestionInputs> = {
  parse,
  Component: AskUserQuestion,
  Placeholder: AskUserQuestionPlaceholder,
  shows: "until-answered",
};
