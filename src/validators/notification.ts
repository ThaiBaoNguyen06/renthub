import { z } from "zod";

/** Notifications the browser has opened; leave out to only ask what is new. */
export const notificationPollSchema = z.object({
  read: z.union([z.literal("all"), z.array(z.uuid()).max(20)]).optional(),
});
