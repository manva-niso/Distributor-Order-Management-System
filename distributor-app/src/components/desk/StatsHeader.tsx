"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Clock, FileText } from "lucide-react";

export interface DeskStatsSummary {
  totalOrders: number;
  needsReviewCount: number;
  creditHoldCount: number;
  verifiedCount: number;
  exportedCount: number;
  totalWholesaleValue: number;
}

interface StatsHeaderProps {
  stats: DeskStatsSummary | null;
  statusFilter: string;
  onSelectStatus: (status: string) => void;
}

export default function StatsHeader({ stats, statusFilter, onSelectStatus }: StatsHeaderProps) {
  return (
    <section className="bg-white border-b border-slate-200 py-3 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Total Orders Today
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-xl font-black text-slate-900 font-mono">
                {stats?.totalOrders ?? "--"}
              </span>
              <span className="text-xs text-slate-500 font-mono">
                ₹{Math.round(stats?.totalWholesaleValue ?? 0).toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          <div
            onClick={() => onSelectStatus("PLACED")}
            className={`border rounded-lg p-2.5 cursor-pointer transition-colors ${
              statusFilter === "PLACED"
                ? "bg-amber-100/60 border-amber-400"
                : "bg-amber-50/50 border-amber-200 hover:bg-amber-100/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                Needs Review
              </span>
              <Clock className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <span className="text-xl font-black text-amber-900 font-mono mt-1 block">
              {stats?.needsReviewCount ?? 0}
            </span>
          </div>

          <div
            onClick={() => onSelectStatus("CREDIT_HOLD")}
            className={`border rounded-lg p-2.5 cursor-pointer transition-colors ${
              statusFilter === "CREDIT_HOLD"
                ? "bg-red-100/60 border-red-400"
                : "bg-red-50/50 border-red-200 hover:bg-red-100/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-red-800 uppercase tracking-wider">
                Credit Holds
              </span>
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
            </div>
            <span className="text-xl font-black text-red-900 font-mono mt-1 block">
              {stats?.creditHoldCount ?? 0}
            </span>
          </div>

          <div
            onClick={() => onSelectStatus("VERIFIED")}
            className={`border rounded-lg p-2.5 cursor-pointer transition-colors ${
              statusFilter === "VERIFIED"
                ? "bg-emerald-100/60 border-emerald-400"
                : "bg-emerald-50/50 border-emerald-200 hover:bg-emerald-100/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                Confirmed / Verified
              </span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <span className="text-xl font-black text-emerald-900 font-mono mt-1 block">
              {stats?.verifiedCount ?? 0}
            </span>
          </div>

          <div
            onClick={() => onSelectStatus("EXPORTED_TALLY")}
            className={`border rounded-lg p-2.5 cursor-pointer transition-colors ${
              statusFilter === "EXPORTED_TALLY"
                ? "bg-purple-100/60 border-purple-400"
                : "bg-purple-50/50 border-purple-200 hover:bg-purple-100/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-purple-800 uppercase tracking-wider">
                Tally Exported
              </span>
              <FileText className="w-3.5 h-3.5 text-purple-600" />
            </div>
            <span className="text-xl font-black text-purple-900 font-mono mt-1 block">
              {stats?.exportedCount ?? 0}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
