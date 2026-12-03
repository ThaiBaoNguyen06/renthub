// Spec §6 acceptance flow, end to end in a real browser:
// Host registers → submits a request → Agent requests changes → Host resubmits → Agent approves
// → creates and publishes a listing → Client finds it and sends an enquiry → Agent handles it.
import { expect, test } from "@playwright/test";
import { E2E_TAG } from "./db";
import { loginAs, makeJpeg, register, settled, uniqueEmail } from "./helpers";

test("spec §6: request → review → listing → enquiry", async ({ browser }) => {
  test.setTimeout(300_000);
  const run = Date.now().toString(36);
  const title = `${E2E_TAG} Căn hộ 2PN ${run}`;
  const finalTitle = `${title} view sông`;
  const hostEmail = uniqueEmail("host");
  const clientEmail = uniqueEmail("client");
  const clientName = `Khách E2E ${run}`;
  const hostName = `Chủ nhà E2E ${run}`;

  // ---- Host registers and submits a request ----
  await test.step("host registers and submits a request", async () => {
    await register(browser, { name: hostName, email: hostEmail, role: "host" });
  });
  const host = await loginAs(browser, hostEmail);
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
  const requestPath = new URL(host.url()).pathname;
  const requestId = requestPath.split("/").pop()!;
  await expect(host.getByText("Chờ tiếp nhận").first()).toBeVisible();

  // ---- Agent claims and asks for changes (reason required) ----
  const agent = await loginAs(browser, "agent1@renthub.test");
  await test.step("agent claims and requests changes", async () => {
    await agent.goto(`/agent/requests/${requestId}`);
    await agent.getByRole("button", { name: "Chấp nhận hồ sơ" }).click();
    await expect(agent.getByRole("button", { name: "Duyệt hồ sơ" })).toBeVisible();
    await agent.getByLabel("Yêu cầu chỉnh sửa").fill("Vui lòng bổ sung hướng nhà vào tiêu đề.");
    await agent.getByRole("button", { name: "Yêu cầu chỉnh sửa" }).click();
    await expect(agent.getByText("Cần chỉnh sửa").first()).toBeVisible();
  });

  // ---- Host sees the reason, edits and resubmits ----
  await test.step("host edits and resubmits", async () => {
    await host.reload();
    await expect(host.getByText("Vui lòng bổ sung hướng nhà vào tiêu đề.").first()).toBeVisible();
    await host.getByRole("link", { name: "Sửa hồ sơ" }).click();
    await host.getByLabel("Tiêu đề").fill(finalTitle);
    await host.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(host).toHaveURL(new RegExp(`${requestPath}$`));
    await host.getByRole("button", { name: "Gửi lại cho môi giới" }).click();
    // Wait for the saved history row by the host (the claim already added an "Đang xem xét" row by the
    // agent, and the button changes label while pending), so the agent never reloads too early.
    await expect(host.getByRole("listitem").filter({ hasText: "Đang xem xét" }).filter({ hasText: hostName })).toBeVisible();
  });

  // ---- Agent approves, creates the listing, adds a photo, publishes ----
  await test.step("agent approves, creates and publishes the listing", async () => {
    await agent.reload();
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
  });

  // ---- Client finds it through search and sends an enquiry ----
  await test.step("client finds the listing and sends an enquiry", async () => {
    await register(browser, { name: clientName, email: clientEmail, role: "client", phone: "0908123456" });
  });
  const client = await loginAs(browser, clientEmail);
  await test.step("client sends an enquiry", async () => {
    await client.goto("/thue-nha-quan-7"); // public cache was refreshed by publish (updateTag)
    await client.getByRole("link", { name: new RegExp(finalTitle.replace(/[[\]]/g, "\\$&")) }).first().click();
    await expect(client.getByRole("heading", { level: 1, name: finalTitle })).toBeVisible();
    await client.getByText("Nhắn tin hỏi môi giới").click(); // the booking form above has its own phone field
    await expect(client.getByLabel("Số điện thoại liên hệ").last()).toHaveValue("0908123456"); // pre-filled from the profile
    await client.getByLabel("Lời nhắn cho môi giới").fill("Chào bạn, mình muốn xem nhà vào thứ Bảy này.");
    await client.getByRole("button", { name: "Gửi yêu cầu liên hệ" }).click();
    await expect(client.getByText("Bạn đã gửi yêu cầu cho tin này")).toBeVisible();
  });

  // ---- Agent handles it: new → contacted → closed ----
  await test.step("agent handles the enquiry", async () => {
    await agent.goto("/agent/enquiries");
    const item = agent.locator("li").filter({ hasText: clientName });
    await expect(item).toContainText("0908123456");
    await expect(item).toContainText("Mới");

    // Spec §5 "Messages": the first reply marks it contacted, and both sides see new messages without reloading.
    await item.getByRole("link", { name: "Trả lời" }).click();
    await agent.getByLabel("Nhập tin nhắn").fill("Chào bạn, 9 giờ sáng thứ Bảy được không?");
    await agent.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(agent.getByRole("log")).toContainText("9 giờ sáng thứ Bảy");
    await expect(agent.getByText("Đã liên hệ", { exact: true })).toBeVisible();

    await client.reload();
    await client.getByRole("link", { name: "Xem cuộc trò chuyện" }).click();
    await expect(client.getByRole("log")).toContainText("9 giờ sáng thứ Bảy");
    await client.getByLabel("Nhập tin nhắn").fill("Được ạ, hẹn gặp bạn.");
    await client.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(agent.getByRole("log")).toContainText("Được ạ, hẹn gặp bạn.", { timeout: 20_000 });

    await agent.goto("/agent/enquiries");
    await item.getByRole("button", { name: "Đóng yêu cầu" }).click();
    await expect(item).toContainText("Đã đóng");
  });

  // ---- Client sees the outcome ----
  await client.goto("/account/enquiries");
  await expect(client.locator("li").filter({ hasText: finalTitle })).toContainText("Đã đóng");
});
