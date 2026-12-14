import "server-only";
import { NIGERIAN_STATES } from "@/lib/constants/nigeria-states";
import { getAdminDb } from "@/lib/firebase/admin";
import { FALLBACK_DEFAULTS, type DeliveryDefaults } from "@/lib/collection/fees";
import { normaliseDeliveryDays } from "@/lib/collection/schedule";

export const COLLECTION_CENTERS_COLLECTION = "collectionCenters";
/** Document inside the collection centres collection that holds the default fees. */
export const DEFAULTS_DOC_ID = "defaults";

export interface CollectionCenterView {
  stateId: string;
  stateName: string;
  /** Other-state fee override for this state, in kobo. null = use the default. */
  deliveryFeeKobo: number | null;
  /** The two weekdays (0 = Sunday … 6 = Saturday) deliveries from Lagos reach this state. */
  deliveryDays: number[];
}

export interface DeliveryTableView {
  centers: CollectionCenterView[];
  defaults: DeliveryDefaults;
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("The store is not connected to its database yet.");
  return db;
}

export async function getDeliveryDefaults(): Promise<DeliveryDefaults> {
  const snap = await requireDb().collection(COLLECTION_CENTERS_COLLECTION).doc(DEFAULTS_DOC_ID).get();
  const data = snap.data();
  return {
    sameStateKobo: typeof data?.sameStateKobo === "number" ? data.sameStateKobo : FALLBACK_DEFAULTS.sameStateKobo,
    otherStateKobo: typeof data?.otherStateKobo === "number" ? data.otherStateKobo : FALLBACK_DEFAULTS.otherStateKobo,
  };
}

/** Every state with its optional override, plus the default fees. */
export async function getDeliveryTable(): Promise<DeliveryTableView> {
  const db = requireDb();
  const [snap, defaults] = await Promise.all([db.collection(COLLECTION_CENTERS_COLLECTION).get(), getDeliveryDefaults()]);
  const overrides = new Map<string, number | null>();
  const dayMap = new Map<string, number[]>();
  snap.docs.forEach((doc) => {
    const fee = doc.data().deliveryFeeKobo;
    overrides.set(doc.id, typeof fee === "number" ? fee : null);
    dayMap.set(doc.id, normaliseDeliveryDays(doc.data().deliveryDays));
  });
  return {
    defaults,
    centers: NIGERIAN_STATES.map((state) => ({
      stateId: state.id,
      stateName: state.name,
      deliveryFeeKobo: overrides.get(state.id) ?? null,
      deliveryDays: dayMap.get(state.id) ?? [],
    })),
  };
}

/** Admin sets the other-state fee for one state. */
export async function setCollectionCenterFee(stateId: string, deliveryFeeKobo: number | null): Promise<void> {
  const db = requireDb();
  await db
    .collection(COLLECTION_CENTERS_COLLECTION)
    .doc(stateId)
    .set({ state: stateId, deliveryFeeKobo, updatedAt: new Date().toISOString() }, { merge: true });
}

/** Admin sets the two default fees. */
export async function setDeliveryDefaults(defaults: DeliveryDefaults): Promise<void> {
  const db = requireDb();
  await db
    .collection(COLLECTION_CENTERS_COLLECTION)
    .doc(DEFAULTS_DOC_ID)
    .set({ ...defaults, updatedAt: new Date().toISOString() }, { merge: true });
}

/** Admin sets the two weekdays deliveries reach one state. Stored as a sorted list. */
export async function setCollectionCenterDeliveryDays(stateId: string, days: number[]): Promise<void> {
  const db = requireDb();
  await db
    .collection(COLLECTION_CENTERS_COLLECTION)
    .doc(stateId)
    .set({ state: stateId, deliveryDays: normaliseDeliveryDays(days), updatedAt: new Date().toISOString() }, { merge: true });
}
