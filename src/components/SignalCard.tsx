import React from "react";
import { TrendingUp, TrendingDown, Clock, ShieldCheck, AlertTriangle, Pin, Trash2, Edit } from "lucide-react";
import { TradeSignal, UserRole } from "../types";

interface SignalCardProps {
  key?: string;
  signal: TradeSignal;
  currentUserRole: UserRole | null;
  onTrackSignal: (signalId: string) => any;
  onDeleteSignal: (signalId: string) => any;
  onTriggerEditForm: (signal: TradeSignal) => any;
  isPinning?: string | null;
}

export default function SignalCard({
  signal,
  currentUserRole,
  onTrackSignal,
  onDeleteSignal,
  onTriggerEditForm,
  isPinning
}: SignalCardProps) {
  const isBuy = signal.direction === "BUY";
  
  // Calculate potential metrics
  const multiplier = isBuy ? 1 : -1;
  const targetProfitRoi = ((signal.takeProfit - signal.entryPrice) / signal.entryPrice) * 100 * signal.leverage * multiplier;
  const targetLossRoi = ((signal.stopLoss - signal.entryPrice) / signal.entryPrice) * 100 * signal.leverage * multiplier;

  const cardStyle = signal.status === "ACTIVE"
    ? isBuy ? "border-emerald-500/15 bg-emerald-950/5 hover:border-emerald-500/30" : "border-rose-500/15 bg-rose-950/5 hover:border-rose-500/30"
    : "border-white/5 bg-slate-950/15 hover:border-white/10 opacity-75";

  return (
    <div id={`signal-card-${signal.id}`} className={`p-4 rounded-xl border transition-all duration-300 flex flex-col gap-3 relative overflow-hidden group ${cardStyle}`}>
      
      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
          {isBuy ? (
            <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
              <TrendingUp className="w-3 h-3" />
              LONG / BUY
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 font-mono">
              <TrendingDown className="w-3 h-3" />
              SHORT / SELL
            </span>
          )}
          <span className="text-sm font-bold font-mono tracking-wider text-slate-100 uppercase">{signal.symbol}</span>
          <span className="text-[10px] font-mono text-slate-500 font-medium px-1.5 py-0.5 rounded bg-slate-900 border border-white/5">
            {signal.timeframe}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-mono">
          {signal.status === "ACTIVE" ? (
            <span className="flex items-center gap-1 text-emerald-400 font-medium font-sans">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Active Signal
            </span>
          ) : (
            <span className="flex items-center gap-1 text-slate-500 font-medium">
              <Clock className="w-3.5 h-3.5" />
              Expired Strategy
            </span>
          )}
        </div>
      </div>

      {/* Grid Indicators Panel */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pb-2 border-b border-white/5">
        <div className="space-y-0.5">
          <span className="text-[9px] text-slate-500 font-mono tracking-tight font-bold">1. ENTRY TRIGGER</span>
          <p className="text-xs font-semibold text-slate-100 font-mono">${signal.entryPrice.toLocaleString()}</p>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] text-emerald-500 font-mono tracking-tight font-bold">2. TAKE PROFIT</span>
          <p className="text-xs font-semibold text-emerald-400 font-mono">${signal.takeProfit.toLocaleString()}</p>
          <span className="text-[8.5px] text-emerald-500/80 font-mono font-medium block">
            +{targetProfitRoi.toFixed(1)}% ({signal.leverage}x ROI)
          </span>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] text-rose-500 font-mono tracking-tight font-bold">3. STOP LOSS</span>
          <p className="text-xs font-semibold text-rose-400 font-mono">${signal.stopLoss.toLocaleString()}</p>
          <span className="text-[8.5px] text-rose-500/80 font-mono font-medium block">
            {targetLossRoi.toFixed(1)}% ({signal.leverage}x Risk)
          </span>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] text-indigo-400 font-mono tracking-tight font-bold">4. METRICS / SYSTEM</span>
          <p className="text-xs font-semibold text-indigo-300 truncate font-sans">{signal.indicator}</p>
          <span className="text-[8.5px] text-slate-500 font-mono">Published {new Date(signal.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>

      {/* Analyst Description Section */}
      <div className="space-y-1">
        <span className="text-[9px] font-mono font-semibold text-slate-500">QUANT ANALYST NOTES</span>
        <p className="text-[11px] text-slate-400 leading-snug line-clamp-3 group-hover:line-clamp-none transition-all">
          {signal.notes || "No additional commentary was registered for this quantitative order position."}
        </p>
      </div>

      {/* Bottom Actions Frame */}
      {currentUserRole && (
        <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2 mt-1">
          <span className="text-[9px] font-mono text-slate-500 italic truncate max-w-[150px]">
            Publisher: {signal.author}
          </span>

          <div className="flex items-center gap-1.5 ml-auto">
            {/* Standard Member Alert Pin button */}
            {signal.status === "ACTIVE" && (
              <button
                onClick={() => onTrackSignal(signal.id)}
                disabled={isPinning === signal.id}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-semibold transition-all cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Pin className="w-3 h-3" />
                {isPinning === signal.id ? "Pinning..." : "Pin Alert Watchlist"}
              </button>
            )}

            {/* Admin Modification controls */}
            {currentUserRole === "admin" && (
              <>
                <button
                  onClick={() => onTriggerEditForm(signal)}
                  className="flex items-center justify-center p-1 rounded hover:bg-white/5 text-slate-400 hover:text-amber-400 transition-all border border-white/0 hover:border-white/5 cursor-pointer"
                  title="Modify Signal Data"
                >
                  <Edit className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDeleteSignal(signal.id)}
                  className="flex items-center justify-center p-1 rounded hover:bg-white/5 text-slate-400 hover:text-rose-400 transition-all border border-white/0 hover:border-white/5 cursor-pointer"
                  title="Permanently Expunge Record"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
