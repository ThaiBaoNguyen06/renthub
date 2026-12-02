import {z} from "zod";
const passwordSchema = z.string().min(8, "Mật khẩu phải có ít nhất 8 ký tự").max(72, "Mật khẩu quá dài");
const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ"));

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Tên phải có ít nhất 2 ký tự").max(100, "Tên quá dài"),
  email: z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ")),
  phone: z.string().trim().regex(/^(0\d{9})?$/, "Số điện thoại không hợp lệ"),
  password: passwordSchema,
  role: z.enum(["host", "client"], "Vai trò không hợp lệ"),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ")),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(72),});

// Admin creates an Agent: same fields as register, minus role (the server sets it).
export const createAgentSchema = registerSchema.omit({ role: true });

export type CreateAgentInput = z.infer<typeof createAgentSchema>;

// ---------- Forgotten / changed password (spec §8) ----------

export const resetEmailSchema = z.object({ email: emailSchema });

/** 32 random bytes in base64url. */
export const resetTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

const samePassword = { message: "Hai mật khẩu không giống nhau", path: ["confirm"] };

export const resetPasswordSchema = z.object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, samePassword);

export const changePasswordSchema = z.object({
  current: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại").max(72, "Mật khẩu hiện tại không đúng"),
  password: passwordSchema,
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, samePassword);