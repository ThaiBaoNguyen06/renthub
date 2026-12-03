import "server-only";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/db/client";
import { userRole, users } from "@/db/schema";
import { clear, clientIp, hit, LIMITS } from "@/lib/rate-limit";
import { loginSchema } from "@/validators/auth";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 }, // 7 ngày
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      credentials: { email: {}, password: {} },
      async authorize(credentials, req) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        // Throttle guessing (architecture §5): per email and per IP, counted before the
        // password check. The thrown message reaches the login form as res.error.
        const forwarded = req?.headers?.["x-forwarded-for"];
        const ip = clientIp(Array.isArray(forwarded) ? forwarded[0] : forwarded);
        const [emailOk, ipOk] = await Promise.all([
          hit(LIMITS.loginEmail, parsed.data.email),
          hit(LIMITS.loginIp, ip),
        ]);
        if (!emailOk || !ipOk) throw new Error("RATE_LIMITED");

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.email, parsed.data.email))
          .limit(1);

        // Trả cùng một kết quả (null) cho "không có email", "bị khóa" và "sai mật khẩu",
        // để người ngoài không dò được email nào đã đăng ký
        if (!user || !user.isActive) return null;
        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!ok) return null;
        await clear(LIMITS.loginEmail, parsed.data.email); // a real login resets that email's counter

        // KHÔNG trả về passwordHash: object này sẽ được đưa vào token
        return { id: user.id, name: user.name, email: user.email, role: user.role, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    // Chạy lúc tạo token (biến `user` chỉ có ngay sau khi đăng nhập) và ở mỗi request
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
      }
      return token;
    },
    // Quyết định getSession() trả về những gì
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.sessionVersion = token.sessionVersion ?? 0; // logins from before the column existed
      return session;
    },
  },
};

/** Phiên hiện tại trên server (null nếu chưa đăng nhập). Phải gọi bên trong <Suspense>. */
export async function getSession() {
  // next-auth đọc giờ hiện tại trước khi đọc cookie; Next 16 chặn việc đó khi prerender,
  // trừ khi ta báo trước đây là việc phải làm lúc có request.
  await connection();
  return getServerSession(authOptions);
}

export type Role = (typeof userRole.enumValues)[number];
export type CurrentUser = { id: string; name: string; email: string; role: Role; avatarPath: string | null };

/**
 * The logged-in user, read fresh from the DB (null if logged out, disabled, or the password changed since this login).
 * The JWT is only used to know *who* it is; role and is_active come from the DB,
 * so disabling an account or changing a role takes effect on the next request.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;

  const [user] = await db
    .select({
      id: users.id, name: users.name, email: users.email, role: users.role,
      isActive: users.isActive, sessionVersion: users.sessionVersion, avatarPath: users.avatarPath,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!user || !user.isActive || user.sessionVersion !== session.user.sessionVersion) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, avatarPath: user.avatarPath };
}

/** Logged-in user or redirect to /login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Logged-in user with one of the given roles. Wrong role → 404, so the page
 * doesn't even reveal that it exists. This is the real security check:
 * call it in every protected page AND every Server Action.
 */
export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) notFound();
  return user;
}

/** Where each role lands after login / from the header. */
export function dashboardPath(role: Role): string {
  return role === "client" ? "/account" : `/${role}`;
}