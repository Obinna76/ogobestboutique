import { loadEnvConfig } from "@next/env";
import { sendEmail } from "../src/lib/notifications/send";

async function main() {
  loadEnvConfig(process.cwd(), true);

  const to = process.argv[2]?.trim();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    console.error("Usage: npm run test:email -- recipient@example.com");
    process.exitCode = 1;
    return;
  }

  const sent = await sendEmail({
    category: "accounts",
    to,
    subject: "OgoBest Boutique email test",
    html: "<p>This is a test email from your local OgoBest Boutique app.</p>",
    text: "This is a test email from your local OgoBest Boutique app.",
  });

  if (!sent) {
    process.exitCode = 1;
    return;
  }

  console.log("Resend accepted the test email. Check the recipient inbox and spam folder.");
}

main().catch((error: unknown) => {
  console.error("Email test failed.", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
