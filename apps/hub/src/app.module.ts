import { Module } from "@nestjs/common";

import { readHubEnv } from "./config/env";
import { HealthController } from "./health/health.controller";
import { HealthService } from "./health/health.service";
import { pingPostgres } from "./probes/postgres-ping";
import { pingRedis } from "./probes/redis-ping";

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: HealthService,
      useFactory: () => {
        const env = readHubEnv();
        return new HealthService({
          environment: env.nodeEnv,
          databaseConfigured: Boolean(env.databaseUrl),
          redisConfigured: Boolean(env.redisUrl),
          probeDatabase: () =>
            env.databaseUrl
              ? pingPostgres(env.databaseUrl)
              : Promise.resolve(false),
          probeRedis: () =>
            env.redisUrl ? pingRedis(env.redisUrl) : Promise.resolve(false),
        });
      },
    },
  ],
})
export class AppModule {}
