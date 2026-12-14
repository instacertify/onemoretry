import { connect, type Socket } from "node:net";

export function encodeRedisCommand(command: string): Buffer {
  const parts = command.split(" ");
  const lines = [`*${parts.length}`];
  for (const part of parts) {
    lines.push(`$${Buffer.byteLength(part)}`);
    lines.push(part);
  }
  return Buffer.from(`${lines.join("\r\n")}\r\n`);
}

export function isRedisPong(response: string): boolean {
  return response.includes("+PONG");
}

export function pingRedis(url: string, timeoutMs = 2000): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return Promise.resolve(false);
  }

  const port = parsed.port ? Number(parsed.port) : 6379;
  const host = parsed.hostname;
  if (!host || !Number.isInteger(port)) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) {
        return;
      }
      settled = true;
      socket.destroy();
      resolve(ok);
    };

    const socket: Socket = connect({ host, port });
    socket.setTimeout(timeoutMs);
    let buffer = "";

    socket.on("connect", () => {
      socket.write(encodeRedisCommand("PING"));
    });
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      if (isRedisPong(buffer)) {
        finish(true);
      }
    });
    socket.on("timeout", () => finish(false));
    socket.on("error", () => finish(false));
    socket.on("close", () => finish(false));
  });
}
