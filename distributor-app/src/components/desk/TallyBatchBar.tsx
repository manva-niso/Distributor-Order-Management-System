"use client";

import React from "react";
import { ArrowRight, FileCode } from "lucide-react";

interface TallyBatchBarProps {
  verifiedCount: number;
  onOpenModal: () => void;
}

export default function TallyBatchBar({ verifiedCount, onOpenModal }: TallyBatchBarProps) {
  return (
    <div className="bg-slate-900 text-white rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
          <FileCode className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold leading-tight">
              Tally ERP 9 / Prime Batch Export Ready
            </h4>
            <span className="text-[10px] font-mono uppercase bg-emerald-900/80 text-emerald-300 border border-emerald-700 px-1.5 py-0.2 rounded">
              Rule [A21]
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {verifiedCount} confirmed orders ready for double-entry XML voucher generation.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenModal}
          disabled={verifiedCount === 0}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg transition-colors shadow-xs cursor-pointer flex items-center gap-2"
        >
          <FileCode className="w-3.5 h-3.5" />
          <span>Preview & Export Tally XML ({verifiedCount})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
