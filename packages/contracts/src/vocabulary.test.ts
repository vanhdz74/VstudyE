import test from "node:test";
import assert from "node:assert/strict";
import { parseVocabListText } from "./vocabulary.js";

test("parseVocabListText parses mixed formats accurately", () => {
  const raw = [
    "1. resilient - kiên cường - /rɪˈzɪl.jənt/",
    "ephemeral : thoáng qua",
    "ubiquitous = có mặt khắp nơi",
    "serendipity\tsự tình cờ may mắn",
    "invalid line without separator",
    "",
    "2) eloquent | hùng hồn",
  ].join("\n");

  const result = parseVocabListText(raw, "auto");

  assert.equal(result.items.length, 5);
  assert.equal(result.invalidLines.length, 1);
  assert.equal(result.invalidLines[0]?.lineNumber, 5);

  assert.deepEqual(result.items[0], {
    term: "resilient",
    meaning: "kiên cường",
    phonetic: "/rɪˈzɪl.jənt/",
    example: null,
    partOfSpeech: null,
  });
  assert.equal(result.items[1]?.term, "ephemeral");
  assert.equal(result.items[1]?.meaning, "thoáng qua");
  assert.equal(result.items[3]?.term, "serendipity");
  assert.equal(result.items[4]?.term, "eloquent");
  assert.equal(result.items[4]?.meaning, "hùng hồn");
});
