import { setPassword } from "./employees.ts";
import { readNewPassword } from "./read-password.ts";
import { runEmployeeCommand } from "./run-command.ts";

await runEmployeeCommand("employee:set-password", async (db, username) => {
  const password = await readNewPassword();
  const employee = await setPassword(db, { username, password });
  return `Password of employee "${employee.username}" set, all their sessions ended`;
});
