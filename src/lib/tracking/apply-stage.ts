import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { STAGE_RANK } from "@/lib/tracking/stage-path";
import type { Order, TrackingEvent, TrackingStatus } from "@/types/store";

/**
 * Moves an order forward to a delivery stage and records it as an automatic checkpoint.
 * Returns the same object when nothing changes: the stage is behind, already reached, or not on the delivery path.
 */
export function applyStage(order: Order, status: TrackingStatus, location: string, timestamp: string): Order {
  const current = STAGE_RANK[order.trackingStatus];
  const next = STAGE_RANK[status];
  if (current === undefined || next === undefined || next <= current) return order;

  const event: TrackingEvent = {
    status,
    title: TRACKING_STAGE_LABELS[status],
    location,
    automatic: true,
    timestamp,
  };
  return {
    ...order,
    trackingStatus: status,
    currentLocation: location,
    trackingHistory: [event, ...order.trackingHistory],
    updatedAt: timestamp,
  };
}
