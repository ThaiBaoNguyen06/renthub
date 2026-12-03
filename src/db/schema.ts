import { sql } from "drizzle-orm";
import {
  bigint, boolean, char, check, index, integer, pgEnum, pgTable, primaryKey,
  date, smallint, text, timestamp, uniqueIndex, uuid, varchar,
} from "drizzle-orm/pg-core";
// Relative import: drizzle-kit loads this file without the "@/" path alias.
import { ADMIN_ACTIONS, REASON_REQUIRED } from "../domain/admin";
import { AMENITIES, COST_MAX, FURNISHINGS, WATER_UNITS } from "../domain/listing-features";
import { NOTIFICATION_KINDS } from "../domain/notification";
import { REPORT_REASONS, REPORT_STATUSES } from "../domain/report";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
    .$onUpdate(() => new Date()),
};

export const wards = pgTable("wards", {
    id: smallint("id").primaryKey().generatedAlwaysAsIdentity(),
    name: varchar("name", {length: 80}).notNull().unique(),
    slug: varchar("slug", {length: 80}).notNull().unique(),
    formerArea: text("former_areas"),
    sortOrder: smallint("sort_order").notNull().default(0)
}).enableRLS();

export const userRole = pgEnum("user_role", ["host", "admin", "agent", "client"]);

export const users = pgTable("users", {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 100 }).notNull(),
    email: varchar("email", { length: 254 }).notNull().unique(),
    phone: varchar("phone", { length: 20 }),
    passwordHash: text("password_hash").notNull(),
    // Tăng lên mỗi lần đổi mật khẩu: các phiên đăng nhập cũ hết hiệu lực
    sessionVersion: integer("session_version").notNull().default(0),
    avatarPath: text("avatar_path"), // ảnh đại diện trong Storage (spec §11)
    role: userRole("role").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}).enableRLS();

// ---------- Enums ----------
export const propertyType = pgEnum("property_type",
  ["apartment", "house", "townhouse", "villa", "studio", "room"]);
export const propertyRequestStatus = pgEnum("property_request_status",
  ["pending", "accepted", "needs_changes", "approved", "rejected", "cancelled"]);
export const listingStatus = pgEnum("listing_status", ["draft", "published", "archived"]);
export const enquiryStatus = pgEnum("enquiry_status", ["new", "contacted", "closed"]);
export const viewingStatus = pgEnum("viewing_status", ["pending", "proposed", "confirmed", "declined", "cancelled"]);
export const furnishing = pgEnum("furnishing", FURNISHINGS);
export const waterUnit = pgEnum("water_unit", WATER_UNITS);
export const reportReason = pgEnum("report_reason", REPORT_REASONS);
export const reportStatus = pgEnum("report_status", REPORT_STATUSES);
export const adminAction = pgEnum("admin_action", ADMIN_ACTIONS);
export const notificationKind = pgEnum("notification_kind", NOTIFICATION_KINDS);

