import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AppModule } from "../app.module";

describe("health routes", () => {
  let app: INestApplication;

  beforeAll(async () => {
    delete process.env.HUB_DATABASE_URL;
    delete process.env.REDIS_URL;
    process.env.NODE_ENV = "test";
    process.env.HUB_PORT = "3001";

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it("returns ok on /health and /api/v1/health", async () => {
    for (const path of ["/health", "/api/v1/health"]) {
      const response = await request(app.getHttpServer()).get(path);
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        status: "ok",
        service: "instacertify-hub",
        checks: {
          process: "ok",
          database: "not_configured",
          redis: "not_configured",
        },
      });
    }
  });
});
