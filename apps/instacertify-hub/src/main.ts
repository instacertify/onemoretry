import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import helmet from "helmet";

import { AppModule } from "./app.module";
import { readHubEnv } from "./config/env";

export async function bootstrap() {
  const env = readHubEnv();
  const app = await NestFactory.create(AppModule);
  app.use(helmet());
  app.enableCors({
    origin: env.corsOrigins.length > 0 ? env.corsOrigins : false,
  });
  await app.listen(env.port);
  return app;
}

if (require.main === module) {
  bootstrap().catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "Hub failed to start";
    console.error(message);
    process.exit(1);
  });
}