// ---------- Hồ sơ của Host ----------
export const propertyRequests = pgTable("property_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  hostId: uuid("host_id").notNull().references(() => users.id),          // khóa ngoại → users
  assignedAgentId: uuid("assigned_agent_id").references(() => users.id), // null khi chưa ai nhận
  status: propertyRequestStatus("status").notNull().default("pending"),
  propertyType: propertyType("property_type").notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  addressLine: varchar("address_line", { length: 255 }).notNull(),     // RIÊNG TƯ
  wardId: smallint("ward_id").notNull().references(() => wards.id),
  monthlyPrice: bigint("monthly_price", { mode: "number" }).notNull(), // VND
  areaSqm: integer("area_sqm"),
  bedrooms: smallint("bedrooms"),
  bathrooms: smallint("bathrooms"),
  hostNotes: text("host_notes"),
  // Chủ nhà khai (spec §3), không bắt buộc: chép sang tin nháp khi tạo tin
  depositMonths: smallint("deposit_months"),
  minLeaseMonths: smallint("min_lease_months"),
  furnishing: furnishing("furnishing"),
  availableFrom: date("available_from", { mode: "string" }), // "YYYY-MM-DD"
  amenities: text("amenities").array().notNull().default(sql`'{}'::text[]`),
  // Mức hoa hồng chủ nhà đề xuất: % một tháng thuê, trả một lần. null = trao đổi sau. Không bao giờ public
  commissionOfferPercent: smallint("commission_offer_percent"),
  agentNotes: text("agent_notes"),                                     // nội bộ, không bao giờ public
  // Hoa hồng của Agent phụ trách (spec §3 "Commission"): RIÊNG TƯ, chỉ Agent đó thấy
  commissionAmount: bigint("commission_amount", { mode: "number" }),   // VND
  commissionReceivedAt: timestamp("commission_received_at", { withTimezone: true }),
  // null = của Agent đang phụ trách. Bàn giao nhà đã nhận hoa hồng thì ghi lại Agent cũ (spec §9)
  commissionAgentId: uuid("commission_agent_id").references(() => users.id),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  ...timestamps,
}, (t) => [
  index("property_requests_status_idx").on(t.status),
  index("property_requests_host_idx").on(t.hostId),
  index("property_requests_agent_idx").on(t.assignedAgentId),
  check("property_requests_price_positive", sql`${t.monthlyPrice} > 0`),
  check("property_requests_deposit_months_range", sql`${t.depositMonths} between 0 and 12`),
  check("property_requests_min_lease_months_range", sql`${t.minLeaseMonths} between 1 and 60`),
  check("property_requests_amenities_known",
    sql`${t.amenities} <@ ARRAY[${sql.raw(AMENITIES.map((a) => `'${a}'`).join(", "))}]::text[]`),
  check("property_requests_commission_offer_range", sql`${t.commissionOfferPercent} between 1 and 200`),
  check("property_requests_commission_not_negative", sql`${t.commissionAmount} >= 0`),
  check("property_requests_commission_received_has_amount", sql`${t.commissionReceivedAt} is null or ${t.commissionAmount} is not null`),
]).enableRLS();

// ---------- Lịch sử trạng thái: ai, khi nào, vì sao ----------
export const propertyRequestStatusHistory = pgTable("property_request_status_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull().references(() => propertyRequests.id),
  fromStatus: propertyRequestStatus("from_status"),   // null cho lần gửi đầu tiên
  toStatus: propertyRequestStatus("to_status").notNull(),
  actorId: uuid("actor_id").notNull().references(() => users.id),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("status_history_request_idx").on(t.requestId, t.createdAt),
  // Yêu cầu sửa / từ chối thì BẮT BUỘC có lý do. DB tự chặn, kể cả khi code quên kiểm tra
  check("status_history_reason_required",
    sql`${t.toStatus} not in ('needs_changes', 'rejected') or coalesce(length(trim(${t.reason})), 0) > 0`),
]).enableRLS();

