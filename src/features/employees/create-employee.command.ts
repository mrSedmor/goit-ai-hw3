import { createEmployee } from "./employees.ts";
import { readNewPassword } from "./read-password.ts";
import { runEmployeeCommand } from "./run-command.ts";

await runEmployeeCommand("employee:create", async (db, username) => {
  const password = await readNewPassword();
  const employee = await createEmployee(db, { username, password });
  return `Employee "${employee.username}" created`;
});
