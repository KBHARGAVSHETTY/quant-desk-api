/**
 * Type declarations for the Quant Signal Lab application
 */

export type UserRole = "admin" | "member";

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  passwordHash?: string; // Kept hidden on public user structures
  createdAt: string;
}

export type SignalDirection = "BUY" | "SELL";
export type SignalStatus = "ACTIVE" | "EXPIRED" | "TAKEDOWN";

export interface TradeSignal {
  id: string;
  symbol: string;         // e.g., "BTC/USDT", "ETH/USDT"
  direction: SignalDirection;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  timeframe: string;      // e.g., "1H", "4H", "1D"
  leverage: number;       // e.g., 5, 10, 20
  indicator: string;      // e.g., "RSI Divergence", "MACD Crossover", "Order Block"
  status: SignalStatus;
  notes: string;
  author: string;         // e.g. "Lead Quantitative Analyst" or User identifier
  createdAt: string;
  updatedAt: string;
}

export interface WatchlistItem {
  id: string;
  userId: string;
  signalId: string;
  symbol: string;
  direction: SignalDirection;
  triggerPrice: number;
  notes: string;
  createdAt: string;
}

export interface SystemMetrics {
  totalUsers: number;
  totalSignals: number;
  activeSignalsCount: number;
  apiRequestsCount: number;
  cachedKeysCount: number;
  activeSessions: number;
}
