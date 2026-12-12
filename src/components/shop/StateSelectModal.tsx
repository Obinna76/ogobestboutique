"use client";

import { X } from "lucide-react";
import { NIGERIAN_STATES } from "@/lib/constants/nigeria-states";

/** Pick a state to filter the shop by. Used for "Other state". */
export function StateSelectModal({
  selectedId,
  onSelect,
  onClose,
}: {
  selectedId: string;
  onSelect: (stateId: string) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="state-select-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="state-select-title" className="font-sans text-base font-bold text-[#111111]">
            Choose a state
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#111111] hover:bg-[#F7F5F2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-[#6E6A63]">Show products sold from this state.</p>

        <div className="mt-4 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {NIGERIAN_STATES.map((state) => {
            const isSelected = state.id === selectedId;
            return (
              <button
                key={state.id}
                type="button"
                onClick={() => onSelect(state.id)}
                className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                  isSelected
                    ? "border-[#111111] bg-[#111111] text-white"
                    : "border-[#DED9D0] bg-[#F7F5F2] text-[#111111] hover:border-[#111111]"
                }`}
              >
                {state.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
