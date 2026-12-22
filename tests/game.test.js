import test from "node:test";
import assert from "node:assert/strict";

import { CASES, ZONES, RULES, ENDINGS } from "../src/cases.js";
import {
  createGame,
  currentCase,
  chooseAction,
  advanceCase,
  endingFor,
  maxScore,
  shareText,
} from "../src/game.js";

test("the shift has five varied, well-formed night tickets", () => {
  assert.equal(CASES.length, 5);
  assert.equal(new Set(CASES.map((item) => item.id)).size, CASES.length);
  assert.equal(new Set(CASES.map((item) => item.ticket)).size, CASES.length);
  const times = CASES.map((item) => item.time);
  const nightMinutes = times.map((time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return (hours < 12 ? hours + 24 : hours) * 60 + minutes;
  });
  assert.deepEqual(nightMinutes, [...nightMinutes].sort((a, b) => a - b), "tickets should arrive in night-shift order across midnight");
  assert.deepEqual(times, ["23:47", "00:12", "01:05", "02:00", "03:20"]);
  assert.equal(ZONES.length, 6);
  for (const ticket of CASES) {
    assert.ok(ticket.headline.length > 6 && ticket.story.length > 30);
    assert.match(ticket.severity, /^P[12]$/);
    assert.ok(ticket.severityLabel.length > 2 && ticket.zone.length > 1);
    assert.equal(ticket.signals.length, 4, "four vital signs per ticket");
    assert.equal(ticket.clues.length, 4, "four observations per ticket");
    assert.equal(ticket.actions.length, 4, "four response options per ticket");
    assert.equal(ticket.actions.filter((item) => item.correct === true).length, 1);
    assert.equal(new Set(ticket.actions.map((item) => item.id)).size, 4);
    assert.ok(ticket.actions.every((item) => item.text.length > 3 && item.detail.length > 2));
    assert.ok(ticket.actions.filter((item) => !item.correct).every((item) => item.feedback.length > 12));
    assert.ok(ticket.verdict.title.length > 4 && ticket.verdict.body.length > 40 && ticket.verdict.lesson.length > 20);
    assert.ok(ticket.signals.some((signal) => signal.status === "alert"), "each ticket should have something visibly wrong");
    assert.ok(ticket.signals.some((signal) => signal.status === "ok"), "each ticket should also contain reassuringly normal signals");
    assert.equal(Object.keys(ticket.zones).sort().join(","), ZONES.map((zone) => zone.id).sort().join(","));
    for (const zone of ZONES) {
      const state = ticket.zones[zone.id];
      assert.ok(["ok", "watch", "alert"].includes(state.status), `${ticket.id}/${zone.id} status`);
      assert.ok(typeof state.reading === "string" && state.reading.length >= 3);
    }
    for (const signal of ticket.signals) {
      assert.ok(["ok", "warn", "alert"].includes(signal.status));
      assert.ok(signal.trend.length >= 6 && signal.trend.every(Number.isFinite));
      assert.ok(typeof signal.value === "string" && typeof signal.unit === "string");
      assert.ok(signal.label.length > 2 && signal.delta.length > 1);
    }
    assert.ok(ticket.clues.every((clue) => /^\d\d:\d\d · /.test(clue)), "each observation has a timestamp and a dot");
  }
});

test("a new game starts at ticket zero with nothing solved and zero score", () => {
  const state = createGame();
  assert.equal(state.caseIndex, 0);
  assert.equal(state.phase, "investigating");
  assert.equal(state.score, 0);
  assert.equal(state.attempts, 0);
  assert.deepEqual(state.wrongChoices, []);
  assert.deepEqual(state.solved, []);
  assert.equal(state.totalCases, CASES.length);
  assert.equal(currentCase(state), CASES[0]);
  assert.equal(maxScore(), 500);
  assert.equal(state.lastOutcome, null);
});

test("wrong choices cost a life, explain the consequence, and cannot be repeated", () => {
  const state = createGame();
  const ticket = currentCase(state);
  const wrong = ticket.actions.find((action) => !action.correct);
  const before = JSON.stringify(state);
  const { state: after, event } = chooseAction(state, wrong.id);
  assert.equal(JSON.stringify(state), before, "chooseAction must not mutate its input");
  assert.equal(event.type, "wrong");
  assert.equal(event.actionId, wrong.id);
  assert.equal(event.penalty, RULES.wrongPenalty);
  assert.equal(event.feedback, wrong.feedback);
  assert.equal(after.phase, "investigating");
  assert.equal(after.score, 0);
  assert.equal(after.attempts, 1);
  assert.deepEqual(after.wrongChoices, [wrong.id]);
  assert.equal(after.lastOutcome.kind, "wrong");
  assert.equal(after.lastOutcome.feedback, wrong.feedback);
  assert.equal(after.solved.length, 0);

  const repeated = chooseAction(after, wrong.id);
  assert.equal(repeated.event.type, "repeat");
  assert.equal(repeated.state, after);
  assert.equal(chooseAction(after, "not-a-choice").event.type, "unknown");
  assert.equal(chooseAction(after, "not-a-choice").state, after);
});

