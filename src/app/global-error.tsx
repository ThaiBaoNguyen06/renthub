"use client";

/**
 * Last resort: the root layout itself failed. It replaces the whole document,
 * so it has its own <html>/<body> and inline styles (global CSS is not loaded here).
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="vi">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#0f172a", background: "#fff" }}>
        <title>Đã có lỗi xảy ra | RentHub</title>
        <main style={{ maxWidth: 480, margin: "20vh auto", padding: "0 16px", textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>Đã có lỗi xảy ra</h1>
          <p style={{ color: "#475569" }}>RentHub đang gặp sự cố. Bạn thử tải lại trang sau ít phút nhé.</p>
          <button
            onClick={() => retry()}
            style={{ marginTop: 16, padding: "12px 24px", borderRadius: 999, border: 0, background: "#0f766e", color: "#fff", fontWeight: 600, cursor: "pointer" }}
          >
            Thử lại
          </button>
        </main>
      </body>
    </html>
  );
}