// ---------- Tin đăng công khai ----------
export const listings = pgTable("listings", {
  id: uuid("id").primaryKey().defaultRandom(),
  // unique: mỗi hồ sơ tối đa 1 tin đăng
  propertyRequestId: uuid("property_request_id").notNull().unique()
    .references(() => propertyRequests.id),
  slug: varchar("slug", { length: 200 }).notNull().unique(),
  status: listingStatus("status").notNull().default("draft"),
  propertyType: propertyType("property_type").notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  monthlyPrice: bigint("monthly_price", { mode: "number" }).notNull(),
  areaSqm: integer("area_sqm"),
  bedrooms: smallint("bedrooms"),
  bathrooms: smallint("bathrooms"),
  wardId: smallint("ward_id").notNull().references(() => wards.id),
  street: varchar("street", { length: 160 }),   // tên đường, KHÔNG có số nhà
  // Điều kiện thuê + tiện ích (spec §4, 2026-12-02): đều không bắt buộc, không chặn việc đăng tin
  depositMonths: smallint("deposit_months"),
  minLeaseMonths: smallint("min_lease_months"),
  furnishing: furnishing("furnishing"),
  availableFrom: date("available_from", { mode: "string" }), // "YYYY-MM-DD"
  // Chi phí (spec §4), VND: null = chưa rõ, 0 = không thu thêm
  electricityPrice: integer("electricity_price"), // mỗi kWh
  waterPrice: integer("water_price"),             // mỗi water_unit
  waterUnit: waterUnit("water_unit").notNull().default("m3"),
  managementFee: integer("management_fee"),       // mỗi tháng, cả căn
  amenities: text("amenities").array().notNull().default(sql`'{}'::text[]`),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [
  index("listings_status_published_idx").on(t.status, t.publishedAt.desc()),
  index("listings_ward_idx").on(t.wardId),
  index("listings_price_idx").on(t.monthlyPrice),
  check("listings_price_positive", sql`${t.monthlyPrice} > 0`),
  check("listings_deposit_months_range", sql`${t.depositMonths} between 0 and 12`),
  check("listings_min_lease_months_range", sql`${t.minLeaseMonths} between 1 and 60`),
  check("listings_electricity_price_range", sql`${t.electricityPrice} between 0 and ${sql.raw(String(COST_MAX.electricityPrice))}`),
  check("listings_water_price_range", sql`${t.waterPrice} between 0 and ${sql.raw(String(COST_MAX.waterPrice))}`),
  check("listings_management_fee_range", sql`${t.managementFee} between 0 and ${sql.raw(String(COST_MAX.managementFee))}`),
  check("listings_amenities_known",
    sql`${t.amenities} <@ ARRAY[${sql.raw(AMENITIES.map((a) => `'${a}'`).join(", "))}]::text[]`),
]).enableRLS();

// ---------- Ảnh của tin đăng ----------
export const listingImages = pgTable("listing_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  // cascade: xóa tin đăng thì ảnh tự xóa theo
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  storagePath: text("storage_path").notNull(),
  sortOrder: smallint("sort_order").notNull().default(0),   // ảnh đầu tiên là ảnh bìa
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("listing_images_listing_idx").on(t.listingId, t.sortOrder)]).enableRLS();

// ---------- Yêu cầu liên hệ của Client ----------
export const enquiries = pgTable("enquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id").notNull().references(() => listings.id),
  clientId: uuid("client_id").notNull().references(() => users.id),
  message: text("message").notNull(),
  contactPhone: varchar("contact_phone", { length: 20 }),
  status: enquiryStatus("status").notNull().default("new"),
  // Tin nhắn cuối cùng mỗi bên đã xem (0 = chưa xem tin nào)
  clientLastReadId: bigint("client_last_read_id", { mode: "number" }).notNull().default(0),
  agentLastReadId: bigint("agent_last_read_id", { mode: "number" }).notNull().default(0),
  ...timestamps,
}, (t) => [
  index("enquiries_listing_status_idx").on(t.listingId, t.status),
  index("enquiries_client_idx").on(t.clientId),
]).enableRLS();

// ---------- Tin nhắn giữa Client và Agent (spec §5) ----------
export const enquiryMessages = pgTable("enquiry_messages", {
  // Số tăng dần, không phải uuid: dùng luôn làm mốc "đã xem tới đâu"
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  enquiryId: uuid("enquiry_id").notNull().references(() => enquiries.id, { onDelete: "cascade" }),
  senderId: uuid("sender_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("enquiry_messages_enquiry_idx").on(t.enquiryId, t.id),
  check("enquiry_messages_body_length", sql`char_length(${t.body}) between 1 and 1000`),
]).enableRLS();

// ---------- Lịch hẹn xem nhà (spec §5 "Viewings") ----------
export const viewings = pgTable("viewings", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Client, tin đăng và Agent đều suy ra từ enquiry, không lưu lại lần nữa
  enquiryId: uuid("enquiry_id").notNull().references(() => enquiries.id, { onDelete: "cascade" }),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  status: viewingStatus("status").notNull().default("pending"),
  reason: text("reason"), // chỉ Agent ghi: lý do từ chối / huỷ
  ...timestamps,
}, (t) => [
  index("viewings_enquiry_idx").on(t.enquiryId),
  index("viewings_status_starts_idx").on(t.status, t.startsAt),
  check("viewings_decline_reason", sql`${t.status} <> 'declined' or coalesce(length(trim(${t.reason})), 0) > 0`),
]).enableRLS();

