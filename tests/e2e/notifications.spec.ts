// Spec §10: popups and the bell, for all four roles.
import { expect, test, type Page } from "@playwright/test";
import { E2E_TAG } from "./db";
import { loginAs, makeJpeg, register, settled, uniqueEmail } from "./helpers";

const popup = (page: Page, text: string) => page.getByRole("status").getByRole("link").filter({ hasText: text });
const bell = (page: Page) => page.getByRole("button", { name: "Thông báo", exact: true });
/** The bell asks the server right after it appears; only later events give popups. */
const bellReady = (page: Page) => page.waitForResponse((r) => r.url().endsWith("/api/notifications") && r.ok());

test("spec §10: each role is told about its own events", async ({ browser }) => {
  test.setTimeout(400_000);
  const title = `${E2E_TAG} Thông báo ${Date.now().toString(36)}`;
  const hostEmail = uniqueEmail("host");
  const clientEmail = uniqueEmail("client");
  await register(browser, { name: "Chủ nhà E2E", email: hostEmail, role: "host" });
  await register(browser, { name: "Khách E2E", email: clientEmail, role: "client", phone: "0908123456" });

  const host = await loginAs(browser, hostEmail);
  const agent = await loginAs(browser, "agent1@renthub.test");
  const otherAgent = await loginAs(browser, "agent2@renthub.test");
  const admin = await loginAs(browser, "admin@renthub.test");
  const client = await loginAs(browser, clientEmail);
  await Promise.all([
    ...[[agent, "/agent"], [otherAgent, "/agent/listings"], [admin, "/admin"]].map(([p, path]) =>
      Promise.all([bellReady(p as Page), (p as Page).goto(path as string)])),
  ]);

  await test.step("every agent hears about a new request", async () => {
    await host.goto("/host/requests/new");
    await settled(host);
    await host.getByLabel("Loại nhà").selectOption("apartment");
    await host.getByLabel("Phường").selectOption({ index: 1 });
    await host.getByLabel("Tiêu đề").fill(title);
    await host.getByLabel(/^Địa chỉ/).fill("12 Nguyễn Thị Thập");
    await host.getByLabel(/^Giá thuê/).fill("15.000.000");
    await host.getByLabel("Diện tích (m²)").fill("75");
    await host.getByLabel("Phòng ngủ").fill("2");
    await host.getByLabel("Phòng tắm").fill("2");
    await host.getByLabel("Mô tả").fill("Căn hộ thoáng mát, gần Lotte Mart, nội thất đầy đủ, có ban công nhìn ra sông.");
    await host.getByRole("button", { name: "Gửi hồ sơ" }).click();
    await expect(host).toHaveURL(/\/host\/requests\/[0-9a-f-]{36}$/);
    await host.goto("/host"); // not the page the next notifications are about
    await expect(popup(otherAgent, title)).toBeVisible({ timeout: 40_000 });
    await expect(popup(agent, title)).toContainText("Có hồ sơ nhà mới chờ nhận");
    await popup(agent, title).click();
    await expect(agent).toHaveURL(/\/agent\/requests\/[0-9a-f-]{36}$/);
  });

  await test.step("claiming tells the host and clears the queue for other agents", async () => {
    await agent.getByRole("button", { name: "Chấp nhận hồ sơ" }).click();
    await expect(agent.getByRole("button", { name: "Duyệt hồ sơ" })).toBeVisible();
    await expect(popup(host, "Môi giới đã nhận hồ sơ của bạn")).toBeVisible({ timeout: 40_000 });
    await Promise.all([bellReady(otherAgent), otherAgent.reload()]);
    await bell(otherAgent).click();
    await expect(otherAgent.getByRole("heading", { name: "Thông báo" })).toBeVisible();
    await expect(otherAgent.getByRole("link").filter({ hasText: title })).toHaveCount(0);
  });

  await test.step("publishing tells the host", async () => {
    await agent.getByRole("button", { name: "Duyệt hồ sơ" }).click();
    await agent.getByRole("button", { name: "Tạo tin đăng" }).click();
    await expect(agent).toHaveURL(/\/agent\/listings\/[0-9a-f-]{36}$/);
    await agent.getByLabel(/^Tên đường/).fill("Nguyễn Thị Thập");
    await agent.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(agent.getByRole("status").filter({ hasText: "Đã lưu" })).toBeVisible();
    await agent.locator('input[type="file"]').setInputFiles({ name: "e2e.jpg", mimeType: "image/jpeg", buffer: await makeJpeg(agent) });
    await expect(agent.getByText("Ảnh bìa")).toBeVisible({ timeout: 60_000 });
    await expect(agent.getByText("Đã đủ thông tin, có thể đăng.")).toBeVisible(); // the photo is saved
    await agent.getByRole("button", { name: "Đăng tin" }).click();
    await expect(agent.getByRole("button", { name: "Gỡ tin" })).toBeVisible();
    await expect(popup(host, "Nhà của bạn đã được đăng tin")).toBeVisible({ timeout: 40_000 });
  });

  await test.step("enquiry and messages, without a popup for the open conversation", async () => {
    await client.goto("/thue-nha-quan-7");
    await client.getByRole("link", { name: new RegExp(title.replace(/[[\]]/g, "\\$&")) }).first().click();
    await client.getByText("Nhắn tin hỏi môi giới").click();
    await client.getByLabel("Lời nhắn cho môi giới").fill("Chào bạn, mình muốn xem nhà vào thứ Bảy này.");
    await client.getByRole("button", { name: "Gửi yêu cầu liên hệ" }).click();
    await expect(client.getByText("Bạn đã gửi yêu cầu cho tin này")).toBeVisible();
    await expect(popup(agent, "Có khách liên hệ mới")).toBeVisible({ timeout: 40_000 });
    await popup(agent, "Có khách liên hệ mới").click();
    await expect(agent).toHaveURL(/\/agent\/enquiries\/[0-9a-f-]{36}$/);

    for (const text of ["Chào bạn, thứ Bảy được nhé.", "Bạn rảnh mấy giờ?"]) {
      await agent.getByLabel("Nhập tin nhắn").fill(text);
      await agent.getByRole("button", { name: "Gửi", exact: true }).click();
      await expect(agent.getByRole("log")).toContainText(text);
    }
    await expect(popup(client, "Tin nhắn mới")).toBeVisible({ timeout: 40_000 });
    await bell(client).click();
    await client.getByRole("link").filter({ hasText: "Tin nhắn mới (2)" }).last().click(); // two messages, one notification
    await expect(client).toHaveURL(/\/account\/enquiries\/[0-9a-f-]{36}$/);

    await client.getByLabel("Nhập tin nhắn").fill("10 giờ ạ.");
    await client.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(agent.getByRole("log")).toContainText("10 giờ ạ.", { timeout: 20_000 });
    await Promise.all([bellReady(agent), agent.waitForTimeout(21_000)]);
    await expect(popup(agent, "Tin nhắn mới")).toHaveCount(0);
  });

  await test.step("a report tells the admin, and nobody else", async () => {
    await client.goto("/account/reports");
    await client.getByLabel(/Lý do/).selectOption({ index: 1 });
    await client.getByLabel(/Mô tả|Nội dung/).fill("Báo cáo thử nghiệm của bài kiểm tra tự động.");
    await client.getByRole("button", { name: /Gửi báo cáo/ }).click();
    await expect(popup(admin, "Có báo cáo mới")).toBeVisible({ timeout: 40_000 });
    await expect(popup(agent, "Có báo cáo mới")).toHaveCount(0);
  });
});

test("notifications need a login", async ({ request }) => {
  expect((await request.post("/api/notifications", { data: {} })).status()).toBe(401);
});
