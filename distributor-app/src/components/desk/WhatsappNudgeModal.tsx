"use client";

import React from "react";
import { ExternalLink, MessageSquare } from "lucide-react";

interface NudgeRetailer {
  name: string;
  phone: string;
  daysInactive: number;
  route: string;
  activePromoTextHindi: string;
  whatsappDeepLink: string;
}

interface WhatsappNudgeModalProps {
  retailer: NudgeRetailer | null;
  onClose: () => void;
}

export default function WhatsappNudgeModal({ retailer, onClose }: WhatsappNudgeModalProps) {
  if (!retailer) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-lg w-full p-5 space-y-4 text-slate-900 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              WA
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                1-Tap WhatsApp Re-Order Nudge
              </h3>
              <p className="text-[11px] text-slate-500">
                Personalized Hindi promo message with live trade schemes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-lg leading-none cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-950">{retailer.name}</span>
            <span className="font-mono text-emerald-800 font-bold">+91 {retailer.phone}</span>
          </div>
          <p className="text-emerald-800 text-[11px]">
            Inactive: <strong>{retailer.daysInactive} days</strong> • Route: {retailer.route}
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 block">
            Message Content (Devanagari Hindi):
          </label>
          <textarea
            readOnly
            rows={4}
            value={retailer.activePromoTextHindi}
            className="w-full p-2.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-normal leading-relaxed focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <a
            href={retailer.whatsappDeepLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors shadow-xs flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Launch WhatsApp Chat</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
