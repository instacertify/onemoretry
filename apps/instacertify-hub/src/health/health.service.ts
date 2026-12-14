import { Injectable } from "@nestjs/common";

export type CheckStatus = "ok" | "not_configured" | "error";

export type HealthReport = {
  status: "ok" | "error";
  service: "instacertify-hub";
  environment: string;
  checks: {
    process: "ok";
    database: CheckStatus;
    redis: CheckStatus;
  };
};

async function runCheck(
  configured: boolean,
  probe: () => Promise<boolean>,
): Promise<CheckStatus> {
  if (!configured) {
    return "not_configured";
  }
  try {
    return (await probe()) ? "ok" : "error";
  } catch {
    return "error";
  }
}

@Injectable()
export class HealthService {
  constructor(
    private readonly options: {
      environment: string;
      databaseConfigured: boolean;
      redisConfigured: boolean;
      probeDatabase: () => Promise<boolean>;
      probeRedis: () => Promise<boolean>;
    },
  ) {}

  async report(): Promise<HealthReport> {
    const [database, redis] = await Promise.all([
      runCheck(this.options.databaseConfigured, this.options.probeDatabase),
      runCheck(this.options.redisConfigured, this.options.probeRedis),
    ]);
    const status = database === "error" || redis === "error" ? "error" : "ok";

    return {
      status,
      service: "instacertify-hub",
      environment: this.options.environment,
      checks: {
        process: "ok",
        database,
        redis,
      },
    };
  }
}
