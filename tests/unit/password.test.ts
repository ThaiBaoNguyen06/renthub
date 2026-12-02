import { describe, expect, it } from "vitest";
import { hashResetToken } from "@/db/password-reset";
import { changePasswordSchema, resetPasswordSchema, resetTokenSchema } from "@/validators/auth";

describe("password forms", () => {
  it("needs 8+ characters and a matching repeat", () => {
    expect(resetPasswordSchema.safeParse({ password: "matkhau-moi", confirm: "matkhau-moi" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: "ngan", confirm: "ngan" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "matkhau-moi", confirm: "matkhau-khac" }).success).toBe(false);
  });

  it("changing also needs the current password", () => {
    expect(changePasswordSchema.safeParse({ current: "", password: "matkhau-moi", confirm: "matkhau-moi" }).success).toBe(false);
  });
});

describe("reset token", () => {
  it("accepts only 32 bytes in base64url", () => {
    expect(resetTokenSchema.safeParse("a".repeat(43)).success).toBe(true);
    for (const bad of ["", "a".repeat(42), "a".repeat(44), `${"a".repeat(42)}/`]) expect(resetTokenSchema.safeParse(bad).success).toBe(false);
  });

  it("is stored as a sha256 hash", () => {
    expect(hashResetToken("x")).toMatch(/^[0-9a-f]{64}$/);
  });
});
