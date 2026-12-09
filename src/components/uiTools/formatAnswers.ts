export interface Answer {
  selected: string[];
  other: string;
}

/**
 * The reply sent for an answered question card, one block per question:
 * `Q: <question>` then `A: <labels>[; Other: <text>]`.
 */
export function formatAnswers(
  questions: { question: string }[],
  answers: Answer[],
): string {
  return questions
    .map((question, index) => {
      const answer = answers[index] ?? { selected: [], other: "" };
      return `Q: ${question.question}\nA: ${formatAnswer(answer)}`;
    })
    .join("\n\n");
}

function formatAnswer({ selected, other }: Answer): string {
  const parts = selected.length > 0 ? [selected.join(", ")] : [];
  const otherText = other.trim();
  if (otherText) parts.push(`Other: ${otherText}`);
  return parts.join("; ");
}
