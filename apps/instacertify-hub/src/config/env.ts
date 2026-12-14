export type HubEnv = {
  nodeEnv: string;
  port: number;
  databaseUrl?: string;
  redisUrl?: string;
  corsOrigins: string[];
};

function blankToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function readHubEnv(source: NodeJS.ProcessEnv = process.env): HubEnv {
  const port = Number(source.HUB_PORT ?? "3001");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("HUB_PORT must be an integer from 1 to 65535");
  }

  const corsOrigins = (source.HUB_CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return {
    nodeEnv: source.NODE_ENV ?? "development",
    port,
    databaseUrl: blankToUndefined(source.HUB_DATABASE_URL),
    redisUrl: blankToUndefined(source.REDIS_URL),
    corsOrigins,
  };
}
