import { buildApp } from "./app.js";
import { parseAllowedOrigins } from "./origins.js";

const production =
  process.env.NODE_ENV === "production" || process.env.PORT !== undefined;
const port = Number(
  process.env.PORT ?? process.env.MARKETPULSE_API_PORT ?? 3001,
);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT or MARKETPULSE_API_PORT must be a valid TCP port");
}

const originSetting = process.env.MARKETPULSE_ALLOWED_ORIGINS;
const app = buildApp({
  ...(production || originSetting
    ? { allowedOrigins: parseAllowedOrigins(originSetting) }
    : {}),
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void app.close().catch((error: unknown) => {
      app.log.error(error);
      process.exitCode = 1;
    });
  });
}

try {
  await app.listen({ host: production ? "0.0.0.0" : "127.0.0.1", port });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
  await app.close();
}