test("a correct choice closes the ticket, awards the remaining points, and does not mutate the past", () => {
  let state = createGame();
  const ticket = currentCase(state);
  const wrong = ticket.actions.find((action) => !action.correct);
  const correct = ticket.actions.find((action) => action.correct);
  state = chooseAction(state, wrong.id).state;
  state = chooseAction(state, correct.id).state;
  assert.equal(state.phase, "resolved");
  assert.equal(state.score, 75);
  assert.equal(state.lastOutcome.kind, "correct");
  assert.equal(state.lastOutcome.earned, 75);
  assert.equal(state.lastOutcome.penalty, 25);
  assert.equal(state.solved.length, 1);
  assert.deepEqual(state.solved[0], {
    caseId: ticket.id,
    ticket: ticket.ticket,
    time: ticket.time,
    headline: ticket.headline,
    points: 75,
    attempts: 2,
    penalties: 1,
  });
  assert.equal(chooseAction(state, correct.id).event.type, "inactive");
});

test("advanceCase moves on, clears the scratchpad, and finishes after the fifth ticket", () => {
  let state = createGame();
  for (let index = 0; index < CASES.length; index++) {
    assert.equal(state.caseIndex, index);
    assert.equal(state.phase, "investigating");
    const ticket = currentCase(state);
    const correct = ticket.actions.find((action) => action.correct);
    const wrong = ticket.actions.find((action) => !action.correct);
    state = chooseAction(state, wrong.id).state;
    state = chooseAction(state, correct.id).state;
    assert.equal(state.phase, "resolved");
    state = advanceCase(state);
    if (index < CASES.length - 1) {
      assert.equal(state.phase, "investigating");
      assert.equal(state.caseIndex, index + 1);
      assert.equal(state.attempts, 0);
      assert.deepEqual(state.wrongChoices, []);
      assert.equal(state.lastOutcome, null);
      assert.equal(state.solved.length, index + 1);
    } else {
      assert.equal(state.phase, "finished");
      assert.equal(state.solved.length, CASES.length);
    }
  }
  assert.equal(state.score, 5 * 75);
  assert.equal(advanceCase(state), state);
  assert.equal(chooseAction(state, "a").event.type, "inactive");
});

test("a flawless night earns a perfect 500 and the top ending", () => {
  let state = createGame();
  for (let index = 0; index < CASES.length; index++) {
    const correct = currentCase(state).actions.find((action) => action.correct);
    state = chooseAction(state, correct.id).state;
    assert.equal(state.lastOutcome.earned, 100);
    state = advanceCase(state);
  }
  assert.equal(state.phase, "finished");
  assert.equal(state.score, 500);
  assert.equal(state.solved.every((entry) => entry.points === 100 && entry.attempts === 1 && entry.penalties === 0), true);
  assert.equal(endingFor(state.score).title, "夜巡局的镇校之宝");
});

test("the worst night is survivable, never negative, and points to a learning ending", () => {
  let state = createGame();
  for (let index = 0; index < CASES.length; index++) {
    const ticket = currentCase(state);
    for (const action of ticket.actions.filter((item) => !item.correct)) {
      const result = chooseAction(state, action.id);
      assert.equal(result.event.type, "wrong");
      state = result.state;
    }
    assert.equal(state.attempts, 3);
    const correct = ticket.actions.find((action) => action.correct);
    state = chooseAction(state, correct.id).state;
    assert.equal(state.lastOutcome.earned, 25);
    assert.equal(state.lastOutcome.penalty, 75);
    assert.equal(state.solved.at(-1).penalties, 3);
    state = advanceCase(state);
  }
  assert.equal(state.score, 125);
  assert.equal(state.phase, "finished");
  assert.equal(endingFor(state.score).title, "刚上岗的夜猫子");
  assert.ok(state.score >= 0);
});

test("all four ending bands have exact boundaries and the receipt sums up the night", () => {
  assert.equal(endingFor(500).min, 470);
  assert.equal(endingFor(470).title, "夜巡局的镇校之宝");
  assert.equal(endingFor(469).title, "校园网的神探");
  assert.equal(endingFor(400).title, "校园网的神探");
  assert.equal(endingFor(399).title, "稳得一批的守夜人");
  assert.equal(endingFor(300).title, "稳得一批的守夜人");
  assert.equal(endingFor(299).title, "刚上岗的夜猫子");
  assert.equal(endingFor(0).title, "刚上岗的夜猫子");
  assert.equal(ENDINGS[0].line.length > 10, true);
  assert.equal(ENDINGS.at(-1).min, 0);

  let state = createGame();
  const ticket = currentCase(state);
  state = chooseAction(state, ticket.actions.find((action) => action.correct).id).state;
  const receipt = shareText(state, endingFor(state.score));
  assert.match(receipt, /夜巡 NOC · 今夜值班回执/);
  assert.match(receipt, /刚上岗的夜猫子｜守护值 100 \/ 500/);
  assert.match(receipt, /01 NOC-1047 · 100 分 · 0 次误判/);
  assert.match(receipt, /校园网睡着了，它的心跳还在。/);
});

test("each ticket's correct option is not always in the same position", () => {
  const correctPositions = CASES.map((ticket) => ticket.actions.findIndex((action) => action.correct));
  assert.ok(new Set(correctPositions).size >= 3, `positions: ${correctPositions}`);
  assert.deepEqual(CASES.map((ticket) => ticket.id), ["dorm-rush", "library-dns", "lab-storm", "core-heat", "library-dhcp"]);
});
