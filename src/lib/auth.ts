import "server-only";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { connection } from "next/server";                 // ← THÊM
import { db } from "@/db/client";                        // ← SỬA (không phải @/lib/db)
import { users } from "@/db/schema";
import { loginSchema } from "@/validators/auth";         // ← SỬA (bỏ RegisterInput)

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 }, // 7 ngày
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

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

        // KHÔNG trả về passwordHash: object này sẽ được đưa vào token
        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    // Chạy lúc tạo token (biến `user` chỉ có ngay sau khi đăng nhập) và ở mỗi request
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    // Quyết định getSession() trả về những gì
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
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