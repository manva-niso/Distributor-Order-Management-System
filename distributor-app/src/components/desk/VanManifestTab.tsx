"use client";

import React from "react";
import { Boxes, MapPin, PhoneCall, Printer, RefreshCw, Truck } from "lucide-react";

interface VanManifestData {
  availableRoutes: string[];
  manifest: {
    vanNumber: string;
    driverName: string;
    totalOrders: number;
    totalMasterCases: number;
    totalFreeCases: number;
    approxTotalWeightKg: number;
    totalWholesaleValue: number;
    pickList: Array<{
      skuId: string;
      skuName: string;
      skuCode: string;
      brand: string;
      unitsPerCase: number;
      paidCases: number;
      freeCases: number;
      totalCases: number;
      totalPacks: number;
      approxWeightKg: number;
    }>;
    stops: Array<{
      orderId: string;
      stopNumber: number;
      retailerName: string;
      ownerName: string;
      paymentMode: string;
      address: string;
      phone: string;
      grandTotal: number;
      totalCases: number;
      lines: Array<{
        skuName: string;
        paidCases: number;
        freeCases: number;
      }>;
    }>;
  } | null;
}

interface VanManifestTabProps {
  manifestData: VanManifestData | null;
  selectedRoute: string;
  loadingManifest: boolean;
  lang: string;
  retailerNameFallbackMap: Record<string, string>;
  onSelectRoute: (route: string) => void;
  onRefresh: (route: string) => void;
}

export default function VanManifestTab({
  manifestData,
  selectedRoute,
  loadingManifest,
  lang,
  retailerNameFallbackMap,
  onSelectRoute,
  onRefresh,
}: VanManifestTabProps) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Select Delivery Beat / Vehicle Route
            </label>
            <select
              value={selectedRoute}
              onChange={(e) => onSelectRoute(e.target.value)}
              className="text-sm font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 mt-0.5 focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer"
            >
              {manifestData?.availableRoutes.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onRefresh(selectedRoute)}
            className="h-9 px-3 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingManifest ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Loading Sheet</span>
          </button>
        </div>
      </div>

      {loadingManifest ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-xs">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-700 mb-2" />
          Aggregating route picking list and stop sequence...
        </div>
      ) : !manifestData?.manifest ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-xs">
          No orders found for this route.
        </div>
      ) : (
        <>
          <div className="bg-slate-900 text-white rounded-xl p-4 shadow-sm grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Assigned Van</span>
              <span className="text-sm font-bold text-white mt-0.5 block font-mono">{manifestData.manifest.vanNumber}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Route Driver</span>
              <span className="text-sm font-bold text-white mt-0.5 block">{manifestData.manifest.driverName}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Orders</span>
              <span className="text-sm font-black text-white mt-0.5 block font-mono">{manifestData.manifest.totalOrders} Delivery Drops</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Cargo</span>
              <span className="text-sm font-black text-emerald-400 mt-0.5 block font-mono">{manifestData.manifest.totalMasterCases} Master Cases</span>
              <span className="text-[10px] text-slate-400">({manifestData.manifest.totalFreeCases} scheme free)</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Cargo Weight</span>
              <span className="text-sm font-black text-amber-400 mt-0.5 block font-mono">~{manifestData.manifest.approxTotalWeightKg} kg</span>
              <span className="text-[10px] text-slate-400">₹{Math.round(manifestData.manifest.totalWholesaleValue).toLocaleString("en-IN")} Load</span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="w-4 h-4 text-blue-700" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  1. Warehouse Vehicle Pick List (Aggregated Master Cases)
                </h3>
              </div>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-blue-100 text-blue-900 rounded font-mono">
                Rule [A22] Pick Slip
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-4">SKU / Item Description</th>
                    <th className="py-2.5 px-4">Brand</th>
                    <th className="py-2.5 px-4 text-center">Pack Spec</th>
                    <th className="py-2.5 px-4 text-center">Billed Cases</th>
                    <th className="py-2.5 px-4 text-center">Free Scheme Cases</th>
                    <th className="py-2.5 px-4 text-center bg-blue-50/70 text-blue-900">Total Cases to Load</th>
                    <th className="py-2.5 px-4 text-right">Approx Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {manifestData.manifest.pickList.map((item) => (
                    <tr key={item.skuId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{item.skuName}</span>
                        <span className="font-mono text-[10px] text-slate-400">{item.skuCode}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{item.brand}</td>
                      <td className="py-3 px-4 text-center font-mono text-slate-600">{item.unitsPerCase} pcs/case</td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-slate-900">{item.paidCases} cs</td>
                      <td className="py-3 px-4 text-center font-mono">
                        {item.freeCases > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                            +{item.freeCases} FREE
                          </span>
                        ) : (
                          <span className="text-slate-400">--</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-black text-sm bg-blue-50/40 text-blue-950">
                        {item.totalCases} cases
                        <span className="block text-[10px] text-slate-500 font-normal">({item.totalPacks} packs)</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">~{item.approxWeightKg} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-700" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  2. Van Drop-Off Stop Sequence & Driver Delivery Challans
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                {manifestData.manifest.stops.length} Stops in Delivery Order
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {manifestData.manifest.stops.map((stop) => (
                <div key={stop.orderId} className="p-4 hover:bg-slate-50/50 transition-colors space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-slate-900 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                        #{stop.stopNumber}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">
                            {lang === "hi"
                              ? retailerNameFallbackMap[stop.retailerName] || stop.retailerName
                              : stop.retailerName}
                          </h4>
                          <span className="text-xs text-slate-500">({stop.ownerName})</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              stop.paymentMode === "CREDIT"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {stop.paymentMode === "CREDIT" ? "Credit Approved" : "Cash on Delivery"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{stop.address}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <a
                        href={`tel:${stop.phone}`}
                        className="px-2.5 py-1 text-xs font-bold border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-700 flex items-center gap-1"
                      >
                        <PhoneCall className="w-3 h-3 text-slate-500" />
                        <span>{stop.phone}</span>
                      </a>
                      <div className="text-right">
                        <span className="font-mono font-black text-sm text-slate-900 block">
                          ₹{Math.round(stop.grandTotal).toLocaleString("en-IN")}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {stop.orderId} • {stop.totalCases} cases
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 flex flex-wrap gap-2 text-xs">
                    {stop.lines.map((ln, idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-slate-200 rounded px-2 py-1 text-[11px] flex items-center gap-1.5"
                      >
                        <span className="font-medium text-slate-800">{ln.skuName}:</span>
                        <span className="font-mono font-bold text-slate-900">{ln.paidCases} cs</span>
                        {ln.freeCases > 0 && (
                          <span className="font-mono font-bold text-emerald-700">(+{ln.freeCases} free)</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
