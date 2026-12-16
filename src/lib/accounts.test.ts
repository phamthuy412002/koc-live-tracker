import { test } from "node:test";
import assert from "node:assert/strict";
import { isOwnerEmail, passwordProblem, safeNext } from "./accounts.ts";

test("only listed emails are owners", () => {
  process.env.KOC_ADMIN_EMAILS = " Boss@Example.com , ops@example.com";
  assert.equal(isOwnerEmail("boss@example.com"), true);
  assert.equal(isOwnerEmail("ops@example.com"), true);
  assert.equal(isOwnerEmail("staff@example.com"), false);
  process.env.KOC_ADMIN_EMAILS = "";
  assert.equal(isOwnerEmail(""), false);
});

test("redirects stay on this site", () => {
  assert.equal(safeNext("/samples"), "/samples");
  assert.equal(safeNext("//evil.com"), "/");
  assert.equal(safeNext("https://evil.com"), "/");
  assert.equal(safeNext("%2F%2Fevil.com"), "/");
  assert.equal(safeNext("/login?x=1"), "/");
  assert.equal(safeNext(""), "/");
});

test("passwords need 8 characters", () => {
  assert.ok(passwordProblem("1234567"));
  assert.equal(passwordProblem("12345678"), null);
});
