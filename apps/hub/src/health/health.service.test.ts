import { describe, expect, it, vi } from "vitest";

import { HealthService } from "./health.service";

describe("HealthService", () => {
  it("reports ok when database and redis are not configured", async () => {
    const service = new HealthService({
      environment: "test",
      databaseConfigured: false,
      redisConfigured: false,
      probeDatabase: vi.fn(async () => false),
      probeRedis: vi.fn(async () => false),
    });

    const report = await service.report();

    expect(report).toEqual({
      status: "ok",
      service: "instacertify-hub",
      environment: "test",
      checks: {
        process: "ok",
        database: "not_configured",
        redis: "not_configured",
      },
    });
  });

  it("reports error when a configured database probe fails", async () => {
    const report = await new HealthService({
      environment: "production",
      databaseConfigured: true,
      redisConfigured: true,
      probeDatabase: async () => false,
      probeRedis: async () => true,
    }).report();

    expect(report.status).toBe("error");
    expect(report.checks.database).toBe("error");
    expect(report.checks.redis).toBe("ok");
  });

  it("does not put secrets in the report", async () => {
    const report = await new HealthService({
      environment: "development",
      databaseConfigured: false,
      redisConfigured: false,
      probeDatabase: async () => true,
      probeRedis: async () => true,
    }).report();

    const serialized = JSON.stringify(report);
    expect(serialized).not.toMatch(/password|secret|token|postgres:\/\//i);
  });
});
