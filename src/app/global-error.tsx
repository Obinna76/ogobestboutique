"use client";

/** Last resort: shown only if the root layout itself crashes, so it must include its own html and body. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-NG">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#FBFAF7", color: "#141413" }}>
        <main style={{ maxWidth: 480, margin: "0 auto", padding: "96px 20px", textAlign: "center" }}>
          <p style={{ fontSize: 11, letterSpacing: "0.22em", textTransform: "uppercase", color: "#6e6a63" }}>
            Something went wrong
          </p>
          <h1 style={{ fontSize: 36, margin: "12px 0" }}>We hit a snag</h1>
          <p style={{ color: "#6e6a63", lineHeight: 1.6 }}>Please try again in a moment.</p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 24,
              height: 44,
              padding: "0 28px",
              borderRadius: 999,
              border: 0,
              background: "#141413",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
