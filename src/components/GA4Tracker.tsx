"use client";

import { useEffect, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getClientDeviceClass, safeSendGAEvent } from "@/lib/tracking";

function GA4TrackerContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const query = searchParams?.toString();
    const url = pathname + (query ? `?${query}` : "");
    safeSendGAEvent("page_view", {
      page_path: url,
      page_location: typeof window !== "undefined" ? window.location.href : undefined,
      device_category: getClientDeviceClass(),
    });
  }, [pathname, searchParams]);

  return null;
}

export default function GA4Tracker() {
  return (
    <Suspense fallback={null}>
      <GA4TrackerContent />
    </Suspense>
  );
}

export function TrackViewItem({ item }: { item: any }) {
  useEffect(() => {
    if (item) {
      safeSendGAEvent("view_item", {
        currency: "INR",
        value: item.price,
        items: [
          {
            item_id: item.id,
            item_name: item.name || item.title,
            item_category: item.category,
            price: item.price,
          },
        ],
      });
      safeSendGAEvent("product_view", {
        item_id: item.id,
        item_name: item.name || item.title,
        item_category: item.category,
      });
    }
  }, [item]);

  return null;
}

export function TrackViewCart({ items, value }: { items: any[]; value: number }) {
  useEffect(() => {
    if (items && items.length > 0) {
      safeSendGAEvent("view_cart", {
        currency: "INR",
        value: value,
        items: items.map((item) => ({
          item_id: item.productId || item.id,
          item_name: item.product?.title || item.title,
          price: item.effectivePrice ?? item.price,
          quantity: item.quantity,
        })),
      });
    }
  }, [items, value]);

  return null;
}

export function TrackBeginCheckout({ items, value }: { items: any[]; value: number }) {
  useEffect(() => {
    if (items && items.length > 0) {
      safeSendGAEvent("begin_checkout", {
        currency: "INR",
        value: value,
        items: items.map((item) => ({
          item_id: item.productId || item.id,
          item_name: item.product?.title || item.title,
          price: item.effectivePrice ?? item.price,
          quantity: item.quantity,
        })),
      });
    }
  }, [items, value]);

  return null;
}
