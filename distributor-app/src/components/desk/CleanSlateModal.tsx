"use client";

import React from "react";
import { RefreshCw, RotateCcw } from "lucide-react";

interface CleanSlateModalProps {
  isOpen: boolean;
  resetting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function CleanSlateModal({
  isOpen,
  resetting,
  onClose,
  onConfirm,
}: CleanSlateModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-red-100 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
            <RotateCcw className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Wipe Database to Clean Slate
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Reset the order queue and warehouse inventory to start clean demonstrations.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs text-slate-600">
          <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl">
            <strong className="block text-red-950 font-bold mb-1">
              Clean Slate (Zero Orders)
            </strong>
            <p className="text-[11px] text-red-800 leading-relaxed">
              Clears all incoming orders, cancels holds, resets credit exposures to baseline, and restores physical inventory (340 biscuit, 85 detergent, 0 tea).
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={resetting}
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-bold rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors flex items-center gap-1.5"
          >
            {resetting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Resetting...</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Yes, Wipe to Clean Slate</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
