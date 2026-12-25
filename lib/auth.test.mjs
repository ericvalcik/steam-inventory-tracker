import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { isAuthorized, isCronAuthorized } from "./auth.ts";

const saved = { ...process.env };
beforeEach((t) => t.mock?.method(console, "error", () => {}));
afterEach(() => {
  process.env = { ...saved };
});

function setEnv(vars) {
  for (const name of ["AUTH_TOKEN", "CRON_SECRET", "NODE_ENV"]) delete process.env[name];
  Object.assign(process.env, vars);
}

test("a missing or empty AUTH_TOKEN denies everyone in production", () => {
  for (const vars of [{}, { AUTH_TOKEN: "" }]) {
    setEnv({ NODE_ENV: "production", ...vars });
    for (const cookie of [undefined, "", "undefined"]) {
      assert.equal(isAuthorized(cookie), false);
    }
  }
});

test("a missing AUTH_TOKEN is fine under next dev", () => {
  setEnv({ NODE_ENV: "development" });
  assert.equal(isAuthorized(undefined), true);
});

test("only the exact token gets in, in every environment", () => {
  for (const NODE_ENV of ["production", "development"]) {
    setEnv({ NODE_ENV, AUTH_TOKEN: "test-token" });
    assert.equal(isAuthorized("test-token"), true);
    for (const cookie of [undefined, "", "test-toke", "test-token2"]) {
      assert.equal(isAuthorized(cookie), false);
    }
  }
});

test("the cron needs CRON_SECRET to be set and to match", () => {
  setEnv({ NODE_ENV: "production" });
  assert.equal(isCronAuthorized("Bearer undefined"), false);
  assert.equal(isCronAuthorized("Bearer "), false);
  assert.equal(isCronAuthorized(null), false);

  setEnv({ CRON_SECRET: "test-secret" });
  assert.equal(isCronAuthorized("Bearer test-secret"), true);
  assert.equal(isCronAuthorized("Bearer nope"), false);
  assert.equal(isCronAuthorized(null), false);
});
