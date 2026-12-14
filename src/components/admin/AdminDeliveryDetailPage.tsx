"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Phone } from "lucide-react";
import { subscribeToAdminOrders } from "@/lib/data/admin-sync";
import { fetchAdminSellers } from "@/lib/sellers/client";
import { buildSellerWhatsAppUrl, buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { stateName } from "@/lib/constants/nigeria-states";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import type { Order, Seller } from "@/types/store";

/** One package in a delivery bucket: the seller who packed it and the buyer it goes to, with contact details. */
export function AdminDeliveryDetailPage({
  stateId,
  orderId,
  sellerId,
}: {
  stateId: string;
  orderId: string;
  sellerId: string;
}) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [sellers, setSellers] = useState<Seller[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeToAdminOrders(
      (list) => setOrders(list),
      (err) => setError(err.message),
    );
  }, []);

  useEffect(() => {
    fetchAdminSellers()
      .then(setSellers)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sellers."));
  }, []);

  const order = useMemo(() => orders?.find((o) => o.id === orderId) ?? null, [orders, orderId]);
  const seller = useMemo(() => sellers?.find((s) => s.id === sellerId) ?? null, [sellers, sellerId]);

  if (error) return <p className="p-8 text-sm text-red-700">{error}</p>;
  if (!orders || !sellers) return <p className="p-8 text-sm text-[#6E6A63]">Loading delivery…</p>;

  const backHref = `/admin/delivery/${stateId}`;

  if (!order) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#111111]">This delivery could not be found.</p>
        <Link href={backHref} className="mt-4 inline-block text-xs font-semibold underline">
          Back to delivery buckets
        </Link>
      </div>
    );
  }

  const sellerName = seller?.businessName ?? order.sellerNames?.[sellerId] ?? "Seller";
  const sellerPhone = seller?.whatsappNumber ?? "";
  const sellerWa = normalizeNigerianWhatsApp(sellerPhone);
  const buyerWa = normalizeNigerianWhatsApp(order.customer.phone);
  const items = order.items.filter((item) => item.sellerId === sellerId);
  const buyerState = stateName(order.deliveryState ?? stateId);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6A63] hover:text-[#111111]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to delivery buckets
      </Link>

      <div>
        <p className="text-[11px] uppercase tracking-wide text-[#6E6A63]">Delivery</p>
        <h1 className="font-sans text-xl font-bold text-[#111111]">{order.orderCode}</h1>
        <p className="mt-1 text-sm text-[#6E6A63]">
          {sellerName} → {order.customer.fullName}
        </p>
      </div>

      <section className="space-y-3 rounded-2xl border border-[#ECE8E1] bg-white p-5">
        <h2 className="text-sm font-bold text-[#111111]">Seller</h2>
        <p className="text-sm font-semibold text-[#111111]">{sellerName}</p>
        <p className="text-xs text-[#6E6A63]">
          {seller?.businessAddress || "No business address on file"}
          {seller?.state ? `, ${stateName(seller.state)}` : ""}
        </p>
        <ContactRow phone={sellerPhone} waHref={sellerWa ? buildSellerWhatsAppUrl({ sellerWhatsApp: sellerPhone, sellerName, orderCode: order.orderCode }) : null} />
      </section>

      <section className="space-y-3 rounded-2xl border border-[#ECE8E1] bg-white p-5">
        <h2 className="text-sm font-bold text-[#111111]">Buyer</h2>
        <p className="text-sm font-semibold text-[#111111]">{order.customer.fullName}</p>
        <p className="text-xs text-[#6E6A63]">
          {order.deliveryAddress || "No delivery address"}, {buyerState}
        </p>
        {order.deliveryNote && <p className="text-xs font-semibold text-[#111111]">Note for rider: {order.deliveryNote}</p>}
        {order.customer.email && <p className="text-xs text-[#6E6A63]">{order.customer.email}</p>}
        <ContactRow
          phone={order.customer.phone}
          waHref={
            buyerWa
              ? buildWhatsAppUrl(
                  `Hello ${order.customer.fullName}, this is OgoBest Boutique about your delivery ${order.orderCode}.`,
                  buyerWa,
                )
              : null
          }
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-[#ECE8E1] bg-white p-5">
        <h2 className="text-sm font-bold text-[#111111]">Items from this seller</h2>
        <ul className="divide-y divide-[#ECE8E1]">
          {items.map((item, index) => (
            <li key={`${item.productId}:${index}`} className="py-2 text-sm text-[#111111]">
              {item.quantity} × {item.name} {item.size ? <span className="text-[#6E6A63]">({item.size})</span> : null}
            </li>
          ))}
          {items.length === 0 && <li className="py-2 text-sm text-[#6E6A63]">No items found for this seller.</li>}
        </ul>
      </section>
    </div>
  );
}

function ContactRow({ phone, waHref }: { phone: string; waHref: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {phone ? (
        <a href={`tel:${phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 rounded-full border border-[#DED9D0] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#F7F5F2]">
          <Phone className="h-3.5 w-3.5" /> {phone}
        </a>
      ) : (
        <span className="text-xs text-[#6E6A63]">No phone number</span>
      )}
      <WhatsAppLink href={waHref} />
    </div>
  );
}
