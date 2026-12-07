"use client";

import { getClientAuth } from "@/lib/firebase/client";
import type { ProductImage } from "@/types/store";

export const MAX_PRODUCT_IMAGES = 6;
const MAX_FILE_BYTES = 8 * 1024 * 1024;

interface SignResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
}

async function getSignature(): Promise<SignResponse> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("You must be signed in as an admin to upload images.");
  const token = await user.getIdToken();

  const response = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`Upload signing failed (${response.status}).`);
  }
  return (await response.json()) as SignResponse;
}

/**
 * Uploads product images directly to Cloudinary using a server-issued signature.
 * Files are validated before any network request is made.
 */
export async function uploadProductImages(
  files: File[],
  altText: string,
): Promise<ProductImage[]> {
  if (files.length === 0) return [];
  if (files.length > MAX_PRODUCT_IMAGES) {
    throw new Error(`Choose up to ${MAX_PRODUCT_IMAGES} images.`);
  }
  for (const file of files) {
    if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is larger than 8 MB.`);
  }

  const signed = await getSignature();
  const endpoint = `https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`;

  const uploaded: ProductImage[] = [];
  for (const file of files) {
    const body = new FormData();
    body.append("file", file);
    body.append("api_key", signed.apiKey);
    body.append("timestamp", String(signed.timestamp));
    body.append("folder", signed.folder);
    body.append("signature", signed.signature);

    const response = await fetch(endpoint, { method: "POST", body });
    if (!response.ok) {
      throw new Error(`Cloudinary rejected ${file.name} (${response.status}).`);
    }
    const data = (await response.json()) as {
      public_id: string;
      secure_url: string;
      width?: number;
      height?: number;
    };
    uploaded.push({
      publicId: data.public_id,
      url: data.secure_url,
      alt: altText,
      width: data.width,
      height: data.height,
    });
  }
  return uploaded;
}
