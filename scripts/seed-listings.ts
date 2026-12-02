// Dev only: published demo listings with real photos in Supabase Storage.
// Each one goes through the real lifecycle: request (approved by agent1, with history) → listing → photos → published.
// Run: npm run db:seed-listings   (after npm run db:seed). Re-running only fills missing sample rental terms.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { listingImages, listings, propertyRequests, propertyRequestStatusHistory, users, wards } from "../src/db/schema";
import type { Amenity, RentalTerms } from "../src/domain/listing-features";
import { listingSlug } from "../src/lib/slug";

if (process.env.NODE_ENV === "production") throw new Error("Demo seeding is not allowed in production");
const { DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!DATABASE_URL || !NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  throw new Error("Set DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env");
}

const MARKER = "[DEMO] dữ liệu mẫu, tạo bởi scripts/seed-listings.ts";
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=1280&q=75&auto=format&fit=crop`;
type Type = "apartment" | "house" | "townhouse" | "villa" | "studio" | "room";

const DEMO: {
  ward: string; type: Type; title: string; price: number; area: number; beds: number; baths: number;
  street: string; photos: string[]; daysAgo: number;
}[] = [
  { ward: "tan-hung", type: "apartment", title: "Căn hộ 2PN view sông Sài Gòn", price: 15_000_000, area: 75, beds: 2, baths: 2, street: "Nguyễn Thị Thập", daysAgo: 1, photos: ["1560448204-e02f11c3d0e2", "1484154218962-a197022b5858", "1554995207-c18c203602cb"] },
  { ward: "tan-hung", type: "studio", title: "Studio full nội thất gần Lotte Mart", price: 7_500_000, area: 35, beds: 1, baths: 1, street: "Nguyễn Hữu Thọ", daysAgo: 12, photos: ["1502672260266-1c1ef2d93688", "1586023492125-27b2c045efd7"] },
  { ward: "tan-hung", type: "room", title: "Phòng riêng gần Đại học Tôn Đức Thắng", price: 4_200_000, area: 22, beds: 1, baths: 1, street: "Nguyễn Hữu Thọ", daysAgo: 20, photos: ["1505691938895-1758d7feb511", "1617104678098-de229db51175"] },
  { ward: "tan-my", type: "townhouse", title: "Nhà phố 4 tầng mặt tiền kinh doanh", price: 45_000_000, area: 240, beds: 4, baths: 4, street: "Huỳnh Tấn Phát", daysAgo: 9, photos: ["1568605114967-8130f3a36994", "1494526585095-c41746248156", "1600585154340-be6161a56a0c"] },
  { ward: "tan-my", type: "villa", title: "Biệt thự sân vườn có hồ bơi Phú Mỹ Hưng", price: 120_000_000, area: 400, beds: 5, baths: 5, street: "Tân Mỹ", daysAgo: 30, photos: ["1613490493576-7fde63acd811", "1600596542815-ffad4c1539a9", "1600607687939-ce8a6c25118c"] },
  { ward: "tan-my", type: "apartment", title: "Căn hộ 2PN gần công viên Hoàng Văn Thụ", price: 18_000_000, area: 82, beds: 2, baths: 2, street: "Tân Mỹ", daysAgo: 3, photos: ["1554995207-c18c203602cb", "1522708323590-d24dbb6b0267"] },
  { ward: "phu-thuan", type: "house", title: "Nhà riêng có sân thượng hẻm xe hơi", price: 19_500_000, area: 95, beds: 3, baths: 2, street: "Phạm Thái Bường", daysAgo: 15, photos: ["1580587771525-78b9dba3b914", "1570129477492-45c003edd2be"] },
  { ward: "phu-thuan", type: "apartment", title: "Căn hộ cao cấp 3PN tầng cao", price: 35_000_000, area: 130, beds: 3, baths: 2, street: "Nguyễn Văn Linh", daysAgo: 2, photos: ["1600607687939-ce8a6c25118c", "1484154218962-a197022b5858", "1493809842364-78817add7ffb"] },
  { ward: "tan-thuan", type: "house", title: "Nhà riêng 2PN gần khu chế xuất Tân Thuận", price: 12_000_000, area: 80, beds: 2, baths: 1, street: "Lâm Văn Bền", daysAgo: 25, photos: ["1512917774080-9991f1c4c750", "1570129477492-45c003edd2be"] },
  { ward: "tan-thuan", type: "studio", title: "Studio gần cầu Tân Thuận, giờ giấc tự do", price: 6_800_000, area: 32, beds: 1, baths: 1, street: "Trần Xuân Soạn", daysAgo: 6, photos: ["1501183638710-841dd1904471", "1586023492125-27b2c045efd7"] },
];

// Sample rental terms + amenities (spec §4, 2026-12-02) for the demo listings, matched by title.
const TERMS: Record<string, Partial<Omit<RentalTerms, "amenities">> & { amenities: Amenity[] }> = {
  "Căn hộ 2PN view sông Sài Gòn": {
    depositMonths: 2, minLeaseMonths: 12, furnishing: "full", availableFrom: "2026-12-15",
    amenities: ["wifi", "air_conditioning", "washing_machine", "fridge", "kitchen", "water_heater", "balcony", "elevator", "parking", "security"],
  },
  "Studio full nội thất gần Lotte Mart": {
    depositMonths: 1, minLeaseMonths: 6, furnishing: "full", availableFrom: null,
    amenities: ["wifi", "air_conditioning", "fridge", "kitchen", "water_heater", "elevator", "security"],
  },
  "Nhà riêng có sân thượng hẻm xe hơi": {
    depositMonths: 2, minLeaseMonths: 12, furnishing: "basic", availableFrom: "2027-01-01",
    amenities: ["kitchen", "water_heater", "balcony", "parking", "pets_allowed"],
  },
  "Phòng riêng gần Đại học Tôn Đức Thắng": {
    depositMonths: 1, minLeaseMonths: 3, furnishing: "none", availableFrom: null,
    amenities: ["wifi", "water_heater", "parking"],
  },
  // Deposit and lease below match the sample description (1 month, 6 months).
  "Studio gần cầu Tân Thuận, giờ giấc tự do": {
    depositMonths: 1, minLeaseMonths: 6, furnishing: "basic", availableFrom: "2026-12-10",
    amenities: ["wifi", "air_conditioning", "fridge", "kitchen", "water_heater", "parking"],
  },
  "Nhà riêng 2PN gần khu chế xuất Tân Thuận": {
    depositMonths: 1, minLeaseMonths: 6, furnishing: "basic", availableFrom: "2026-12-20",
    amenities: ["air_conditioning", "kitchen", "water_heater", "parking", "pets_allowed"],
  },
  "Căn hộ 2PN gần công viên Hoàng Văn Thụ": {
    depositMonths: 1, minLeaseMonths: 6, furnishing: "full", availableFrom: "2027-01-05",
    amenities: ["wifi", "air_conditioning", "washing_machine", "fridge", "kitchen", "water_heater", "balcony", "elevator", "parking", "security"],
  },
  "Nhà phố 4 tầng mặt tiền kinh doanh": {
    depositMonths: 1, minLeaseMonths: 6, furnishing: "none", availableFrom: "2027-01-15",
    amenities: ["air_conditioning", "kitchen", "water_heater", "balcony", "parking"],
  },
  "Biệt thự sân vườn có hồ bơi Phú Mỹ Hưng": {
    depositMonths: 1, minLeaseMonths: 6, furnishing: "full", availableFrom: "2027-02-01",
    amenities: ["wifi", "air_conditioning", "washing_machine", "fridge", "kitchen", "water_heater", "balcony", "parking", "security", "pets_allowed"],
  },
  "Căn hộ cao cấp 3PN tầng cao": {
    depositMonths: 1, minLeaseMonths: 6, furnishing: "full", availableFrom: "2026-12-25",
    amenities: ["wifi", "air_conditioning", "washing_machine", "fridge", "kitchen", "water_heater", "balcony", "elevator", "parking", "security"],
  },
};

/** Sample running costs by type: managed buildings charge a fee per m², rooms charge water per person. */
function sampleCosts(d: (typeof DEMO)[number]) {
  const managed = d.type === "apartment" || d.type === "studio";
  return d.type === "room"
    ? { electricityPrice: 4_000, waterPrice: 100_000, waterUnit: "person" as const, managementFee: 0 }
    : { electricityPrice: 3_500, waterPrice: 20_000, waterUnit: "m3" as const, managementFee: managed ? d.area * 16_000 : 0 };
}

/** Fills the sample terms on demo listings that have none yet; never overwrites what an Agent entered. */
async function applyTerms(db: ReturnType<typeof drizzle>) {
  const demoRequests = db.select({ id: propertyRequests.id }).from(propertyRequests)
    .where(eq(propertyRequests.hostNotes, MARKER));
  for (const [title, terms] of Object.entries(TERMS)) {
    const updated = await db.update(listings).set(terms)
      .where(and(
        eq(listings.title, title), inArray(listings.propertyRequestId, demoRequests),
        isNull(listings.depositMonths), isNull(listings.minLeaseMonths), isNull(listings.furnishing),
        isNull(listings.availableFrom), eq(listings.amenities, []),
      ))
      .returning({ id: listings.id });
    console.log(`${updated.length ? "✓" : "–"} terms: ${title}`);
  }
  for (const d of DEMO) {
    const updated = await db.update(listings).set(sampleCosts(d))
      .where(and(
        eq(listings.title, d.title), inArray(listings.propertyRequestId, demoRequests),
        isNull(listings.electricityPrice), isNull(listings.waterPrice), isNull(listings.managementFee),
      ))
      .returning({ id: listings.id });
    console.log(`${updated.length ? "✓" : "–"} costs: ${d.title}`);
  }
}

const description = (d: (typeof DEMO)[number]) =>
  `${d.title}, diện tích ${d.area} m² với ${d.beds} phòng ngủ và ${d.baths} phòng tắm, nằm trên đường ${d.street}. ` +
  "Nhà sạch sẽ, thoáng mát, gần chợ, siêu thị và trường học; di chuyển thuận tiện vào trung tâm thành phố.\n\n" +
  "Giá thuê chưa bao gồm điện nước. Hợp đồng tối thiểu 6 tháng, đặt cọc 1 tháng. " +
  "Thông tin đã được môi giới RentHub kiểm tra trực tiếp.";

async function main() {
  const sql = postgres(DATABASE_URL!, { prepare: false, max: 1 });
  const db = drizzle(sql);
  const storage = createClient(NEXT_PUBLIC_SUPABASE_URL!, SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from("listing-images");

  try {
    const existing = await db.select({ id: propertyRequests.id }).from(propertyRequests)
      .where(eq(propertyRequests.hostNotes, MARKER)).limit(1);
    if (existing.length) {
      console.log("Demo listings already exist; only filling missing sample rental terms.");
      await applyTerms(db);
      return;
    }

    const people = await db.select({ id: users.id, email: users.email }).from(users)
      .where(inArray(users.email, ["host@renthub.test", "agent1@renthub.test"]));
    const host = people.find((p) => p.email === "host@renthub.test");
    const agent = people.find((p) => p.email === "agent1@renthub.test");
    if (!host || !agent) throw new Error("Run npm run db:seed first (needs host@ and agent1@renthub.test)");
    const wardIds = new Map((await db.select({ id: wards.id, slug: wards.slug }).from(wards)).map((w) => [w.slug, w.id]));

    // Download each sample photo once.
    const files = new Map<string, Buffer>();
    for (const id of new Set(DEMO.flatMap((d) => d.photos))) {
      const res = await fetch(photo(id));
      if (!res.ok) throw new Error(`Download failed for sample photo ${id}: ${res.status}`);
      files.set(id, Buffer.from(await res.arrayBuffer()));
    }
    console.log(`Downloaded ${files.size} sample photos.`);

    for (const d of DEMO) {
      const wardId = wardIds.get(d.ward);
      if (!wardId) throw new Error(`Unknown ward ${d.ward}`);
      const listingId = randomUUID();

      // 1. Photos first: a failed upload leaves no half-made listing in the DB.
      const paths: string[] = [];
      for (const p of d.photos) {
        const path = `${listingId}/${randomUUID()}.jpg`;
        const { error } = await storage.upload(path, files.get(p)!, { contentType: "image/jpeg" });
        if (error) throw new Error(`Upload failed (${path}): ${error.message}`);
        paths.push(path);
      }

      // 2. Request → history → listing → images, in one transaction.
      const day = 24 * 60 * 60 * 1000;
      const publishedAt = new Date(Date.now() - d.daysAgo * day);
      const at = (hoursBefore: number) => new Date(publishedAt.getTime() - hoursBefore * 60 * 60 * 1000);

      await db.transaction(async (tx) => {
        const [req] = await tx.insert(propertyRequests).values({
          hostId: host.id, assignedAgentId: agent.id, status: "approved", propertyType: d.type,
          title: d.title, description: description(d), addressLine: `${10 + DEMO.indexOf(d)} ${d.street}`,
          wardId, monthlyPrice: d.price, areaSqm: d.area, bedrooms: d.beds, bathrooms: d.baths,
          hostNotes: MARKER, submittedAt: at(48),
        }).returning({ id: propertyRequests.id });

        await tx.insert(propertyRequestStatusHistory).values([
          { requestId: req.id, fromStatus: null, toStatus: "pending", actorId: host.id, createdAt: at(48) },
          { requestId: req.id, fromStatus: "pending", toStatus: "accepted", actorId: agent.id, createdAt: at(24) },
          { requestId: req.id, fromStatus: "accepted", toStatus: "approved", actorId: agent.id, createdAt: at(2) },
        ]);

        await tx.insert(listings).values({
          id: listingId, propertyRequestId: req.id, slug: listingSlug(d.title, listingId), status: "published",
          propertyType: d.type, title: d.title, description: description(d), monthlyPrice: d.price,
          areaSqm: d.area, bedrooms: d.beds, bathrooms: d.baths, wardId, street: d.street, publishedAt,
        });

        await tx.insert(listingImages).values(paths.map((storagePath, sortOrder) => ({ listingId, storagePath, sortOrder })));
      });
      console.log(`✓ ${d.title}`);
    }
    console.log(`Seeded ${DEMO.length} published demo listings.`);
    await applyTerms(db);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
