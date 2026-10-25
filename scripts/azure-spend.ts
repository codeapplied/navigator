// Azure spend for the Check button (#553): this month's spend against the budget, from the Consumption
// budgets lookup (`az rest .../providers/Microsoft.Consumption/budgets`). Prints one `Azure:` line.
//
// Currency (checked 2026-10-25): Azure states a budget's amount in the billing currency, which a Cost
// Management query shows is INR for this subscription. So `navigator-monthly` is ₹16 a month, not the
// USD 16 docs/vm-setup.md once said; the 80% and 100% alerts have been past for the whole month.
// The line says so while the budget is below what is spent.
//
// Run: bun scripts/azure-spend.ts

export interface Budget {
  name: string;
  properties: { amount: number; timeGrain: string; currentSpend?: { amount: number; unit: string } };
}

const money = (n: number, unit: string) => `${unit === "INR" ? "₹" : `${unit} `}${Math.round(n).toLocaleString("en-IN")}`;

export function spendLine(budgets: Budget[]): string {
  const b = budgets.find((x) => x.properties.timeGrain === "Monthly");
  const spent = b?.properties.currentSpend;
  if (!b || !spent) return "Azure: no monthly budget with a spend reading → check `az account show` and the Cost Management budgets in the portal";
  const pct = Math.round((spent.amount / b.properties.amount) * 100);
  const line = `Azure: ${money(spent.amount, spent.unit)} spent this month of a ${money(b.properties.amount, spent.unit)} budget (${b.name}, ${pct}%)`;
  return pct >= 80
    ? `${line} → over the budget's 80% alert; the budget is in the billing currency (${spent.unit}), so look at whether ${money(b.properties.amount, spent.unit)} is what was meant`
    : line;
}

if (import.meta.main) {
  const run = (cmd: string[]) => Bun.spawnSync(cmd);
  const sub = run(["az", "account", "show", "--query", "id", "-o", "tsv"]);
  if (sub.exitCode !== 0) {
    console.log(`Azure: az is not signed in → ${sub.stderr.toString().trim().split("\n")[0]}`);
    process.exit(0);
  }
  const id = sub.stdout.toString().trim();
  const r = run(["az", "rest", "--method", "get", "--url", `https://management.azure.com/subscriptions/${id}/providers/Microsoft.Consumption/budgets?api-version=2023-05-01`, "-o", "json"]);
  if (r.exitCode !== 0) console.log(`Azure: budget lookup failed → ${r.stderr.toString().trim().split("\n")[0]}`);
  else console.log(spendLine(JSON.parse(r.stdout.toString()).value ?? []));
}
