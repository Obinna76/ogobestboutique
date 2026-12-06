export interface IntegrationReadiness {
  firebaseClient: boolean;
  firebaseAdmin: boolean;
  cloudinary: boolean;
  paystack: boolean;
}

function isConfigured(value: string | undefined, placeholderPrefix: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !trimmed.startsWith(placeholderPrefix) && !trimmed.includes("your_");
}

/**
 * Reports whether external service credentials have been provided in `.env.local`.
 * Safe to call on the server; public checks use `NEXT_PUBLIC_*` variables.
 */
export function getIntegrationReadiness(): IntegrationReadiness {
  return {
    firebaseClient:
      isConfigured(process.env.NEXT_PUBLIC_FIREBASE_API_KEY, "your_") &&
      isConfigured(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, "your-"),
    firebaseAdmin:
      isConfigured(process.env.FIREBASE_PROJECT_ID, "your-") &&
      isConfigured(process.env.FIREBASE_CLIENT_EMAIL, "firebase-adminsdk-xxxxx") &&
      isConfigured(process.env.FIREBASE_PRIVATE_KEY, "-----BEGIN PRIVATE KEY-----\nYOUR_"),
    cloudinary:
      isConfigured(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, "your_") &&
      isConfigured(process.env.CLOUDINARY_API_KEY, "your_"),
    paystack:
      isConfigured(process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY, "pk_test_xxxx") &&
      isConfigured(process.env.PAYSTACK_SECRET_KEY, "sk_test_xxxx"),
  };
}
