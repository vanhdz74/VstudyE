import test from "node:test";
import assert from "node:assert/strict";
import {
  buildQuizQuestion,
  evaluateRoundTransition,
  type QuizItemRecord,
} from "./quiz-engine.js";

function makeItem(id: string, term: string, meaning: string, overrides?: Partial<QuizItemRecord>): QuizItemRecord {
  return {
    id,
    sessionId: "sess-1",
    cardId: `card-${id}`,
    term,
    meaning,
    phonetic: null,
    roundNumber: 1,
    queueOrder: 0,
    questionDirection: "term_to_meaning",
    status: "pending",
    attempts: 0,
    wrongCount: 0,
    masteredOnRound: null,
    ...overrides,
  };
}

test("buildQuizQuestion generates 4 unique options including the correct answer", () => {
  const items = [
    makeItem("1", "apple", "quả táo"),
    makeItem("2", "banana", "quả chuối"),
    makeItem("3", "grape", "quả nho"),
    makeItem("4", "mango", "quả xoài"),
    makeItem("5", "pear", "quả lê"),
  ];

  const question = buildQuizQuestion(items[0]!, items, "en", "vi");
  assert.equal(question.prompt, "apple");
  assert.equal(question.options.length, 4);
  assert.ok(question.options.some((o) => o.id === "1" && o.label === "quả táo"));
  const uniqueLabels = new Set(question.options.map((o) => o.label));
  assert.equal(uniqueLabels.size, 4);
});

test("evaluateRoundTransition keeps round active while pending items remain", () => {
  const items = [
    makeItem("1", "a", "1", { status: "mastered", masteredOnRound: 1 }),
    makeItem("2", "b", "2", { status: "wrong_retry", wrongCount: 1 }),
    makeItem("3", "c", "3", { status: "pending", roundNumber: 1 }),
  ];

  const transition = evaluateRoundTransition(items, 1);
  assert.equal(transition.nextStatus, "active");
  assert.equal(transition.nextRound, 1);
  assert.equal(transition.roundJustFinished, false);
  assert.equal(transition.retryItemsToRequeue.length, 0);
});

test("evaluateRoundTransition requeues wrong items into Round 2 after finishing Round 1", () => {
  const items = [
    makeItem("1", "a", "1", { status: "mastered", masteredOnRound: 1 }),
    makeItem("2", "b", "2", { status: "wrong_retry", wrongCount: 1 }),
    makeItem("3", "c", "3", { status: "wrong_retry", wrongCount: 1 }),
  ];

  const transition = evaluateRoundTransition(items, 1, () => 0.42);
  assert.equal(transition.nextStatus, "active");
  assert.equal(transition.nextRound, 2);
  assert.equal(transition.roundJustFinished, true);
  assert.equal(transition.retryItemsToRequeue.length, 2);
  assert.deepEqual(
    transition.retryItemsToRequeue.map((x) => x.itemId).sort(),
    ["2", "3"]
  );
  assert.ok(transition.retryItemsToRequeue.every((x) => x.roundNumber === 2));
});

test("evaluateRoundTransition completes session when all items are mastered", () => {
  const items = [
    makeItem("1", "a", "1", { status: "mastered", masteredOnRound: 1 }),
    makeItem("2", "b", "2", { status: "mastered", masteredOnRound: 2 }),
  ];

  const transition = evaluateRoundTransition(items, 2);
  assert.equal(transition.nextStatus, "completed");
  assert.equal(transition.roundJustFinished, true);
  assert.equal(transition.retryItemsToRequeue.length, 0);
});