// ---------- Tin đã lưu ----------
export const savedListings = pgTable("saved_listings", {
  clientId: uuid("client_id").notNull().references(() => users.id),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  // Khóa chính gồm 2 cột: một client không thể lưu cùng một tin 2 lần
  primaryKey({ columns: [t.clientId, t.listingId] }),
]).enableRLS();

// ---------- Báo cáo của Client gửi admin (spec §7) ----------
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterId: uuid("reporter_id").notNull().references(() => users.id),
  listingId: uuid("listing_id").references(() => listings.id), // null = không gắn với tin nào
  agentId: uuid("agent_id").references(() => users.id), // Agent phụ trách tin lúc gửi báo cáo
  reason: reportReason("reason").notNull(),
  message: text("message").notNull(),
  status: reportStatus("status").notNull().default("new"),
  adminNote: text("admin_note"), // nội bộ, chỉ admin thấy
  outcome: text("outcome"),      // kết quả, người báo cáo đọc được
  ...timestamps,
}, (t) => [
  index("reports_status_created_idx").on(t.status, t.createdAt),
  index("reports_reporter_idx").on(t.reporterId),
  index("reports_agent_idx").on(t.agentId),
  check("reports_admin_note_length", sql`char_length(${t.adminNote}) <= 2000`),
  check("reports_outcome_length", sql`char_length(${t.outcome}) <= 1000`),
  check("reports_message_length", sql`char_length(${t.message}) between 10 and 1000`),
]).enableRLS();

// ---------- Link đặt lại mật khẩu (spec §8) ----------
export const passwordResets = pgTable("password_resets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: char("token_hash", { length: 64 }).notNull().unique(),
  createdBy: uuid("created_by").references(() => users.id), // null = tạo bằng dòng lệnh
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("password_resets_user_idx").on(t.userId)]).enableRLS();

// ---------- Lịch sử thao tác của admin (spec §9): chỉ thêm, không sửa ----------
export const adminActions = pgTable("admin_actions", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").notNull().references(() => users.id),
  action: adminAction("action").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id), // tài khoản liên quan
  toUserId: uuid("to_user_id").references(() => users.id),      // bàn giao: Agent nhận việc
  itemCount: integer("item_count"),                             // bàn giao: số căn đã chuyển
  listingId: uuid("listing_id").references(() => listings.id),  // gỡ tin
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("admin_actions_created_idx").on(t.createdAt.desc()),
  index("admin_actions_user_idx").on(t.userId),
  check("admin_actions_reason_length", sql`char_length(${t.reason}) <= 500`),
  check("admin_actions_reason_required",
    sql`${t.action} not in (${sql.raw(REASON_REQUIRED.map((a) => `'${a}'`).join(", "))}) or coalesce(length(trim(${t.reason})), 0) > 0`),
]).enableRLS();

// ---------- Thông báo: chuông và popup (spec §10) ----------
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: notificationKind("kind").notNull(),
  targetId: uuid("target_id").notNull(), // enquiry / request / report, tuỳ kind: không có khoá ngoại
  subject: text("subject"),
  count: integer("count").notNull().default(1),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(), // lần gần nhất
}, (t) => [
  index("notifications_user_created_idx").on(t.userId, t.createdAt.desc()),
  uniqueIndex("notifications_unread_unique").on(t.userId, t.kind, t.targetId).where(sql`${t.readAt} is null`),
]).enableRLS();

// ---------- Rate limiting (login / register throttling) ----------
// key = "<action>:<sha256>", never the raw email or IP. See docs/database.md.
export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 100 }).primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
  count: integer("count").notNull().default(1),
}).enableRLS();
