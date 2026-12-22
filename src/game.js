/**
 * Pure game state for 夜巡 NOC. UI never decides whether an answer is right:
 * everything flows through these small, testable transitions.
 */
import { CASES, RULES, ENDINGS } from "./cases.js";

export function createGame(cases = CASES) {
  return {
    caseIndex: 0,
    phase: "investigating",
    score: 0,
    attempts: 0,
    wrongChoices: [],
    lastOutcome: null,
    solved: [],
    totalCases: cases.length,
  };
}

export function currentCase(state, cases = CASES) {
  return cases[state.caseIndex];
}

/**
 * Choose one of the four response actions.
 * Wrong actions are one-shot per ticket; the first correct try is worth 100,
 * and every earlier wrong guess costs 25 (applied to this ticket's reward).
 */
export function chooseAction(state, actionId, cases = CASES) {
  if (state.phase !== "investigating") {
    return { state, event: { type: "inactive" } };
  }
  const ticket = currentCase(state, cases);
  const action = ticket.actions.find((item) => item.id === actionId);
  if (!action) return { state, event: { type: "unknown" } };
  if (state.wrongChoices.includes(actionId)) {
    return { state, event: { type: "repeat", actionId } };
  }
  if (action.correct) {
    const penalty = state.attempts * RULES.wrongPenalty;
    const earned = Math.max(0, RULES.pointsPerCase - penalty);
    const solvedEntry = {
      caseId: ticket.id,
      ticket: ticket.ticket,
      time: ticket.time,
      headline: ticket.headline,
      points: earned,
      attempts: state.attempts + 1,
      penalties: state.attempts,
    };
    const next = {
      ...state,
      phase: "resolved",
      score: state.score + earned,
      lastOutcome: { kind: "correct", actionId, earned, penalty },
      solved: [...state.solved, solvedEntry],
    };
    return { state: next, event: { type: "correct", actionId, earned, penalty } };
  }
  const feedback = action.feedback || "这条思路没有奏效，再听听数据在说什么。";
  const next = {
    ...state,
    attempts: state.attempts + 1,
    wrongChoices: [...state.wrongChoices, actionId],
    lastOutcome: { kind: "wrong", actionId, feedback },
  };
  return { state: next, event: { type: "wrong", actionId, feedback, penalty: RULES.wrongPenalty } };
}

/** Move from a closed ticket to the next one, or finish the shift. */
export function advanceCase(state) {
  if (state.phase !== "resolved") return state;
  const isLast = state.caseIndex >= state.totalCases - 1;
  if (isLast) return { ...state, phase: "finished" };
  return {
    ...state,
    caseIndex: state.caseIndex + 1,
    phase: "investigating",
    attempts: 0,
    wrongChoices: [],
    lastOutcome: null,
  };
}

export function endingFor(score, endings = ENDINGS) {
  return endings.find((ending) => score >= ending.min);
}

export function maxScore(cases = CASES) {
  return cases.length * RULES.pointsPerCase;
}

export function shareText(state, title) {
  const lines = state.solved.map(
    (entry, index) => `${String(index + 1).padStart(2, "0")} ${entry.ticket} · ${entry.points} 分 · ${entry.attempts - 1} 次误判`,
  );
  return [
    `夜巡 NOC · 今夜值班回执`,
    `${title.title}｜守护值 ${state.score} / ${maxScore()}`,
    ...lines,
    "校园网睡着了，它的心跳还在。",
  ].join("\n");
}
