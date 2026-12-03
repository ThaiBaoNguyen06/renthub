import { getCurrentUser } from "@/lib/auth";
import { hit, LIMITS } from "@/lib/rate-limit";
import { getNotifications } from "@/services/notification-service";
import { notificationPollSchema } from "@/validators/notification";

const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Polled by the bell (architecture §4). POST because it also marks notifications as read;
// the session cookie is SameSite=Lax, so other sites cannot trigger it.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return reply({ error: "unauthenticated" }, 401);
  const body = notificationPollSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return reply({ error: "invalid" }, 400);
  if (!(await hit(LIMITS.notificationPoll, user.id))) return reply({ error: "rate_limited" }, 429); // the bell retries by itself
  return reply(await getNotifications(user, body.data.read));
}
