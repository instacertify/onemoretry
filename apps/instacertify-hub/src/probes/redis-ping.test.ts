import { describe, expect, it } from "vitest";

import { encodeRedisCommand, isRedisPong, pingRedis } from "./redis-ping";

describe("redis ping", () => {
  it("encodes a Redis PING command", () => {
    expect(encodeRedisCommand("PING").toString("utf8")).toBe(
      "*1\r\n$4\r\nPING\r\n",
    );
  });

  it("recognises a PONG reply", () => {
    expect(isRedisPong("+PONG\r\n")).toBe(true);
    expect(isRedisPong("-ERR\r\n")).toBe(false);
  });

  it("returns false for an unreachable redis", async () => {
    await expect(pingRedis("redis://127.0.0.1:1", 300)).resolves.toBe(false);
  });
});
