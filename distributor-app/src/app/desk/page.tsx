"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  RefreshCw,
  ArrowRight,
  TrendingUp,
  Truck,
  Users,
  Database,
  LogOut,
  ExternalLink,
  ShieldCheck,
  Building2,
  Phone,
  Filter,
  Download,
  Copy,
  Check,
  FileCode,
  Printer,
  MessageSquare,
  PhoneCall,
  MapPin,
  Calendar,
  Boxes,
  RotateCcw,
  Package,
  Tag,
  Plus,
  Minus,
  Loader2,
} from "lucide-react";
import AddProductModal from "@/components/desk/AddProductModal";
import StatsHeader from "@/components/desk/StatsHeader";
import CreditHoldModal from "@/components/desk/CreditHoldModal";
import CleanSlateModal from "@/components/desk/CleanSlateModal";
import WhatsappNudgeModal from "@/components/desk/WhatsappNudgeModal";
import OrdersTable from "@/components/desk/OrdersTable";
import TallyBatchBar from "@/components/desk/TallyBatchBar";
import CatalogueTab from "@/components/desk/CatalogueTab";
import VanManifestTab from "@/components/desk/VanManifestTab";
import DormantTab from "@/components/desk/DormantTab";
import { SeedSku } from "@/db/seed-data";
import { useLiveStock, broadcastLocalStockChange, broadcastLocalDatabaseReset } from "@/lib/catalogue/useLiveStock";
import { clearAllKiranaClientData } from "@/lib/catalogue/cart-storage";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { getSkuDisplay, getRetailerDisplay, RETAILER_NAME_FALLBACK_MAP, ROUTE_HINDI_MAP } from "@/lib/i18n/trade-dict";

interface DeskOrder {
  id: string;
  retailerId: string;
  retailerName: string;
  retailerNameHi?: string;
  route?: string;
  routeHi?: string;
  retailerPhone?: string;
  placedBy: string;
  orderSource?: string;
  rawUtterance?: string;
  mediaUrl?: string;
  mediaType?: string;
  status: "PLACED" | "VERIFIED" | "CREDIT_HOLD" | "EXPORTED_TALLY" | "CANCELLED";
  subtotal: number;
  schemeDiscount: number;
  taxableAmount: number;
  totalGst: number;
  grandTotal: number;
  totalItemsCount: number;
  totalCasesCount: number;
  occVersion: number;
  creditHoldReason?: string;
  createdAt: string;
}

interface DeskStats {
  totalOrders: number;
  needsReviewCount: number;
  creditHoldCount: number;
  verifiedCount: number;
  exportedCount: number;
  totalWholesaleValue: number;
}

type TabType = "QUEUE" | "CREDIT_HOLDS" | "CATALOGUE" | "VAN_MANIFEST" | "DORMANT";

