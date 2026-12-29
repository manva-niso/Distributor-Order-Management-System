"use client";

import React from "react";
import { AlertTriangle, MessageSquare, PhoneCall, Users } from "lucide-react";

interface DormantRetailerRow {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  route: string;
  address: string;
  daysInactive: number;
  availableCredit: number;
  creditLimit: number;
  avgOrderValue: number;
  churnRisk: string;
  activePromoTextHindi: string;
  whatsappDeepLink: string;
}

interface DormantDataPayload {
  totalRetailers: number;
  dormantCount: number;
  dormantRetailers: DormantRetailerRow[];
}

interface DormantTabProps {
  dormantData: DormantDataPayload | null;
  dormantDays: number;
  onSelectThreshold: (days: number) => void;
  onOpenNudge: (retailer: DormantRetailerRow) => void;
}

export default function DormantTab({
  dormantData,
  dormantDays,
  onSelectThreshold,
  onOpenNudge,
}: DormantTabProps) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                14-Day Dormant Retailers Retention Dashboard
              </h3>
              <span className="text-[10px] font-mono uppercase bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded font-bold">
                Rule [A23]
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Kirana accounts with zero orders in ≥14 days. 1-tap WhatsApp re-order nudges with live promo schemes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-600">Threshold:</span>
          {[14, 21, 28].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => onSelectThreshold(days)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                dormantDays === days
                  ? "bg-amber-800 text-white shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              {days}+ Days
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Directory Kiranas</span>
          <span className="text-2xl font-black text-slate-900 font-mono mt-1 block">{dormantData?.totalRetailers ?? "--"}</span>
          <span className="text-[10px] text-slate-400">Jabalpur Network</span>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 shadow-xs">
          <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">Dormant ({dormantDays}+ Days)</span>
          <span className="text-2xl font-black text-amber-900 font-mono mt-1 block">{dormantData?.dormantCount ?? 0}</span>
          <span className="text-[10px] text-amber-700 font-bold">Churn Risk Accounts</span>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-xl p-3 shadow-xs">
          <span className="text-[11px] font-bold text-red-900 uppercase tracking-wider block">Critical Churn (≥21 Days)</span>
          <span className="text-2xl font-black text-red-900 font-mono mt-1 block">
            {dormantData?.dormantRetailers.filter((r) => r.churnRisk === "CRITICAL").length ?? 0}
          </span>
          <span className="text-[10px] text-red-700 font-bold">Urgent Sales Beat Visit</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">At-Risk Monthly Volume</span>
          <span className="text-2xl font-black text-slate-900 font-mono mt-1 block">
            ₹
            {dormantData?.dormantRetailers
              .reduce((acc, r) => acc + (r.avgOrderValue || 0), 0)
              .toLocaleString("en-IN") ?? "0"}
          </span>
          <span className="text-[10px] text-slate-400">Estimated Turnover</span>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Kirana Shop / Owner</th>
                <th className="py-3 px-4">Route / Beat</th>
                <th className="py-3 px-4 text-center">Inactivity</th>
                <th className="py-3 px-4 text-right">Available Credit</th>
                <th className="py-3 px-4 text-right">Avg Order Value</th>
                <th className="py-3 px-4 text-center">Churn Risk</th>
                <th className="py-3 px-4 text-right">Retention Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dormantData?.dormantRetailers.map((ret) => (
                <tr key={ret.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4">
                    <span className="font-bold text-slate-900 block text-sm">{ret.name}</span>
                    <span className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <span>{ret.ownerName}</span>
                      <span>•</span>
                      <span className="font-mono">{ret.phone}</span>
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-slate-600">
                    <span className="font-medium text-slate-800 block">{ret.route}</span>
                    <span className="text-[10px] text-slate-400 truncate max-w-[180px] block">{ret.address}</span>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <span className="font-mono font-bold text-amber-900 text-sm block">{ret.daysInactive} days</span>
                    <span className="text-[10px] text-slate-400">no order</span>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <span className="font-mono font-bold text-emerald-800 block">
                      ₹{ret.availableCredit.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[10px] text-slate-400">of ₹{ret.creditLimit.toLocaleString("en-IN")}</span>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <span className="font-mono font-bold text-slate-900 block">
                      ₹{ret.avgOrderValue.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[10px] text-slate-400">per order avg</span>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    {ret.churnRisk === "CRITICAL" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                        <AlertTriangle className="w-3 h-3" />
                        <span>CRITICAL</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        <span>HIGH RISK</span>
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <a
                        href={`tel:${ret.phone}`}
                        className="px-2.5 py-1.5 text-xs font-bold border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-700 flex items-center gap-1 transition-colors"
                        title="Call Retailer"
                      >
                        <PhoneCall className="w-3.5 h-3.5 text-slate-500" />
                        <span>Call</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => onOpenNudge(ret)}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>WhatsApp Nudge</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
