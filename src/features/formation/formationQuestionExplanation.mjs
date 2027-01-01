// Frozen IAE contract: ask/blocksSetUp and openPointIds remain server-owned.
// This presentation-only copy translates QuestionPlan reason codes, not trade facts.
const topicCopy = Object.freeze({
  SUBJECT: 'Let’s make clear what is being arranged.',
  MONEY: 'Let’s make clear what the money is for and what amount is being agreed.',
  CURRENCY: 'Let’s make sure everyone means the same currency.',
  DATE: 'Let’s make sure everyone is working with the same date.',
  TIMING: 'Let’s make clear when things need to happen.',
  RESPONSIBILITY: 'Let’s make sure everyone knows who is doing what.',
  INCLUSION: 'Let’s make clear what is and is not included.',
  ROLE: 'Let’s make clear the part each person will play.',
  PARTY: 'Let’s make clear who the arrangement is with.',
  OFFER_CHANGE: 'Let’s make sure you are working with the current offer.',
  SOURCE_TEXT: 'Let’s clarify what the information you brought in actually means.',
});
export function formationQuestionExplanation(question, openPoints = []) {
  if (question?.ask !== true) return null;
  const ids = Array.isArray(question.openPointIds) ? question.openPointIds : [];
  const linked = Array.isArray(openPoints) ? openPoints.filter(p => p && ids.includes(p.id)) : [];
  const topics = [...new Set(linked.map(p => p.topic).filter(t => typeof t === 'string' && Object.hasOwn(topicCopy, t)))];
  const context = ids.length > 0 && linked.length === ids.length && topics.length === 1
    ? topicCopy[topics[0]] : null;
  // Only approved prose, never an internal reason code or source-derived instruction.
  if (question.blocksSetUp === true) {
    return (context ? context + ' ' : '') + 'We need to settle this before setting up the Agreement.';
  }
  switch (question.reason) {
    case 'MATERIAL_GAP':
      return context ?? 'This helps make the Agreement clear enough for everyone to understand.';
    case 'CONFIRMATION_BLOCKER':
      // A reason code does not independently establish a block.
      return context ?? 'This helps clarify an outstanding point in your Agreement.';
    default:
      return context ?? 'This helps clarify an outstanding point in your Agreement.';
  }
}
