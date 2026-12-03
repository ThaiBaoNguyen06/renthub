import { expect, type Browser, type Page } from "@playwright/test";
import { E2E_DOMAIN, PASSWORD } from "./db";

export const uniqueEmail = (who: string) => `${who}-${Date.now().toString(36)}@${E2E_DOMAIN}`;

/** While a page streams in, its fallback and the real form exist side by side for a moment. */
export const settled = (page: Page) => expect(page.locator("form")).toHaveCount(1);

/** A fresh browser context (own cookies) logged in as `email`. */
export async function loginAs(browser: Browser, email: string, password = PASSWORD): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  page.on("dialog", (d) => d.accept()); // confirm() before publish / cancel
  await page.goto("/login");
  await settled(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  return page;
}

export async function register(browser: Browser, opts: { name: string; email: string; role: "host" | "client"; phone?: string }) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/register");
  await settled(page);
  await page.getByLabel("Họ tên").fill(opts.name);
  await page.getByLabel("Email").fill(opts.email);
  if (opts.phone) await page.getByLabel(/Số điện thoại/).fill(opts.phone);
  await page.getByLabel("Mật khẩu").fill(PASSWORD);
  await page.getByLabel(opts.role === "host" ? "Chủ nhà" : "Người thuê").check();
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page).toHaveURL(/\/login\?registered=1/);
  await page.context().close();
}

/** Shows the 404 page (wrong owner / wrong role), not the protected content. */
export async function expectNotFound(page: Page) {
  await expect(page.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
}

/** A small real JPEG drawn in the browser, so no binary fixture is needed. */
export async function makeJpeg(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 600;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 800, 600);
    grad.addColorStop(0, "#0f766e");
    grad.addColorStop(1, "#f59e0b");
    g.fillStyle = grad;
    g.fillRect(0, 0, 800, 600);
    g.fillStyle = "#fff";
    g.font = "bold 64px sans-serif";
    g.fillText("E2E", 320, 320);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  return Buffer.from(base64, "base64");
}
