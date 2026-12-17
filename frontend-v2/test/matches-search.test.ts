import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesSearch } from "../app/utils/matchesSearch.ts";

describe("matchesSearch", () => {
  it("matches case-insensitively across values and trims the query", () => {
    assert.equal(matchesSearch("  mNl ", ["Manila", "MNL"]), true);
    assert.equal(matchesSearch("ilo", ["Manila", "MNL"]), false);
  });

  it("treats a blank query as a match and ignores missing values", () => {
    assert.equal(matchesSearch("  ", [null, undefined]), true);
    assert.equal(matchesSearch("ceb", [null, undefined, "CEB"]), true);
  });
});
