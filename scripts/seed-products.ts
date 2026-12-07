/**
 * Seeds the Firestore `products` collection with the typed mock catalog.
 * Safe to re-run: each product is written with its catalog id, so existing
 * documents are overwritten rather than duplicated.
 *
 * Usage: npm run seed:products
 */
import { cert, initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { MOCK_PRODUCTS } from "../src/data/mock-catalog";

async function main() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.split("\n").join("\n");

  if (!projectId || !clientEmail || !privateKey || privateKey.includes("YOUR_PRIVATE_KEY_HERE")) {
    console.error("Firebase Admin credentials are missing or still placeholders in .env.");
    process.exit(1);
  }

  if (getApps().length === 0) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  const db = getFirestore();

  const batch = db.batch();
  for (const product of MOCK_PRODUCTS) {
    const { id, ...data } = product;
    batch.set(db.collection("products").doc(id), data);
  }
  await batch.commit();

  console.log(`Seeded ${MOCK_PRODUCTS.length} products into Firestore "products".`);
}

main().catch((error) => {
  console.error("Seeding failed:", error);
  process.exit(1);
});
