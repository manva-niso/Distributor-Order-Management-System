"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Truck,
} from "lucide-react";

export interface OrdersTableOrder {
  id: string;
  occVersion: number;
  createdAt: string | Date;
  retailerName: string;
  retailerNameHi?: string;
  route?: string;
  routeHi?: string;
  orderSource?: string;
  mediaUrl?: string;
  mediaType?: string;
  totalItemsCount: number;
  totalCasesCount: number;
  grandTotal: number;
  status: string;
}

interface OrdersTableProps<T extends OrdersTableOrder> {
  orders: T[];
  lang: string;
  retailerNameFallbackMap: Record<string, string>;
  routeHindiMap: Record<string, string>;
  onReleaseHold: (order: T) => void;
}

export default function OrdersTable<T extends OrdersTableOrder>({
  orders,
  lang,
  retailerNameFallbackMap,
  routeHindiMap,
  onReleaseHold,
}: OrdersTableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
            <th className="py-3 px-4">Order ID</th>
            <th className="py-3 px-4">Retailer / Beat</th>
            <th className="py-3 px-4">Source</th>
            <th className="py-3 px-4">Items / Cases</th>
            <th className="py-3 px-4 text-right">Invoice Total</th>
            <th className="py-3 px-4 text-center">Status</th>
            <th className="py-3 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {orders.map((ord) => {
            const isCreditHold = ord.status === "CREDIT_HOLD";

            return (
              <tr
                key={ord.id}
                className={`hover:bg-slate-50/80 transition-colors ${
                  isCreditHold ? "bg-red-50/20" : ""
                }`}
              >
                <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                  {ord.id}
                  <span className="block text-[10px] text-slate-400 font-normal">
                    v{ord.occVersion} • {new Date(ord.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </td>

                <td className="py-3.5 px-4">
                  <span className="font-bold text-slate-900 block leading-tight">
                    {lang === "hi"
                      ? ord.retailerNameHi || retailerNameFallbackMap[ord.retailerName] || ord.retailerName
                      : ord.retailerName}
                  </span>
                  <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <Truck className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>
                      {lang === "hi"
                        ? ord.routeHi || (ord.route && routeHindiMap[ord.route]) || ord.route || "सामान्य बीट"
                        : ord.route || "General Beat"}
                    </span>
                  </span>
                </td>

                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                    {ord.orderSource === "WHATSAPP_AI" && "📱 WhatsApp AI"}
                    {ord.orderSource === "PORTAL_CATALOGUE" && "🛒 Retailer App"}
                    {ord.orderSource === "SALESMAN_COUNTER" && "💼 Sales Counter"}
                    {!ord.orderSource && "📱 Direct Text"}
                  </span>
                  {ord.mediaUrl && (
                    <a
                      href={ord.mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1 text-[10px] font-bold text-indigo-700 hover:text-indigo-900 mt-0.5 hover:underline"
                    >
                      {ord.mediaType === "audio" ? "🎙️ Voice Note" : "📸 Paper Slip"}
                      <span>↗</span>
                    </a>
                  )}
                </td>

                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="font-medium text-slate-800">{ord.totalItemsCount} items</span>
                  <span className="text-slate-400 text-[11px] block">{ord.totalCasesCount} total cases</span>
                </td>

                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <span className="font-mono font-bold text-slate-900 text-sm block">
                    ₹{Math.round(ord.grandTotal).toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] text-slate-400">Incl. GST</span>
                </td>

                <td className="py-3.5 px-4 text-center whitespace-nowrap">
                  {ord.status === "PLACED" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      <Clock className="w-3 h-3" />
                      <span>Needs Review</span>
                    </span>
                  )}
                  {ord.status === "CREDIT_HOLD" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                      <AlertTriangle className="w-3 h-3" />
                      <span>Credit Hold</span>
                    </span>
                  )}
                  {ord.status === "VERIFIED" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Confirmed</span>
                    </span>
                  )}
                  {ord.status === "EXPORTED_TALLY" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                      <FileText className="w-3 h-3" />
                      <span>Exported (Tally)</span>
                    </span>
                  )}
                  {ord.status === "CANCELLED" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 line-through">
                      Cancelled
                    </span>
                  )}
                </td>

                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1.5">
                    {isCreditHold && (
                      <button
                        type="button"
                        onClick={() => onReleaseHold(ord)}
                        className="px-2.5 py-1.5 text-xs font-bold rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer"
                      >
                        Release Hold
                      </button>
                    )}

                    <Link
                      href={`/desk/orders/${ord.id}`}
                      className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs flex items-center gap-1 transition-colors"
                    >
                      <span>Verify</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
