/** Client-safe. The 36 states and the FCT, used for sign-up, seller registration, checkout and the shop filter. */

export const HEAD_OFFICE_STATE_ID = "lagos";

export interface NigerianState {
  id: string;
  name: string;
}

export const NIGERIAN_STATES: NigerianState[] = [
  { id: "abia", name: "Abia" },
  { id: "adamawa", name: "Adamawa" },
  { id: "akwa-ibom", name: "Akwa Ibom" },
  { id: "anambra", name: "Anambra" },
  { id: "bauchi", name: "Bauchi" },
  { id: "bayelsa", name: "Bayelsa" },
  { id: "benue", name: "Benue" },
  { id: "borno", name: "Borno" },
  { id: "cross-river", name: "Cross River" },
  { id: "delta", name: "Delta" },
  { id: "ebonyi", name: "Ebonyi" },
  { id: "edo", name: "Edo" },
  { id: "ekiti", name: "Ekiti" },
  { id: "enugu", name: "Enugu" },
  { id: "gombe", name: "Gombe" },
  { id: "imo", name: "Imo" },
  { id: "jigawa", name: "Jigawa" },
  { id: "kaduna", name: "Kaduna" },
  { id: "kano", name: "Kano" },
  { id: "katsina", name: "Katsina" },
  { id: "kebbi", name: "Kebbi" },
  { id: "kogi", name: "Kogi" },
  { id: "kwara", name: "Kwara" },
  { id: "lagos", name: "Lagos" },
  { id: "nasarawa", name: "Nasarawa" },
  { id: "niger", name: "Niger" },
  { id: "ogun", name: "Ogun" },
  { id: "ondo", name: "Ondo" },
  { id: "osun", name: "Osun" },
  { id: "oyo", name: "Oyo" },
  { id: "plateau", name: "Plateau" },
  { id: "rivers", name: "Rivers" },
  { id: "sokoto", name: "Sokoto" },
  { id: "taraba", name: "Taraba" },
  { id: "yobe", name: "Yobe" },
  { id: "zamfara", name: "Zamfara" },
  { id: "fct", name: "Federal Capital Territory (Abuja)" },
];

export const NIGERIAN_STATE_IDS = NIGERIAN_STATES.map((s) => s.id);

export function stateName(id: string | undefined): string {
  return NIGERIAN_STATES.find((s) => s.id === id)?.name ?? "";
}

export function isNigerianStateId(id: string): boolean {
  return NIGERIAN_STATE_IDS.includes(id);
}
