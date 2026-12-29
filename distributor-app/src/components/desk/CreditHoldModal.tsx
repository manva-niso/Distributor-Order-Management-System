"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";

interface HoldOrderSummary {
  id: string;
  retailerName: string;
  retailerNameHi?: string;
  creditHoldReason?: string;
  grandTotal: number;
}

interface CreditHoldModalProps {
  order: HoldOrderSummary | null;
  lang: string;
  fallbackNameMap: Record<string, string>;
  releaseNote: string;
  releasing: boolean;
  onChangeNote: (note: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export default function CreditHoldModal({
  order,
  lang,
  fallbackNameMap,
  releaseNote,
  releasing,
  onChangeNote,
  onClose,
  onConfirm,
}: CreditHoldModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4 text-slate-900 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <span>Release Credit Hold (#{order.id})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-lg leading-none"
          >
            &times;
          </button>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-950 space-y-1">
          <span className="font-bold block text-red-900">
            {lang === "hi" ? "किराना दुकान: " : "Kirana: "}
            {lang === "hi"
              ? order.retailerNameHi || fallbackNameMap[order.retailerName] || order.retailerName
              : order.retailerName}
          </span>
          <p className="text-red-800 text-[11px]">
            {order.creditHoldReason || "Order exceeds approved credit headroom."}
          </p>
          <div className="font-mono text-xs font-bold pt-1 text-slate-800">
            Order Value: ₹{Math.round(order.grandTotal).toLocaleString("en-IN")}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 block">
            Office Authorization Note / Justification:
          </label>
          <input
            type="text"
            value={releaseNote}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="e.g. Cash payment on delivery promised"
            className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-700"
          />
          <span className="text-[10px] text-slate-500 block">
            Recorded in audit logs as approved by Sunil Clerk (Central Desk).
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={releasing}
            className="px-4 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            {releasing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Releasing...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve & Verify Order</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
