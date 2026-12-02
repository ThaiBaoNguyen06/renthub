// Spec §8: the admin creates a one-time link, the user sets a new password, earlier logins end.
import { expect, test } from "@playwright/test";
import { loginAs, register, uniqueEmail } from "./helpers";

test("forgotten password: link from the admin, works once, logs other devices out", async ({ browser }) => {
  const email = uniqueEmail("forgot");
  const password = "mat-khau-moi-123";
  await register(browser, { name: "Người Quên Mật Khẩu", email, role: "client" });
  const oldDevice = await loginAs(browser, email);

  const admin = await loginAs(browser, "admin@renthub.test");
  await admin.goto("/admin/password-resets");
  await admin.getByLabel("Email tài khoản").fill(email);
  await admin.getByRole("button", { name: "Tìm tài khoản" }).click();
  await expect(admin.getByText("Người Quên Mật Khẩu")).toBeVisible();
  await admin.getByRole("button", { name: "Tạo link đặt lại" }).click();
  await expect(admin.getByLabel("Link đặt lại mật khẩu")).toHaveValue(/\/reset-password\//);
  const link = await admin.getByLabel("Link đặt lại mật khẩu").inputValue();

  const page = await (await browser.newContext()).newPage();
  await page.goto(link);
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill(password);
  await page.getByLabel("Nhập lại mật khẩu mới").fill(password);
  await page.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
  await expect(page).toHaveURL(/\/login\?reset=1/);

  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Link không còn dùng được" })).toBeVisible();

  await oldDevice.goto("/account");
  await expect(oldDevice).toHaveURL(/\/login/);
  await loginAs(browser, email, password);
});
