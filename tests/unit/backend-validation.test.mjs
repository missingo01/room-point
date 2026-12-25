import assert from "node:assert/strict";
import test from "node:test";
import { listingPageLimit, stringField } from "../../supabase/functions/_shared/validation.ts";

test("listing page size defaults, floors, and clamps", () => {
  for (const [input, expected] of [[null, 20], ["", 20], ["NaN", 20], ["Infinity", 20], ["-5", 1], ["3.8", 3], ["51", 50]]) {
    assert.equal(listingPageLimit(input), expected);
  }
});

test("request text is trimmed and must have a valid bounded length", () => {
  assert.equal(stringField(" room ", 4, 4), "room");
  assert.equal(stringField(" ", 1, 4), null);
  assert.equal(stringField("rooms", 1, 4), null);
  assert.equal(stringField(1234, 1, 4), null);
});
