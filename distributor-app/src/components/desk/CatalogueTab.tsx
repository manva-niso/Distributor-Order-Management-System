"use client";

import React from "react";
import Link from "next/link";
import { Database, Plus, Search } from "lucide-react";
import type { SeedSku } from "@/db/seed-data";

interface CatalogueTabProps {
  catalogueSkus: SeedSku[];
  filteredSkus: SeedSku[];
  loadingCatalogue: boolean;
  catalogueSearch: string;
  catalogueCategory: string;
  stockUpdatingSkuId: string | null;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onOpenAddModal: () => void;
  onStockDelta: (skuId: string, delta: number) => void;
}

export default function CatalogueTab({
  catalogueSkus,
  filteredSkus,
  loadingCatalogue,
  catalogueSearch,
  catalogueCategory,
  stockUpdatingSkuId,
  onSearchChange,
  onCategoryChange,
  onOpenAddModal,
  onStockDelta,
}: CatalogueTabProps) {
  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search product or brand..."
              value={catalogueSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-emerald-600 focus:bg-white"
            />
          </div>

          <select
            value={catalogueCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="text-xs font-semibold px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-emerald-600 shrink-0"
          >
            <option value="ALL">All Categories</option>
            <option value="Biscuits">Biscuits</option>
            <option value="Tea">Tea & Beverages</option>
            <option value="Oils">Edible Oils & Ghee</option>
            <option value="Laundry">Laundry & Detergents</option>
            <option value="Personal">Personal Care</option>
            <option value="Foods">Packaged Foods</option>
            <option value="Home">Home Care</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="px-3.5 py-2 text-xs font-bold rounded-lg bg-emerald-800 text-white hover:bg-emerald-900 shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add Product</span>
          </button>

          <Link
            href="/setup"
            className="px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-emerald-700" />
            <span>Excel Hub</span>
          </Link>
        </div>
      </div>

      {/* Inventory KPI Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Products</span>
          <span className="text-xl font-black text-slate-900 font-mono mt-0.5 block">{catalogueSkus.length}</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Warehouse Stock</span>
          <span className="text-xl font-black text-emerald-800 font-mono mt-0.5 block">
            {catalogueSkus.reduce((sum, s) => sum + (s.stockCases || 0), 0).toLocaleString("en-IN")} Cases
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Stock Value</span>
          <span className="text-xl font-black text-slate-900 font-mono mt-0.5 block">
            ₹{Math.round(catalogueSkus.reduce((sum, s) => sum + (s.stockCases || 0) * (s.dealerPrice || 0), 0)).toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      {/* Catalogue Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-3">Product Name & Code</th>
                <th className="py-2.5 px-3">Category / Pack</th>
                <th className="py-2.5 px-3">Wholesale Price</th>
                <th className="py-2.5 px-3">GST</th>
                <th className="py-2.5 px-3">Trade Scheme</th>
                <th className="py-2.5 px-3">Warehouse Stock</th>
                <th className="py-2.5 px-3 text-right">Quick Stock Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredSkus.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    {loadingCatalogue ? "Loading catalog..." : "No products found."}
                  </td>
                </tr>
              ) : (
                filteredSkus.map((sku) => (
                  <tr key={sku.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-900 block truncate max-w-[220px]" title={sku.name}>
                        {sku.name}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 block truncate max-w-[200px]">
                        {sku.code || sku.id} • {sku.brand}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="text-slate-700 block truncate max-w-[140px]">{sku.category}</span>
                      <span className="text-[11px] text-slate-400 block">{sku.packSize} ({sku.unitsPerCase} cs)</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono font-bold text-slate-900">
                      ₹{sku.dealerPrice.toLocaleString("en-IN")}
                      <span className="text-[10px] font-normal text-slate-400 block">₹{Math.round(sku.dealerPrice / (sku.unitsPerCase || 24))} / pack</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-600">
                      {sku.gstRate}%
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {sku.schemeType === "FREE_GOODS" && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          Buy 10 Get 1 Free
                        </span>
                      )}
                      {sku.schemeType === "FLAT_REBATE" && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-300">
                          Flat Rebate
                        </span>
                      )}
                      {sku.schemeType === "SLAB_DISCOUNT" && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                          Slab Discount
                        </span>
                      )}
                      {(!sku.schemeType || sku.schemeType === "NONE") && (
                        <span className="text-[10px] text-slate-400 font-semibold">Standard</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`font-mono font-bold px-2 py-0.5 rounded text-xs ${
                        sku.stockCases < 20 ? "bg-red-100 text-red-800" : "bg-emerald-50 text-emerald-800"
                      }`}>
                        {sku.stockCases} Cases
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={stockUpdatingSkuId === sku.id || sku.stockCases <= 0}
                          onClick={() => onStockDelta(sku.id, -5)}
                          className="px-1.5 py-0.5 text-[10px] font-bold rounded border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          title="Deduct 5 cases"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          disabled={stockUpdatingSkuId === sku.id}
                          onClick={() => onStockDelta(sku.id, 10)}
                          className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 disabled:opacity-40"
                          title="Add 10 cases"
                        >
                          +10 cs
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
