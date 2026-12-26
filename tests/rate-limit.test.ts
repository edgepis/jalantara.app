import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MemoryRateLimiter } from "../src/lib/rate-limit";

describe("MemoryRateLimiter", () => {
  it("allows up to limit and blocks subsequent requests within the window", () => {
    const limiter = new MemoryRateLimiter();
    const opts = { limit: 2, windowMs: 60_000 };

    const first = limiter.check("user-1", opts, 1000);
    assert.equal(first.allowed, true);
    assert.equal(first.remaining, 1);

    const second = limiter.check("user-1", opts, 2000);
    assert.equal(second.allowed, true);
    assert.equal(second.remaining, 0);

    const third = limiter.check("user-1", opts, 3000);
    assert.equal(third.allowed, false);
    assert.equal(third.remaining, 0);
    assert.ok(third.retryAfterSeconds >= 58);

    // Different key is independent
    const otherUser = limiter.check("user-2", opts, 3000);
    assert.equal(otherUser.allowed, true);

    // After window passes, user-1 is allowed again
    const afterWindow = limiter.check("user-1", opts, 62_000);
    assert.equal(afterWindow.allowed, true);
  });
});
