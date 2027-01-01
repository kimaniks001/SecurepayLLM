import type { FormationQuestion } from './view';

/** Explanation-only disclosure; no effect on question choice or authority. */
export function QuestionWhy({ question }: { question: FormationQuestion }) {
  if (!question.why) return null;
  return <details key={question.id} className="mt-2 text-[0.8rem] text-sand-700">
    <summary className="cursor-pointer py-2 text-forest-700">Why am I asking?</summary>
    <p className="leading-5">{question.why}</p>
  </details>;
}

/**
 * Phase 3 Human Experience — the server still owns the one material next question.
 * The UI does not add another workflow label around it; it simply asks the human.
 */
export function NextQuestion({ question, disabled, onAnswer }: {
  question: FormationQuestion | null;
  disabled: boolean;
  onAnswer: (text: string) => void;
}) {
  if (!question) return null;
  const chip = 'inline-flex min-h-11 items-center rounded-full border px-4 text-[0.85rem] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-300 disabled:opacity-50';
  return <div aria-labelledby="next-question-label">
    <p id="next-question-label" aria-live="polite" className="text-[1rem] leading-6 text-forest-900">{question.text}</p>
    {question.choices.length > 0 && <div role="group" aria-label="Quick answers" className="mt-3 flex flex-wrap gap-2">
      {question.choices.map(choice => <button key={choice} type="button" disabled={disabled} onClick={() => onAnswer(choice)}
        className={`${chip} border-forest-300 bg-white text-forest-800`}>{choice}</button>)}
      <button type="button" disabled={disabled} onClick={() => onAnswer("I don't know yet")} className={`${chip} border-cream-300 bg-transparent text-sand-700`}>I don’t know yet</button>
      <button type="button" disabled={disabled} onClick={() => onAnswer('Let’s decide that later')} className={`${chip} border-cream-300 bg-transparent text-sand-700`}>Decide later</button>
    </div>}
    <QuestionWhy question={question} />
  </div>;
}
