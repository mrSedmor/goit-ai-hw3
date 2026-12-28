import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { buffer } from "node:stream/consumers";

/**
 * Reads a new password. In a terminal, asks for it twice without showing it.
 * Otherwise reads all of stdin, without the trailing line break.
 */
export function readNewPassword(): Promise<string> {
  return process.stdin.isTTY ? askTwice() : readStdin();
}

async function askTwice(): Promise<string> {
  // Readline shows typed characters by writing them to its output.
  const discard = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  const readline = createInterface({
    input: process.stdin,
    output: discard,
    terminal: true,
    historySize: 0,
  });
  const lines = readline[Symbol.asyncIterator]();

  const ask = async (prompt: string): Promise<string> => {
    process.stderr.write(prompt);
    const line = await lines.next();
    process.stderr.write("\n");
    // Ctrl+C and Ctrl+D close the interface.
    if (line.done) throw new Error("Cancelled");
    return line.value;
  };

  try {
    const password = await ask("Password: ");
    if ((await ask("Repeat the password: ")) !== password) {
      throw new Error("The passwords do not match");
    }
    return password;
  } finally {
    readline.close();
  }
}

async function readStdin(): Promise<string> {
  const bytes = await buffer(process.stdin);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("The password on stdin is not valid UTF-8");
  }
  return text.replace(/\r?\n$/, "");
}
