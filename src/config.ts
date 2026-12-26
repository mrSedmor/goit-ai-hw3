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
});

export type Config = {
  port: number;
  host: string;
  databasePath: string;
};

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = envSchema.parse(env);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    databasePath: parsed.DATABASE_PATH,
  };
}