export default function OrderDeskPage() {
  const router = useRouter();
  const { lang, setLang, toggleLang } = useLanguage();
  const { stockMap, stockVersion, getStock } = useLiveStock();

  const [activeTab, setActiveTab] = useState<TabType>("QUEUE");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [orders, setOrders] = useState<DeskOrder[]>([]);
  const [stats, setStats] = useState<DeskStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Catalogue & Inventory State (Order Desk Fills & Manages the Catalog)
  const [catalogueSkus, setCatalogueSkus] = useState<SeedSku[]>([]);
  const [loadingCatalogue, setLoadingCatalogue] = useState(false);
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [catalogueCategory, setCatalogueCategory] = useState("ALL");
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [stockUpdatingSkuId, setStockUpdatingSkuId] = useState<string | null>(null);

  // Synchronize desk catalogue tab with live stock updates
  useEffect(() => {
    if (Object.keys(stockMap).length > 0) {
      setCatalogueSkus((prev) =>
        prev.map((s) => {
          const live = stockMap[s.id];
          if (live !== undefined && s.stockCases !== live) {
            return { ...s, stockCases: live };
          }
          return s;
        })
      );
    }
  }, [stockMap]);

  const fetchCatalogue = async () => {
    setLoadingCatalogue(true);
    try {
      const res = await fetch("/api/catalogue");
      const data = await res.json();
      if (data.success && data.skus) {
        setCatalogueSkus(data.skus);
      }
    } catch (err) {
      console.error("Failed to load catalog on desk:", err);
    } finally {
      setLoadingCatalogue(false);
    }
  };

  const handleStockDelta = async (skuId: string, delta: number) => {
    setStockUpdatingSkuId(skuId);
    try {
      const res = await fetch("/api/catalogue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_stock", skuId, stockDelta: delta }),
      });
      const data = await res.json();
      if (data.success && data.sku) {
        setCatalogueSkus((prev) =>
          prev.map((s) => (s.id === skuId ? { ...s, stockCases: data.sku.stockCases } : s))
        );
        broadcastLocalStockChange([{ id: skuId, stockCases: data.sku.stockCases }]);
      }
    } catch (err) {
      console.error("Stock update error:", err);
    } finally {
      setStockUpdatingSkuId(null);
    }
  };

  // Credit Hold Release Modal State
  const [selectedHoldOrder, setSelectedHoldOrder] = useState<DeskOrder | null>(null);
  const [releaseNote, setReleaseNote] = useState("Customer promised cash payment on van delivery");
  const [releasing, setReleasing] = useState(false);

  // Tally Export Modal State (Module 7)
  const [showTallyModal, setShowTallyModal] = useState(false);
  const [loadingTallyPreview, setLoadingTallyPreview] = useState(false);
  const [tallyPreview, setTallyPreview] = useState<{
    count: number;
    orders: Array<{ id: string; retailerName: string; route?: string; grandTotal: number; itemsCount: number }>;
    xmlPreview: string;
    fullXml: string;
    isValidXml: boolean;
  } | null>(null);
  const [tallyExporting, setTallyExporting] = useState(false);
  const [copiedTallyXml, setCopiedTallyXml] = useState(false);
  const [tallySuccessBanner, setTallySuccessBanner] = useState<string | null>(null);

  // Module 8: Van Route Manifest State
  const [manifestData, setManifestData] = useState<{
    availableRoutes: string[];
    selectedRoute: string;
    manifest: any;
  } | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<string>("Napier Town Route #4");
  const [loadingManifest, setLoadingManifest] = useState(false);

  // Module 9: 14-Day Dormant Retailers State
  const [dormantData, setDormantData] = useState<{
    totalRetailers: number;
    dormantCount: number;
    dormantRetailers: any[];
  } | null>(null);
  const [dormantDays, setDormantDays] = useState<number>(14);
  const [loadingDormant, setLoadingDormant] = useState(false);
  const [activeNudgeRetailer, setActiveNudgeRetailer] = useState<any | null>(null);

  // Master Clean Slate Reset State
  const [showCleanSlateModal, setShowCleanSlateModal] = useState(false);
  const [resettingDb, setResettingDb] = useState(false);



  const handleCleanSlateReset = async (mode: "clean_slate" | "factory_demo") => {
    setResettingDb(true);
    try {
      const res = await fetch("/api/setup/reset-db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (data.success) {
        clearAllKiranaClientData();
        broadcastLocalDatabaseReset(mode);
        setShowCleanSlateModal(false);
        await fetchOrders();
        await fetchCatalogue();
      }
    } catch (err) {
      console.error("Clean slate reset error:", err);
    } finally {
      setResettingDb(false);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url = new URL("/api/desk/orders", window.location.origin);
      if (statusFilter !== "ALL") url.searchParams.set("status", statusFilter);
      if (searchQuery.trim()) url.searchParams.set("q", searchQuery.trim());

      const res = await fetch(url.toString());
      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Failed to load orders");
      } else {
        setOrders(data.orders || []);
        setStats(data.stats || null);
      }
    } catch {
      setErrorMsg("Network error connecting to distributor server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchCatalogue();
  }, [statusFilter]);

  const fetchManifest = async (route?: string) => {
    setLoadingManifest(true);
    try {
      const url = new URL("/api/desk/van-manifest", window.location.origin);
      if (route) url.searchParams.set("route", route);
      const res = await fetch(url.toString());
      const data = await res.json();
      if (data.success) {
        setManifestData(data);
        if (data.selectedRoute) setSelectedRoute(data.selectedRoute);
      }
    } catch {
      console.error("Failed to load van manifest");
    } finally {
      setLoadingManifest(false);
    }
  };

  const fetchDormant = async (days = 14) => {
    setLoadingDormant(true);
    try {
      const url = new URL("/api/desk/dormant", window.location.origin);
      url.searchParams.set("days", days.toString());
      const res = await fetch(url.toString());
      const data = await res.json();
      if (data.success) {
        setDormantData(data);
      }
    } catch {
      console.error("Failed to load dormant retailers");
    } finally {
      setLoadingDormant(false);
    }
  };

  useEffect(() => {
    if (activeTab === "VAN_MANIFEST") {
      fetchManifest(selectedRoute);
    } else if (activeTab === "DORMANT") {
      fetchDormant(dormantDays);
    }
  }, [activeTab]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrders();
  };

  const handleQuickReleaseHold = async () => {
    if (!selectedHoldOrder) return;
    setReleasing(true);
    try {
      const res = await fetch(`/api/desk/orders/${selectedHoldOrder.id}/release-hold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedOccVersion: selectedHoldOrder.occVersion,
          authorizedBy: "Amit Jain (Central Desk)",
          approvalNote: releaseNote,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Failed to release credit hold.");
      } else {
        setSelectedHoldOrder(null);
        fetchOrders();
      }
    } catch {
      alert("Network error releasing credit hold.");
    } finally {
      setReleasing(false);
    }
  };

  const handleOpenTallyModal = async () => {
    setShowTallyModal(true);
    setLoadingTallyPreview(true);
    setCopiedTallyXml(false);
    try {
      const res = await fetch("/api/tally/preview");
      const data = await res.json();
      if (data.success) {
        setTallyPreview(data);
      } else {
        alert(data.error || "Failed to load Tally preview.");
      }
    } catch {
      alert("Network error fetching Tally export preview.");
    } finally {
      setLoadingTallyPreview(false);
    }
  };

  const handleCopyTallyXml = () => {
    if (!tallyPreview?.fullXml) return;
    navigator.clipboard.writeText(tallyPreview.fullXml);
    setCopiedTallyXml(true);
    setTimeout(() => setCopiedTallyXml(false), 2500);
  };

  const handleDownloadTallyXml = async () => {
    setTallyExporting(true);
    try {
      const res = await fetch("/api/tally/export?download=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exportAllVerified: true }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Failed to export Tally batch.");
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      a.download = `tally-export-${today}.xml`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setTallySuccessBanner(`Successfully exported ${tallyPreview?.count || "batch"} orders to Tally XML!`);
      setShowTallyModal(false);
      fetchOrders();
    } catch {
      alert("Network error executing Tally export download.");
    } finally {
      setTallyExporting(false);
    }
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.warn("Logout request failed:", err);
    } finally {
      // Force full document reload to bust Next.js client-side router & RSC cache
      window.location.href = "/login";
    }
  };

  const filteredSkus = catalogueSkus.filter((sku) => {
    const q = catalogueSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      sku.name.toLowerCase().includes(q) ||
      sku.brand.toLowerCase().includes(q) ||
      sku.code.toLowerCase().includes(q);
    const matchesCat =
      catalogueCategory === "ALL" ||
      sku.category.toLowerCase().includes(catalogueCategory.toLowerCase());
    return matchesSearch && matchesCat;
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-16">
      {/* 1. TOP COMMAND BAR */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-black text-lg shadow-xs">
              CA
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-slate-900 leading-none">
                  Company A, Jabalpur
                </h1>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Order Desk
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Central Operations Terminal • ~600 Orders/Day
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowCleanSlateModal(true)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
              title="Reset Database to Clean Slate"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clean Slate</span>
            </button>

            <Link
              href="/setup"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Database className="w-3.5 h-3.5 text-emerald-700" />
              <span>{lang === "hi" ? "कैटलॉग व एक्सेल" : "Catalog & Excel Hub"}</span>
            </Link>

            {/* Global Language Switcher */}
            <button
              type="button"
              onClick={toggleLang}
              className="h-8 px-2.5 text-xs font-bold rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
              title={lang === "hi" ? "Switch to English" : "हिन्दी में बदलें"}
            >
              <span className={lang === "hi" ? "text-emerald-700" : "text-slate-400"}>अ/A</span>
              <span>{lang === "en" ? "हिंदी" : "English"}</span>
            </button>



            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

            <div className="flex items-center gap-2">
              <div className="text-right hidden sm:block">
                <span className="text-xs font-bold text-slate-900 block leading-tight">
                  Sunil Clerk
                </span>
                <span className="text-[10px] text-slate-500">Jabalpur Office</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                title={lang === "hi" ? "लॉग आउट करें" : "Log out"}
                aria-label="Log out"
              >
                {loggingOut ? (
                  <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                ) : (
                  <LogOut className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 2. OPERATIONAL SUMMARY METRICS STRIP */}
      <StatsHeader stats={stats} statusFilter={statusFilter} onSelectStatus={setStatusFilter} />

      {/* 3. WORKSPACE TABS */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("QUEUE")}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "QUEUE"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-200"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Orders Queue ({stats?.totalOrders ?? 0})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("CREDIT_HOLDS");
              setStatusFilter("CREDIT_HOLD");
            }}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === "CREDIT_HOLDS"
                ? "bg-red-700 text-white shadow-xs"
                : "text-red-700 hover:bg-red-100/60"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Credit Holds ({stats?.creditHoldCount ?? 0})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("CATALOGUE");
              fetchCatalogue();
            }}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === "CATALOGUE"
                ? "bg-emerald-800 text-white shadow-xs"
                : "text-emerald-800 hover:bg-emerald-100/60"
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Catalogue & Stock ({catalogueSkus.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("VAN_MANIFEST");
              fetchManifest();
            }}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === "VAN_MANIFEST"
                ? "bg-blue-700 text-white shadow-xs"
                : "text-blue-700 hover:bg-blue-100/60"
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Van Route Manifests</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("DORMANT");
              fetchDormant(dormantDays);
            }}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === "DORMANT"
                ? "bg-amber-700 text-white shadow-xs"
                : "text-amber-800 hover:bg-amber-100/60"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Dormant Kiranas (14+ Days)</span>
          </button>
        </div>

        {/* TAB 1 & 2: ORDERS QUEUE & CREDIT HOLDS */}
        {(activeTab === "QUEUE" || activeTab === "CREDIT_HOLDS") && (
          <>
            {/* 4. ORDERS FILTER & SEARCH TOOLBAR */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Status Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {[
                  { id: "ALL", label: "All Orders" },
                  { id: "PLACED", label: "Needs Review" },
                  { id: "CREDIT_HOLD", label: "Credit Holds" },
                  { id: "VERIFIED", label: "Confirmed" },
                  { id: "EXPORTED_TALLY", label: "Exported" },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setStatusFilter(chip.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0 ${
                      statusFilter === chip.id
                        ? "bg-emerald-700 text-white shadow-xs"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Search Form */}
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Order #, Kirana, Beat..."
                    className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-3 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={fetchOrders}
                  className="h-9 w-9 flex items-center justify-center border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </form>
            </div>

            {/* 5. ORDERS QUEUE DATA TABLE */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              {loading ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto text-emerald-700 mb-2" />
                  Loading distributor orders...
                </div>
              ) : orders.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-900">All Clear! No orders in this queue.</h3>
                  <p className="text-xs text-slate-500">
                    No pending orders for this filter. Switch tabs to view other queues.
                  </p>
                </div>
              ) : (
                <OrdersTable
                  orders={orders}
                  lang={lang}
                  retailerNameFallbackMap={RETAILER_NAME_FALLBACK_MAP}
                  routeHindiMap={ROUTE_HINDI_MAP}
                  onReleaseHold={setSelectedHoldOrder}
                />
              )}
            </div>

            {/* 6. BATCH ACTIONS BAR (Module 7 Tally Export Integration) */}
            <TallyBatchBar
              verifiedCount={stats?.verifiedCount ?? 0}
              onOpenModal={handleOpenTallyModal}
            />
          </>
        )}

        {/* TAB 3: WHOLESALE CATALOGUE & INVENTORY MANAGEMENT */}
        {activeTab === "CATALOGUE" && (
          <CatalogueTab
            catalogueSkus={catalogueSkus}
            filteredSkus={filteredSkus}
            loadingCatalogue={loadingCatalogue}
            catalogueSearch={catalogueSearch}
            catalogueCategory={catalogueCategory}
            stockUpdatingSkuId={stockUpdatingSkuId}
            onSearchChange={setCatalogueSearch}
            onCategoryChange={setCatalogueCategory}
            onOpenAddModal={() => setShowAddProductModal(true)}
            onStockDelta={handleStockDelta}
          />
        )}

        {/* TAB 4: VAN LOADING ROUTE MANIFEST */}
        {activeTab === "VAN_MANIFEST" && (
          <VanManifestTab
            manifestData={manifestData}
            selectedRoute={selectedRoute}
            loadingManifest={loadingManifest}
            lang={lang}
            retailerNameFallbackMap={RETAILER_NAME_FALLBACK_MAP}
            onSelectRoute={(r) => { setSelectedRoute(r); fetchManifest(r); }}
            onRefresh={fetchManifest}
          />
        )}

        {/* TAB 5: 14-DAY DORMANT RETAILERS RETENTION DASHBOARD */}
        {activeTab === "DORMANT" && (
          <div className="space-y-4">
            <DormantTab
              dormantData={dormantData}
              dormantDays={dormantDays}
              onSelectThreshold={(days) => { setDormantDays(days); fetchDormant(days); }}
              onOpenNudge={setActiveNudgeRetailer}
            />

            {/* WHATSAPP NUDGE MODAL */}
            <WhatsappNudgeModal retailer={activeNudgeRetailer} onClose={() => setActiveNudgeRetailer(null)} />
          </div>
        )}
      </main>

      {/* SUCCESS NOTIFICATION TOAST */}
      {tallySuccessBanner && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-900 text-emerald-100 border border-emerald-700 rounded-xl px-4 py-3 shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-xs">
            <p className="font-bold text-white">{tallySuccessBanner}</p>
            <p className="text-[11px] text-emerald-300">
              Import file into Tally via: Alt+O → Import → Transactions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTallySuccessBanner(null)}
            className="text-emerald-400 hover:text-white font-bold ml-2 text-sm leading-none"
          >
            &times;
          </button>
        </div>
      )}

      {/* TALLY EXPORT MODAL (MODULE 7) */}
      {showTallyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full p-5 space-y-4 text-slate-900 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <FileCode className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Tally ERP 9 / TallyPrime Batch Export
                    </h3>
                    <span className="text-[10px] uppercase font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded">
                      Sales Vouchers
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Generates balanced XML with Actual vs Billed Qty schemes & 50/50 MP GST ledgers.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTallyModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {loadingTallyPreview ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-emerald-700 mb-2" />
                Constructing Tally XML envelope and ledger allocations...
              </div>
            ) : !tallyPreview || tallyPreview.orders.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-xs space-y-2">
                <AlertTriangle className="w-6 h-6 text-amber-500 mx-auto" />
                <p className="font-bold text-slate-700">No Confirmed Orders to Export</p>
                <p className="text-[11px]">
                  Orders must be reviewed and marked Confirmed (VERIFIED) before generating Tally vouchers.
                </p>
              </div>
            ) : (
              <div className="space-y-3 overflow-y-auto pr-1 flex-1">
                {/* Orders to be exported summary */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1.5">
                    Orders Included in this Batch ({tallyPreview.orders.length})
                  </span>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {tallyPreview.orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between text-xs bg-white border border-slate-200 px-2.5 py-1.5 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">{ord.id}</span>
                          <span className="text-slate-600 truncate max-w-[200px]">
                            {lang === "hi"
                              ? RETAILER_NAME_FALLBACK_MAP[ord.retailerName] || ord.retailerName
                              : ord.retailerName}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            ({lang === "hi" ? ROUTE_HINDI_MAP[ord.route || ""] || ord.route || "सामान्य बीट" : ord.route || "General Beat"})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] text-slate-500">{ord.itemsCount} items</span>
                          <span className="font-mono font-bold text-slate-900">
                            ₹{Math.round(ord.grandTotal).toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Accounting Specs Badge Strip */}
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="bg-emerald-50 border border-emerald-200 rounded p-2">
                    <span className="font-bold text-emerald-900 block">Double-Entry Rules</span>
                    <span className="text-emerald-700 text-[10px]">Debit Party (+) / Credit Sales & GST (-)</span>
                  </div>
                  <div className="bg-purple-50 border border-purple-200 rounded p-2">
                    <span className="font-bold text-purple-900 block">Trade Schemes [A11]</span>
                    <span className="text-purple-700 text-[10px]">ActualQty vs BilledQty (Zero phantom sales)</span>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded p-2">
                    <span className="font-bold text-blue-900 block">MP Intra-State GST</span>
                    <span className="text-blue-700 text-[10px]">50/50 Output CGST + Output SGST</span>
                  </div>
                </div>

                {/* XML Preview Window */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      XML Payload Preview ({tallyPreview.isValidXml ? "Valid XML ✓" : "Invalid XML ⚠️"})
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyTallyXml}
                      className="text-xs text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedTallyXml ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Raw XML</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="bg-slate-950 text-emerald-400 p-3 rounded-lg text-[10px] font-mono leading-tight max-h-40 overflow-y-auto whitespace-pre selection:bg-emerald-800 selection:text-white">
                    {tallyPreview.xmlPreview}
                  </pre>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-[11px] text-slate-500">
                Exports will update orders to <strong>Exported (Tally)</strong>.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTallyModal(false)}
                  className="px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTallyXml}
                  disabled={tallyExporting || !tallyPreview || tallyPreview.orders.length === 0}
                  className="px-4 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {tallyExporting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Exporting Batch...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Tally XML Batch</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. CREDIT HOLD RELEASE MODAL */}
      <CreditHoldModal
        order={selectedHoldOrder}
        lang={lang}
        fallbackNameMap={RETAILER_NAME_FALLBACK_MAP}
        releaseNote={releaseNote}
        releasing={releasing}
        onChangeNote={setReleaseNote}
        onClose={() => setSelectedHoldOrder(null)}
        onConfirm={handleQuickReleaseHold}
      />

      {/* MASTER CLEAN SLATE RESET MODAL */}
      <CleanSlateModal
        isOpen={showCleanSlateModal}
        resetting={resettingDb}
        onClose={() => setShowCleanSlateModal(false)}
        onConfirm={() => handleCleanSlateReset("clean_slate")}
      />



      {/* Desk Add Product Modal */}
      <AddProductModal
        isOpen={showAddProductModal}
        onClose={() => setShowAddProductModal(false)}
        onProductAdded={async (newSku) => {
          setCatalogueSkus((prev) => [newSku, ...prev]);
          await fetchCatalogue();
        }}
      />
    </div>
  );
}
