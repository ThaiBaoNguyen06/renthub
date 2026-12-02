import { getCurrentUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { hit, LIMITS } from "@/lib/rate-limit";
import { pollMessages } from "@/services/enquiry-message-service";
import { enquiryIdSchema, messagePollSchema } from "@/validators/enquiry";

const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Polled by an open conversation (architecture §4). POST because it also marks messages as read;
// the session cookie is SameSite=Lax, so other sites cannot trigger it.
export async function POST(req: Request, { params }: RouteContext<"/api/enquiries/[id]/messages">) {
  const user = await getCurrentUser();
  if (!user) return reply({ error: "unauthenticated" }, 401);

  const id = enquiryIdSchema.safeParse((await params).id);
  const body = messagePollSchema.safeParse(await req.json().catch(() => null));
  if (!id.success || !body.success) return reply({ error: "invalid" }, 400);
  if (!(await hit(LIMITS.messagePoll, user.id))) return reply({ error: "rate_limited" }, 429); // the chat retries by itself
  try {
    return reply(await pollMessages(user, id.data, body.data.after));
  } catch (e) {
    // Someone else's conversation, a missing one or the wrong role all look the same.
    if (e instanceof AppError) return reply({ error: "not_found" }, 404);
    throw e;
  }
}
