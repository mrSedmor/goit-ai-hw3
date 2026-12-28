import { deactivateEmployee } from "./employees.ts";
import { runEmployeeCommand } from "./run-command.ts";

await runEmployeeCommand("employee:deactivate", (db, username) => {
  const employee = deactivateEmployee(db, username);
  return `Employee "${employee.username}" deactivated, all their sessions ended`;
});
