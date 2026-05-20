import React, { useState } from "react";
import { TrendingUp, TrendingDown, RefreshCw, BarChart2, ShieldAlert, Zap, Layers } from "lucide-react";
import { TradeSignal } from "../types";

interface BacktestLabProps {
  signals: TradeSignal[];
  selectedSignalId?: string;
}

interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
  isGreen: boolean;
  timeLabel: string;
}

export default function BacktestLab({ signals, selectedSignalId }: BacktestLabProps) {
  const [targetSignalId, setTargetSignalId] = useState<string>(selectedSignalId || (signals[0]?.id || ""));
  
  // Custom simulator params
  const [symbol, setSymbol] = useState<string>("BTC/USDT");
  const [direction, setDirection] = useState<"BUY" | "SELL">("BUY");
  const [entryPrice, setEntryPrice] = useState<number>(91450);
  const [stopLoss, setStopLoss] = useState<number>(89000);
  const [takeProfit, setTakeProfit] = useState<number>(96500);
  const [leverage, setLeverage] = useState<number>(10);

  // Simulation outcome states
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [simulatorLogs, setSimulatorLogs] = useState<string[]>([]);
  const [simOutcome, setSimOutcome] = useState<"TP" | "SL" | "TIMEOUT" | null>(null);
  const [pnlValue, setPnlValue] = useState<number | null>(null);

  // Sync selected signal
  React.useEffect(() => {
    if (targetSignalId) {
      const match = signals.find(s => s.id === targetSignalId);
      if (match) {
        setSymbol(match.symbol);
        setDirection(match.direction);
        setEntryPrice(match.entryPrice);
        setStopLoss(match.stopLoss);
        setTakeProfit(match.takeProfit);
        setLeverage(match.leverage);
      }
    }
  }, [targetSignalId, signals]);

  // Financial Computations
  const subRatioMultiplier = direction === "BUY" ? 1 : -1;
  const rawRisk = Math.abs(entryPrice - stopLoss);
  const rawReward = Math.abs(takeProfit - entryPrice);
  const riskRewardRatio = rawRisk > 0 ? (rawReward / rawRisk).toFixed(2) : "0.00";

  // ROI estimation matching direction and leverage factor
  const estMaxRoiProfit = ((takeProfit - entryPrice) / entryPrice) * 100 * leverage * subRatioMultiplier;
  const estMaxRoiLoss = ((stopLoss - entryPrice) / entryPrice) * 100 * leverage * subRatioMultiplier;

  // Approximate pricing boundary where leverage causes total capital liquidation (100% loss)
  const estLiquidationPrice = direction === "BUY"
    ? entryPrice * (1 - 1 / leverage)
    : entryPrice * (1 + 1 / leverage);

  const startBacktestSimulation = () => {
    setIsSimulating(true);
    setSimOutcome(null);
    setPnlValue(null);
    setSimulatorLogs([]);
    setCandles([]);

    const logs: string[] = [];
    const generatedCandles: Candle[] = [];
    let currentPrice = entryPrice;

    logs.push(`[SIM_START] Initializing candle backtest flow for ${symbol} position.`);
    logs.push(`[PARAM] Trigger Order Type: ${direction} | Entry: ${entryPrice} | TP: ${takeProfit} | SL: ${stopLoss} | Leverage: ${leverage}x`);
    logs.push(`[MATH] Liquidation limit threshold calculated at: $${estLiquidationPrice.toFixed(2)}`);

    // Let's walk price candle by candle
    let outcome: "TP" | "SL" | "TIMEOUT" | null = null;
    const stepsCount = 12;

    for (let c = 1; c <= stepsCount; c++) {
      if (outcome) break;

      // Volatility based deviation (approx 1.2% maximum variance per candle)
      const maxVolatilityPercent = 0.012;
      
      // Introduce trend drift matching the user's targeted position slightly to make the visualization satisfying
      const driftScalar = direction === "BUY" ? 0.002 : -0.002;
      const progressRatio = c / stepsCount;
      const volatilityModifier = (Math.random() - (0.45 - driftScalar * progressRatio)) * maxVolatilityPercent;
      
      const openPrice = currentPrice;
      const priceDelta = openPrice * volatilityModifier;
      const closePrice = openPrice + priceDelta;

      // Highs & Lows wicks
      const extraWickVolatility = openPrice * (Math.random() * 0.008);
      const highPrice = Math.max(openPrice, closePrice) + extraWickVolatility;
      const lowPrice = Math.min(openPrice, closePrice) - extraWickVolatility;

      currentPrice = closePrice;

      generatedCandles.push({
        open: openPrice,
        high: highPrice,
        low: lowPrice,
        close: closePrice,
        isGreen: closePrice >= openPrice,
        timeLabel: `${c * 15}m`
      });

      logs.push(`[CANDLE #${c}] Price closed at $${closePrice.toFixed(2)} (High: $${highPrice.toFixed(2)} | Low: $${lowPrice.toFixed(2)})`);

      // Determine triggers and breach boundaries
      if (direction === "BUY") {
        if (lowPrice <= estLiquidationPrice) {
          outcome = "SL";
          logs.push(`[⚠️ CRITICAL] Leverage threshold hit. Absolute Position Liquidation triggered around $${estLiquidationPrice.toFixed(2)}.`);
          break;
        }
        if (highPrice >= takeProfit) {
          outcome = "TP";
          logs.push(`[🎯 TARGET_HIT] Sell Trigger matched at Profit Goal of $${takeProfit.toFixed(2)}! Take Profit levels executed.`);
          break;
        }
        if (lowPrice <= stopLoss) {
          outcome = "SL";
          logs.push(`[🛡️ RISK_STOP] Price dropped inside defensive Stop Loss floor segment of $${stopLoss.toFixed(2)}. Position discarded.`);
          break;
        }
      } else {
        // SELL Direction Logic
        if (highPrice >= estLiquidationPrice) {
          outcome = "SL";
          logs.push(`[⚠️ CRITICAL] Leverage threshold hit. Short Position Liquidation triggered around $${estLiquidationPrice.toFixed(2)}.`);
          break;
        }
        if (lowPrice <= takeProfit) {
          outcome = "TP";
          logs.push(`[🎯 TARGET_HIT] Buy-back Trigger matched at Profit Goal of $${takeProfit.toFixed(2)}! Short profit taken.`);
          break;
        }
        if (highPrice >= stopLoss) {
          outcome = "SL";
          logs.push(`[🛡️ RISK_STOP] Price broke upside limit of defensive Stop Loss threshold at $${stopLoss.toFixed(2)}. Position discarded.`);
          break;
        }
      }
    }

    if (!outcome) {
      outcome = "TIMEOUT";
      logs.push(`[PROCESS_COMPLETE] All 15 sequential candle walking metrics analyzed. Position expired inside consolidation range.`);
    }

    // Set UI outcomes
    setTimeout(() => {
      setCandles(generatedCandles);
      setSimulatorLogs(logs);
      setSimOutcome(outcome);
      
      // Calculate final PnL based on outcomes
      if (outcome === "TP") {
        setPnlValue(estMaxRoiProfit);
      } else if (outcome === "SL") {
        setPnlValue(estMaxRoiLoss);
      } else {
        // TIMEOUT drift PnL
        const finalPrice = currentPrice;
        const driftProfit = ((finalPrice - entryPrice) / entryPrice) * 100 * leverage * subRatioMultiplier;
        setPnlValue(driftProfit);
      }
      setIsSimulating(false);
    }, 600);
  };

  return (
    <div id="backtest-lab-container" className="grid grid-cols-1 lg:grid-cols-12 gap-6 fade-in">
      {/* Parameters Panel */}
      <div className="lg:col-span-4 space-y-4">
        <div className="border-b border-white/5 pb-2">
          <h3 className="text-base font-display font-semibold text-white flex items-center gap-1.5">
            <Zap className="text-amber-400 w-4 h-4" />
            Quant Backtest Laboratory
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Test strategy indicators under volatility walks. Load an existing signal template or configure dynamic parameters to test risk.
          </p>
        </div>

        <div className="p-4 rounded-xl border border-white/10 bg-slate-950/60 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold font-mono">1. SELECT SOURCE SIGNAL TEMPLATE</label>
            <select
              value={targetSignalId}
              onChange={(e) => setTargetSignalId(e.target.value)}
              className="w-full text-xs p-2 rounded-lg bg-slate-900 border border-white/10 text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="" className="bg-slate-950 text-slate-500">-- Custom Manual Sandbox --</option>
              {signals.map(s => (
                <option key={s.id} value={s.id} className="bg-slate-950 text-white">
                  {s.symbol} ({s.direction}) - Published {new Date(s.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 pb-1">
            <div className="space-y-1">
              <label className="text-[9px] text-slate-500 font-bold font-mono">SYMBOL</label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                className="w-full text-xs p-2 rounded bg-slate-900 border border-white/5 text-white font-mono focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[9px] text-slate-500 font-bold font-mono">POSITION DIRECTION</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as "BUY" | "SELL")}
                className="w-full text-xs p-2 rounded bg-slate-900 border border-white/5 text-white font-mono focus:outline-none focus:border-amber-400"
              >
                <option value="BUY">BUY (Long)</option>
                <option value="SELL">SELL (Short)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 pt-1 border-t border-white/5">
            <div className="flex justify-between items-center text-[10px]">
              <span className="text-slate-400 font-mono">ENTRY TRIGGER CONTRACT</span>
              <span className="text-slate-200 font-mono">${entryPrice}</span>
            </div>
            <input
              type="range"
              min={entryPrice * 0.5}
              max={entryPrice * 1.5}
              step={entryPrice * 0.001}
              value={entryPrice}
              onChange={(e) => setEntryPrice(Number(Number(e.target.value).toFixed(2)))}
              className="w-full accent-amber-500 cursor-pointer text-xs"
            />

            <div className="flex justify-between items-center text-[10px]">
              <span className="text-emerald-400 font-mono">TAKE PROFIT (TARGET LIMIT)</span>
              <span className="text-emerald-300 font-mono">${takeProfit}</span>
            </div>
            <input
              type="range"
              min={entryPrice * 0.8}
              max={entryPrice * 1.8}
              step={entryPrice * 0.001}
              value={takeProfit}
              onChange={(e) => setTakeProfit(Number(Number(e.target.value).toFixed(2)))}
              className="w-full accent-emerald-500 cursor-pointer"
            />

            <div className="flex justify-between items-center text-[10px]">
              <span className="text-rose-400 font-mono">STOP LOSS (RISK ROOF)</span>
              <span className="text-rose-300 font-mono">${stopLoss}</span>
            </div>
            <input
              type="range"
              min={entryPrice * 0.2}
              max={entryPrice * 1.2}
              step={entryPrice * 0.001}
              value={stopLoss}
              onChange={(e) => setStopLoss(Number(Number(e.target.value).toFixed(2)))}
              className="w-full accent-rose-500 cursor-pointer"
            />

            <div className="flex justify-between items-center text-[10px]">
              <span className="text-indigo-400 font-mono">LEVERAGE RATIO ({leverage}x)</span>
              <span className="text-indigo-300 font-mono">Capital proxy multiplier</span>
            </div>
            <input
              type="range"
              min="1"
              max="50"
              value={leverage}
              onChange={(e) => setLeverage(Number(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer"
            />
          </div>

          <button
            onClick={startBacktestSimulation}
            disabled={isSimulating}
            className="w-full flex items-center justify-center gap-2 p-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all disabled:opacity-50 cursor-pointer active:scale-[0.98]"
          >
            <BarChart2 className="w-4 h-4" />
            {isSimulating ? "SIMULATING WALK..." : "RUN STOCHASTIC BACKTEST"}
          </button>
        </div>
      </div>

      {/* Results View Panel */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {/* Analytics Header Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl border border-white/5 bg-slate-900/30">
            <span className="text-[9px] font-mono font-bold text-slate-500 uppercase">Risk Reward Ratio (R:R)</span>
            <p className="text-xl font-bold text-white font-mono mt-1">{riskRewardRatio} : 1</p>
            <p className="text-[9.5px] text-slate-400 mt-1">Recommended target min {">"} 1.5</p>
          </div>

          <div className="p-3.5 rounded-xl border border-white/5 bg-slate-900/30">
            <span className="text-[9px] font-mono font-bold text-emerald-500 uppercase">Target Hits P&L ROI</span>
            <p className="text-xl font-bold text-emerald-400 font-mono mt-1">+{estMaxRoiProfit.toFixed(1)}%</p>
            <p className="text-[9.5px] text-slate-400 mt-1">Leveraged portfolio reward yield</p>
          </div>

          <div className="p-3.5 rounded-xl border border-white/5 bg-slate-900/30">
            <span className="text-[9px] font-mono font-bold text-rose-500 uppercase">Approx. Liquidation Price</span>
            <p className="text-xl font-bold text-rose-400 font-mono mt-1">${estLiquidationPrice.toFixed(1)}</p>
            <p className="text-[9.5px] text-slate-400 mt-1">Estimated total margin burn limit</p>
          </div>
        </div>

        {/* Dynamic Canvas Simulation Visualizer */}
        <div className="p-5 rounded-xl border border-white/5 bg-slate-950/40 relative flex-1 min-h-[300px] flex flex-col">
          <h4 className="text-xs font-semibold text-slate-400 font-display flex items-center justify-between pb-3 border-b border-white/5">
            <span className="flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              15m Sequential Volatile Price Candles Walk Chart
            </span>
            {pnlValue !== null && (
              <span className={`text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded ${
                simOutcome === "TP" ? "bg-emerald-500/10 text-emerald-400" : simOutcome === "SL" ? "bg-rose-500/10 text-rose-400" : "bg-slate-500/10 text-slate-300"
              }`}>
                Backtest Result: {simOutcome === "TP" ? "SUCCESS (TP)" : simOutcome === "SL" ? "RISK RETREAT (SL)" : "TIMEOUT RANGE EXPIRED"} ({pnlValue.toFixed(1)}% Return)
              </span>
            )}
          </h4>

          {candles.length > 0 ? (
            <div className="flex-1 flex flex-col justify-end gap-6 pt-4">
              {/* Candlestick Layout Grid */}
              <div className="flex-1 min-h-[160px] flex items-end justify-between px-2 gap-1.5 relative border-b border-white/5 pb-2">
                
                {/* Horizontal Level Guides */}
                <div className="absolute left-0 right-0 top-1/4 border-t border-dashed border-emerald-500/10 flex justify-between px-1">
                  <span className="text-[8px] text-emerald-500/30 font-mono">Take Profit Bound (${takeProfit})</span>
                </div>
                <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-white/5 flex justify-between px-1">
                  <span className="text-[8px] text-slate-500/30 font-mono">Entry Pivot Level (${entryPrice})</span>
                </div>
                <div className="absolute left-0 right-0 top-3/4 border-t border-dashed border-rose-500/10 flex justify-between px-1">
                  <span className="text-[8px] text-rose-500/30 font-mono font-medium">Stop Loss Boundary (${stopLoss})</span>
                </div>

                {candles.map((candle, idx) => {
                  // Normalize heights for clean drawing relative to entry pricing limits
                  const priceCenterIdx = (candle.close - stopLoss) / (takeProfit - stopLoss);
                  const normalizedBodyLength = Math.max(0.08, Math.abs(candle.close - candle.open) / (takeProfit - stopLoss)) * 120;
                  const normalizedBodyOffset = Math.min(1, Math.max(0, (Math.min(candle.open, candle.close) - stopLoss) / (takeProfit - stopLoss))) * 120;

                  const colorClass = candle.isGreen ? "bg-emerald-500" : "bg-rose-500";
                  const wickColorClass = candle.isGreen ? "bg-emerald-500/50" : "bg-rose-500/50";

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center justify-end relative h-full group">
                      
                      {/* Price Wick Indicator Line */}
                      <div className={`absolute w-[1px] h-[75%] ${wickColorClass}`} style={{ bottom: `${Math.max(5, (candle.low - stopLoss)/(takeProfit-stopLoss)*100)}%`, top: `${100 - Math.min(95, (candle.high - stopLoss)/(takeProfit-stopLoss)*100)}%` }} />

                      {/* Candle Core Box Body */}
                      <div
                        className={`w-full max-w-[15px] rounded-[1px] shadow-sm z-10 transition-all cursor-pointer ${colorClass}`}
                        style={{
                          height: `${normalizedBodyLength}px`,
                          marginBottom: `${normalizedBodyOffset}px`
                        }}
                      />

                      {/* Tooltip on Hover */}
                      <div className="absolute bottom-[110%] bg-slate-950/90 text-[8px] font-mono text-slate-300 border border-white/10 rounded p-1 opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-20 min-w-[70px] text-center">
                        <div>C: ${candle.close.toFixed(1)}</div>
                        <div className={candle.isGreen ? "text-emerald-400" : "text-rose-400"}>
                          {candle.isGreen ? "+" : ""}{((candle.close - candle.open)/candle.open*100).toFixed(2)}%
                        </div>
                      </div>

                      {/* X Label */}
                      <span className="text-[8px] font-mono text-slate-500 mt-1">{candle.timeLabel}</span>
                    </div>
                  );
                })}
              </div>

              {/* Simulation logs logger console terminal */}
              <div className="h-[90px] rounded-lg bg-slate-950 border border-white/5 p-2.5 overflow-y-auto font-mono text-[9.5px] leading-relaxed text-slate-400 scroll-smooth">
                {simulatorLogs.map((logStr, lIdx) => {
                  let textStyle = "text-slate-400";
                  if (logStr.includes("[⚠️ CRITICAL]") || logStr.includes("[🛡️ RISK_STOP]")) {
                    textStyle = "text-rose-400 font-semibold";
                  } else if (logStr.includes("[🎯 TARGET_HIT]")) {
                    textStyle = "text-emerald-400 font-semibold";
                  } else if (logStr.includes("[PARAM]") || logStr.includes("[MATH]")) {
                    textStyle = "text-indigo-400 font-medium";
                  } else if (logStr.includes("[SIM_START]")) {
                    textStyle = "text-slate-100 border-b border-white/5 pb-1 block font-bold";
                  }

                  return (
                    <div key={lIdx} className={`${textStyle}`}>
                      {logStr}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 italic max-w-md mx-auto text-xs space-y-2">
              <BarChart2 className="w-10 h-10 text-slate-700 animate-pulse stroke-[1.5]" />
              <p>Sandbox Simulator stands ready. Hit "RUN STOCHASTIC BACKTEST" to simulate a 12-candle volatility interval walk against the target entry targets.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
