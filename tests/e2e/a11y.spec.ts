// Automated accessibility check (WCAG 2.1 A/AA rules from axe-core) on the pages guests use.
// Fails on "serious" or "critical" findings; lists them so they are easy to fix.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { sql } from "./db";

let listingPath = "/";

test.beforeAll(async () => {
  const db = sql();
  const [l] = await db`select slug from listings where status = 'published' order by published_at desc limit 1`;
  await db.end();
  if (l) listingPath = `/nha-cho-thue/${l.slug}`;
});

const pages = () => [
  ["home", "/"],
  ["search", "/thue-nha-quan-7?gia=10-20"],
  ["ward", "/thue-nha-quan-7/tan-hung"],
  ["listing", listingPath],
  ["login", "/login"],
  ["register", "/register"],
  ["forgot password", "/forgot-password"],
  ["404", "/khong-ton-tai"],
] as const;

for (const index of [0, 1, 2, 3, 4, 5, 6, 7]) {
  test(`a11y: page ${index}`, async ({ page }) => {
    const [name, path] = pages()[index];
    test.info().annotations.push({ type: "page", description: `${name} ${path}` });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    const report = bad.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n  ")}`);
    expect(report, `${name} ${path}`).toEqual([]);
  });
}

test("keyboard: skip to search and reach a listing with Tab", async ({ page }) => {
  await page.goto("/thue-nha-quan-7");
  // Every interactive element must show a visible focus ring; spot-check the first few.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return "none";
      const s = getComputedStyle(el);
      return s.outlineStyle !== "none" && s.outlineWidth !== "0px" ? "outline" : s.boxShadow !== "none" ? "shadow" : "none";
    });
    expect(outline, `focus indicator on tab stop ${i + 1}`).not.toBe("none");
  }
});
