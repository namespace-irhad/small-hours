import assert from "node:assert/strict";
import test from "node:test";
import { joinEdits } from "../../scripts/hearth-context.mjs";

test("nearby presentation edits survive line-for-line even when the context repeats", () => {
  const base = "coat\npin\npin\ncloth\n";
  const a = { diff: "@@ -2 +2,2 @@", text: "coat\npress\nbrass\npin\ncloth\n" };
  const b = { diff: "@@ -3,0 +4 @@", text: "coat\npin\npin\nhem\ncloth\n" };
  const c = { diff: "@@ -2,0 +3 @@", text: "coat\npin\nkey\npin\ncloth\n" };
  assert.equal(joinEdits("coat", base, [b, c, a]), "coat\npress\nbrass\nkey\npin\nhem\ncloth\n");
  assert.throws(() => joinEdits("coat", base, [{ ...a, diff: "@@ -2 +2 @@" }]), /Incomplete/);
  assert.throws(() => joinEdits("coat", base, [a, { ...a, text: a.text.replace("brass", "copper") }]), /Both tracks/);
  assert.throws(() => joinEdits("coat", base, [c, { ...c, text: c.text.replace("key", "spool") }]), /Both tracks/);
});
