import { z } from "zod";

const envSchema = z.object({
  // Digits only: plain coercion would turn an empty PORT into 0.
  PORT: z
    .string()
    .regex(/^\d+$/, "Expected a port number")
    .transform(Number)
    .pipe(z.number().min(1).max(65535))
    .default(3000),
  HOST: z.string().min(1).default("127.0.0.1"),
  DATABASE_PATH: z.string().min(1).default("./data/inventory.db"),
  // No coercion: a typing mistake must not turn the protection off.
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
});

export type Config = {
  port: number;
  host: string;
  databasePath: string;
  cookieSecure: boolean;
};

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = envSchema.parse(env);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    databasePath: parsed.DATABASE_PATH,
    cookieSecure: parsed.COOKIE_SECURE,
  };
}
