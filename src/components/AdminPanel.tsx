import React, { useState, useEffect } from "react";
import { PlusCircle, Save, X, Lightbulb, AlertTriangle } from "lucide-react";
import { TradeSignal } from "../types";

interface AdminPanelProps {
  editingSignal: TradeSignal | null;
  onSaveSignal: (signalData: any) => Promise<boolean>;
  onCancelEdit: () => void;
  isSubmitting: boolean;
}

export default function AdminPanel({
  editingSignal,
  onSaveSignal,
  onCancelEdit,
  isSubmitting
}: AdminPanelProps) {
  // Input fields state
  const [symbol, setSymbol] = useState<string>("SOL/USDT");
  const [direction, setDirection] = useState<"BUY" | "SELL">("BUY");
  const [entryPrice, setEntryPrice] = useState<string>("160.00");
  const [stopLoss, setStopLoss] = useState<string>("152.00");
  const [takeProfit, setTakeProfit] = useState<string>("178.00");
  const [timeframe, setTimeframe] = useState<string>("4H");
  const [leverage, setLeverage] = useState<string>("10");
  const [indicator, setIndicator] = useState<string>("RSI Bullish Divergence");
  const [status, setStatus] = useState<string>("ACTIVE");
  const [notes, setNotes] = useState<string>("Support holds at the lower channel bounds. Volatility release expected upward.");
  
  // Local validation error message
  const [validationError, setValidationError] = useState<string | null>(null);

  // Sync state if editing
  useEffect(() => {
    if (editingSignal) {
      setSymbol(editingSignal.symbol);
      setDirection(editingSignal.direction);
      setEntryPrice(editingSignal.entryPrice.toString());
      setStopLoss(editingSignal.stopLoss.toString());
      setTakeProfit(editingSignal.takeProfit.toString());
      setTimeframe(editingSignal.timeframe);
      setLeverage(editingSignal.leverage.toString());
      setIndicator(editingSignal.indicator);
      setStatus(editingSignal.status);
      setNotes(editingSignal.notes);
    } else {
      // Clear forms
      setSymbol("SOL/USDT");
      setDirection("BUY");
      setEntryPrice("160.00");
      setStopLoss("152.00");
      setTakeProfit("178.00");
      setTimeframe("4H");
      setLeverage("10");
      setIndicator("RSI Bullish Divergence");
      setStatus("ACTIVE");
      setNotes("Support holds at the lower channel bounds. Volatility release expected upward.");
    }
    setValidationError(null);
  }, [editingSignal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Dynamic core validations matching our REST endpoint boundaries
    const numEntry = Number(entryPrice);
    const numStop = Number(stopLoss);
    const numTake = Number(takeProfit);

    if (!symbol || !symbol.includes("/")) {
      setValidationError("Symbol must contain a valid asset slash pair (e.g., ETH/USDT).");
      return;
    }
    if (isNaN(numEntry) || numEntry <= 0) {
      setValidationError("Entry Price must contain a positive numeric target.");
      return;
    }
    if (isNaN(numStop) || numStop <= 0) {
      setValidationError("Stop Loss must contain a positive numeric target.");
      return;
    }
    if (isNaN(numTake) || numTake <= 0) {
      setValidationError("Take Profit must contain a positive numeric target.");
      return;
    }

    // Direction logical range verification
    if (direction === "BUY") {
      if (numStop >= numEntry) {
        setValidationError("LONG Position error: Stop Loss must reside BELOW Entry Price.");
        return;
      }
      if (numTake <= numEntry) {
        setValidationError("LONG Position error: Take Profit must reside ABOVE Entry Price.");
        return;
      }
    } else {
      if (numStop <= numEntry) {
        setValidationError("SHORT Position error: Stop Loss must reside ABOVE Entry Price.");
        return;
      }
      if (numTake >= numEntry) {
        setValidationError("SHORT Position error: Take Profit must reside BELOW Entry Price.");
        return;
      }
    }

    const payload: any = {
      symbol: symbol.toUpperCase().trim(),
      direction,
      entryPrice: numEntry,
      stopLoss: numStop,
      takeProfit: numTake,
      timeframe: timeframe.toUpperCase().trim(),
      leverage: Number(leverage),
      indicator,
      notes,
    };

    if (editingSignal) {
      payload.status = status;
    }

    const completed = await onSaveSignal(payload);
    if (completed && !editingSignal) {
      // Clear forms
      setSymbol("");
      setEntryPrice("");
      setStopLoss("");
      setTakeProfit("");
      setNotes("");
    }
  };

  return (
    <div id="admin-panel-container" className="p-5 rounded-xl border border-white/5 bg-slate-900/60 font-sans fade-in">
      <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4">
        <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
          {editingSignal ? (
            <>
              <Save className="w-5 h-5 text-amber-400" />
              Amend Published Quant Signal
            </>
          ) : (
            <>
              <PlusCircle className="w-5 h-5 text-emerald-400" />
              Publish New Backtest Signal
            </>
          )}
        </h3>
        
        {editingSignal && (
          <button
            onClick={onCancelEdit}
            className="p-1 rounded hover:bg-white/5 text-slate-400 hover:text-white transition-all cursor-pointer"
            title="Cancel Editing Session"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {validationError && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 flex gap-2 items-center text-xs text-rose-400">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <p>{validationError}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono">1. ASSET TARGET (PAIR)</label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="e.g. BTC/USDT"
              required
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none placeholder-slate-700 font-mono focus:ring-1 focus:ring-indigo-500/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono">2. ORDER DIRECTION</label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as "BUY" | "SELL")}
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="BUY">BUY / LONG POSITION</option>
              <option value="SELL">SELL / SHORT POSITION</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono">3. TIME HORIZON</label>
            <input
              type="text"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              placeholder="e.g., 1H, 4H, 1D"
              required
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono">4. ENTRY TRIGGER PRICE</label>
            <input
              type="text"
              value={entryPrice}
              onChange={(e) => setEntryPrice(e.target.value)}
              placeholder="e.g., 91450.00"
              required
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono text-emerald-400">5. TAKE PROFIT TARGET</label>
            <input
              type="text"
              value={takeProfit}
              onChange={(e) => setTakeProfit(e.target.value)}
              placeholder="e.g., 96500.00"
              required
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono text-rose-400">6. SAFETY STOP LOSS</label>
            <input
              type="text"
              value={stopLoss}
              onChange={(e) => setStopLoss(e.target.value)}
              placeholder="e.g., 89000.00"
              required
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono">7. ASSIGNED LEVERAGE</label>
            <input
              type="number"
              value={leverage}
              onChange={(e) => setLeverage(e.target.value)}
              placeholder="e.g. 5, 10, 20"
              required
              min="1"
              max="100"
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] text-slate-400 font-bold font-mono">8. STRATEGIC METRICS/INDICATORS USED</label>
            <input
              type="text"
              value={indicator}
              onChange={(e) => setIndicator(e.target.value)}
              placeholder="e.g., Bollinger Squeeze Recovery"
              required
              className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {editingSignal && (
            <div className="space-y-1">
              <label className="text-[10px] text-slate-400 font-bold font-mono">9. SIGNAL LIFE CYCLE STATUS</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none text-emerald-400 font-semibold"
              >
                <option value="ACTIVE" className="text-emerald-400">ACTIVE SIGNAL ROUTING</option>
                <option value="EXPIRED" className="text-slate-400">EXPIRED / EXECUTED TARGETS</option>
              </select>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-400 font-bold font-mono">10. METHODOLOGY DESCRIPTION / COMMENTARY</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Introduce backing quantitative details..."
            required
            className="w-full text-xs p-2.5 rounded-lg bg-slate-950 border border-white/10 text-white focus:border-indigo-500 focus:outline-none leading-relaxed focus:ring-1 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/5">
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
            <p>Publishing synchronizes database matrices. Authorized active watchers receive instant price notifications.</p>
          </div>

          <div className="flex items-center gap-2">
            {editingSignal && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="px-4 py-2 border border-white/10 hover:bg-white/5 text-xs text-slate-300 hover:text-white rounded-lg transition-all cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className={`px-5 py-2 rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer ${
                editingSignal
                  ? "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/10"
                  : "bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/10"
              }`}
            >
              {isSubmitting
                ? "SYNCHRONIZING..."
                : editingSignal
                  ? "SAVE SIGNAL LOB AMENDMENTS"
                  : "PUBLISH SIGNAL TO THE CORE DECK"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
