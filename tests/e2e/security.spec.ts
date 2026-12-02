// Spec §6: "verify the system blocks access to other users' data and blocks invalid status
// transitions". Every attempt below must fail on the server, not just be hidden in the UI.
import { expect, test } from "@playwright/test";
import { E2E_TAG, sql } from "./db";
import { expectNotFound, loginAs, register, uniqueEmail } from "./helpers";

test.describe.configure({ mode: "serial" });
// Next.js also renders an empty role="alert" (its route announcer), so alert locators filter on text.

let requestId = "";
const hostA = uniqueEmail("host-a");
const hostB = uniqueEmail("host-b");

test.beforeAll(async ({ browser }) => {
  await register(browser, { name: "Chủ nhà A", email: hostA, role: "host" });
  await register(browser, { name: "Chủ nhà B", email: hostB, role: "host" });
  // A pending request owned by host A, inserted directly to keep this spec fast.
  const db = sql();
  const [[owner], [ward]] = await Promise.all([
    db`select id from users where email = ${hostA}`,
    db`select id from wards order by sort_order limit 1`,
  ]);
  const [req] = await db`
    insert into property_requests (host_id, status, property_type, title, address_line, ward_id, monthly_price, host_notes)
    values (${owner.id}, 'pending', 'house', ${`${E2E_TAG} Nhà riêng bảo mật`}, '7 Đường Riêng Tư', ${ward.id}, 9000000, 'GHI CHU RIENG')
    returning id`;
  await db`insert into property_request_status_history (request_id, from_status, to_status, actor_id) values (${req.id}, null, 'pending', ${owner.id})`;
  await db.end();
  requestId = req.id;
});

test("another host cannot see or edit my request", async ({ browser }) => {
  const other = await loginAs(browser, hostB);
  await other.goto(`/host/requests/${requestId}`);
  await expectNotFound(other);
  await expect(other.getByText("7 Đường Riêng Tư")).toHaveCount(0);
  await other.goto(`/host/requests/${requestId}/edit`);
  await expectNotFound(other);
  await other.goto("/host");
  await expect(other.getByText(`${E2E_TAG} Nhà riêng bảo mật`)).toHaveCount(0);
});

test("roles cannot open other roles' areas", async ({ browser }) => {
  const client = await loginAs(browser, "client@renthub.test");
  for (const path of ["/host", "/agent", "/agent/enquiries", "/admin", `/agent/requests/${requestId}`]) {
    await client.goto(path);
    await expectNotFound(client);
  }
  const host = await loginAs(browser, hostA);
  for (const path of ["/agent", "/account/enquiries", "/account/viewings", "/account/saved"]) {
    await host.goto(path);
    await expectNotFound(host);
  }
});

test("guests are sent to login", async ({ page }) => {
  await page.goto("/agent");
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fagent/);
});

test("two agents claim at once: only one wins", async ({ browser }) => {
  const [a1, a2] = await Promise.all([loginAs(browser, "agent1@renthub.test"), loginAs(browser, "agent2@renthub.test")]);
  await Promise.all([a1.goto(`/agent/requests/${requestId}`), a2.goto(`/agent/requests/${requestId}`)]);
  await expect(a2.getByRole("button", { name: "Chấp nhận hồ sơ" })).toBeVisible(); // agent 2's page is now stale

  await a1.getByRole("button", { name: "Chấp nhận hồ sơ" }).click();
  await expect(a1.getByRole("button", { name: "Duyệt hồ sơ" })).toBeVisible();

  await a2.getByRole("button", { name: "Chấp nhận hồ sơ" }).click();
  await expect(a2.getByRole("alert").filter({ hasText: /\S/ })).toContainText("Hồ sơ đã được môi giới khác xử lý");

  // Now it is agent 1's: agent 2 cannot even open it, and the private address stays hidden.
  await a2.goto(`/agent/requests/${requestId}`);
  await expectNotFound(a2);
  await expect(a2.getByText("7 Đường Riêng Tư")).toHaveCount(0);

  const db = sql();
  const [row] = await db`select status, assigned_agent_id, (select id from users where email = 'agent1@renthub.test') as agent1 from property_requests where id = ${requestId}`;
  const history = await db`select to_status from property_request_status_history where request_id = ${requestId} and to_status = 'accepted'`;
  await db.end();
  expect(row.status).toBe("accepted");
  expect(row.assigned_agent_id).toBe(row.agent1);
  expect(history).toHaveLength(1);
});

test("rejecting without a reason is refused by the server", async ({ browser }) => {
  const agent = await loginAs(browser, "agent1@renthub.test");
  await agent.goto(`/agent/requests/${requestId}`);
  const reject = agent.getByLabel("Từ chối");
  // Remove the browser-side checks to prove the server enforces the rule on its own.
  await reject.evaluate((el) => { el.removeAttribute("required"); el.removeAttribute("minlength"); });
  await reject.fill("  ");
  await agent.getByRole("button", { name: "Từ chối" }).click();
  await expect(agent.getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible();

  const db = sql();
  const [row] = await db`select status from property_requests where id = ${requestId}`;
  await db.end();
  expect(row.status).toBe("accepted"); // unchanged
});

test("a host cannot resubmit or edit a request the agent is reviewing", async ({ browser }) => {
  const host = await loginAs(browser, hostA);
  await host.goto(`/host/requests/${requestId}`);
  await expect(host.getByText("Đang xem xét").first()).toBeVisible();
  await expect(host.getByRole("button", { name: "Gửi lại cho môi giới" })).toHaveCount(0);
  await host.goto(`/host/requests/${requestId}/edit`);
  await expect(host.getByLabel("Tiêu đề")).toHaveCount(0); // no edit form for an accepted request
});

test("repeated wrong passwords are throttled", async ({ page }) => {
  const email = uniqueEmail("nobody");
  await page.goto("/login");
  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Mật khẩu").fill("wrong-password-123");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toBeVisible();
  }
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("quá nhiều lần");
});

test("a conversation is closed to everyone but its client and agent", async ({ browser, request }) => {
  const clientA = uniqueEmail("client-a");
  const clientB = uniqueEmail("client-b");
  await register(browser, { name: "Người thuê A", email: clientA, role: "client" });
  await register(browser, { name: "Người thuê B", email: clientB, role: "client" });
  const db = sql();
  const [enquiry] = await db`
    insert into enquiries (listing_id, client_id, message, contact_phone)
    select l.id, (select id from users where email = ${clientA}), 'LOI NHAN RIENG TU', '0900000001'
    from listings l
    join property_requests r on r.id = l.property_request_id
    join users a on a.id = r.assigned_agent_id
    where l.status = 'published' and a.email = 'agent1@renthub.test' limit 1
    returning id`;
  await db.end();
  const api = `/api/enquiries/${enquiry.id}/messages`;

  expect((await request.post(api, { data: { after: 0 } })).status()).toBe(401);

  for (const [email, path] of [[clientB, "/account/enquiries"], ["agent2@renthub.test", "/agent/enquiries"]]) {
    const other = await loginAs(browser, email);
    await other.goto(`${path}/${enquiry.id}`);
    await expectNotFound(other);
    await expect(other.getByText("LOI NHAN RIENG TU")).toHaveCount(0);
    expect((await other.request.post(api, { data: { after: 0 } })).status()).toBe(404);
  }

  const owner = await loginAs(browser, clientA);
  expect((await owner.request.post(api, { data: { after: 0 } })).status()).toBe(200);
});
