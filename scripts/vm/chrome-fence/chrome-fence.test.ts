// #956: the Chrome port fence files say what the issue's Done-when asks. The kernel check itself (curl refused from
// joy, answered from navi-browse) needs root and the live tunnel: docs/vm-setup.md, The Chrome port fence.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = import.meta.dir;
const rule = readFileSync(join(dir, "chrome-fence.nft"), "utf8").split("\n").filter((l) => !l.startsWith("#")).join("\n");
const unit = readFileSync(join(dir, "chrome-fence.service"), "utf8");

test("the rule refuses every user but navi-browse on both ports, over IPv4 and IPv6 loopback", () => {
  for (const daddr of ["ip daddr 127.0.0.1", "ip6 daddr ::1"]) {
    const line = rule.split("\n").find((l) => l.includes(daddr));
    expect(line).toContain("tcp dport { 9222, 9224 }");
    expect(line).toContain('meta skuid != "navi-browse"');
    expect(line).toContain("reject");
  }
});

test("the rule hooks output and replaces its own table, so a reload never stacks rules", () => {
  expect(rule).toContain("hook output");
  expect(rule.indexOf("delete table inet navi_chrome_fence")).toBeGreaterThan(rule.indexOf("table inet navi_chrome_fence\n"));
});

test("the unit loads this rule at boot and removes only its own table", () => {
  expect(unit).toContain("ExecStart=/usr/sbin/nft -f /etc/nftables.d/navi-chrome-fence.nft");
  expect(unit).toContain("ExecStop=/usr/sbin/nft delete table inet navi_chrome_fence");
  expect(unit).toContain("WantedBy=multi-user.target");
  expect(unit).not.toContain("flush ruleset");
});
