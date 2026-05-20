import bcrypt from "bcryptjs";
import mongoose, { Schema } from "mongoose";
import { User, TradeSignal, WatchlistItem, SystemMetrics } from "../types";
import { Logger } from "./logger";

// --- MONGOOSE MONGO SCHEMAS & CONFIGURATIONS ---
export let isMongoConnected = false;

const MongoUserSchema = new Schema({
  email: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true },
  role: { type: String, required: true, enum: ["admin", "member"] },
  passwordHash: { type: String, required: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
});

const MongoSignalSchema = new Schema({
  symbol: { type: String, required: true },
  direction: { type: String, required: true, enum: ["BUY", "SELL"] },
  entryPrice: { type: Number, required: true },
  stopLoss: { type: Number, required: true },
  takeProfit: { type: Number, required: true },
  timeframe: { type: String, required: true },
  leverage: { type: Number, required: true },
  indicator: { type: String, required: true },
  status: { type: String, required: true, enum: ["ACTIVE", "EXPIRED", "TAKEDOWN"] },
  notes: { type: String, required: true },
  author: { type: String, required: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() },
});

const MongoWatchlistSchema = new Schema({
  userId: { type: String, required: true, index: true },
  signalId: { type: String, required: true },
  symbol: { type: String, required: true },
  direction: { type: String, required: true },
  triggerPrice: { type: Number, required: true },
  notes: { type: String, required: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
});

const MongoUser = (mongoose.models.User || mongoose.model("User", MongoUserSchema)) as mongoose.Model<any>;
const MongoSignal = (mongoose.models.Signal || mongoose.model("Signal", MongoSignalSchema)) as mongoose.Model<any>;
const MongoWatchlist = (mongoose.models.Watchlist || mongoose.model("Watchlist", MongoWatchlistSchema)) as mongoose.Model<any>;

// Mappers to ensure Mongoose objects strictly match application typings
function mapMongoUser(doc: any): (User & { passwordHash: string }) | null {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    email: doc.email,
    fullName: doc.fullName,
    role: doc.role as "admin" | "member",
    passwordHash: doc.passwordHash,
    createdAt: doc.createdAt,
  };
}

function mapMongoSignal(doc: any): TradeSignal | null {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    symbol: doc.symbol,
    direction: doc.direction as any,
    entryPrice: doc.entryPrice,
    stopLoss: doc.stopLoss,
    takeProfit: doc.takeProfit,
    timeframe: doc.timeframe,
    leverage: doc.leverage,
    indicator: doc.indicator,
    status: doc.status as any,
    notes: doc.notes,
    author: doc.author,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoWatchlist(doc: any): WatchlistItem | null {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    signalId: doc.signalId,
    symbol: doc.symbol,
    direction: doc.direction as any,
    triggerPrice: doc.triggerPrice,
    notes: doc.notes,
    createdAt: doc.createdAt,
  };
}

// Seeder for live cluster setup
async function seedMongoIfEmpty() {
  try {
    const userCount = await MongoUser.countDocuments();
    if (userCount === 0) {
      Logger.info("Live MongoDB User collection is blank. Injecting quantitative developer credentials...", "DB_MONGO_SEED");
      
      const adminSalt = bcrypt.genSaltSync(10);
      const adminHash = bcrypt.hashSync("adminpassword", adminSalt);
      const memberSalt = bcrypt.genSaltSync(10);
      const memberHash = bcrypt.hashSync("memberpassword", memberSalt);

      await MongoUser.create([
        {
          email: "admin@primetrade.ai",
          fullName: "Alex Rivera (Lead Quant Dev)",
          role: "admin",
          passwordHash: adminHash,
          createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          email: "member@primetrade.ai",
          fullName: "Sarah Connor (Crypto Analyst)",
          role: "member",
          passwordHash: memberHash,
          createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        }
      ]);
    }

    const signalCount = await MongoSignal.countDocuments();
    if (signalCount === 0) {
      Logger.info("Live MongoDB Signals collection is blank. Injecting premium seeded structures...", "DB_MONGO_SEED");
      
      const seedSignals = [
        {
          symbol: "BTC/USDT",
          direction: "BUY",
          entryPrice: 91450.00,
          stopLoss: 89000.00,
          takeProfit: 96500.00,
          timeframe: "4H",
          leverage: 10,
          indicator: "RSI Oversold + Bullish Divergence",
          status: "ACTIVE",
          notes: "Major support cluster holding tightly around the $91k zone. Order flow indicates massive limit-buys defense. RSI bullish divergence validated on the 4H candlestick close.",
          author: "Alex Rivera (Lead Quant Dev)",
          createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        },
        {
          symbol: "ETH/USDT",
          direction: "SELL",
          entryPrice: 3120.50,
          stopLoss: 3205.00,
          takeProfit: 2950.00,
          timeframe: "1H",
          leverage: 5,
          indicator: "H4 Order Block Rejection",
          status: "ACTIVE",
          notes: "Failed to break above the major liquidity pool at $3,150. Bearish pressure mounting on volume clusters. High probability mean-reversion short play.",
          author: "Alex Rivera (Lead Quant Dev)",
          createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        },
        {
          symbol: "SOL/USDT",
          direction: "BUY",
          entryPrice: 162.80,
          stopLoss: 155.00,
          takeProfit: 185.00,
          timeframe: "1D",
          leverage: 3,
          indicator: "MACD Golden Cross",
          status: "ACTIVE",
          notes: "Solana showcasing relative strength across Majors. High-volume break above the 50-day EMA. Looking for continuation leg up to test primary resistance at $185.",
          author: "Alex Rivera (Lead Quant Dev)",
          createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          symbol: "AVAX/USDT",
          direction: "BUY",
          entryPrice: 32.40,
          stopLoss: 29.80,
          takeProfit: 38.00,
          timeframe: "4H",
          leverage: 5,
          indicator: "Bollinger Squeeze Release",
          status: "EXPIRED",
          notes: "Price achieved Take Profit 1 ($36.50) before consolidating back down. Expirying signal as structure transitions from breakout into distribution.",
          author: "Alex Rivera (Lead Quant Dev)",
          createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        }
      ];

      await MongoSignal.create(seedSignals);
    }
  } catch (error) {
    Logger.error("Error occurred while seeding MongoDB collection instances", error, "DB_MONGO_SEED_FAIL");
  }
}

// Export initialization hook for server bootstrap
export async function connectToMongo() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    Logger.info("No MONGODB_URI detected. Running in-memory database.");
    return false;
  }
  try {
    Logger.info("MONGODB_URI detected. Connecting to MongoDB...", "DB_MONGO");
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    isMongoConnected = true;
    Logger.info("MongoDB connected successfully.", "DB_MONGO");
    await seedMongoIfEmpty();
    return true;
  } catch (error) {
    Logger.error("Failed to connect to MongoDB, falling back to in-memory database.", error, "DB_MONGO_FAIL");
    isMongoConnected = false;
    return false;
  }
}


// --- ORIGINAL IN-MEMORY REPLICA FALLBACK ---
class DatabaseState {
  users: Map<string, User & { passwordHash: string }> = new Map();
  signals: Map<string, TradeSignal> = new Map();
  watchlists: Map<string, WatchlistItem> = new Map();
  metrics = {
    apiRequestsCount: 0,
    cachedKeysCount: 14,
  };

  constructor() {
    this.seedData();
  }

  private seedData() {
    const adminSalt = bcrypt.genSaltSync(10);
    const adminHash = bcrypt.hashSync("adminpassword", adminSalt);
    
    const memberSalt = bcrypt.genSaltSync(10);
    const memberHash = bcrypt.hashSync("memberpassword", memberSalt);

    this.users.set("u_admin", {
      id: "u_admin",
      email: "admin@primetrade.ai",
      fullName: "Alex Rivera (Lead Quant Dev)",
      role: "admin",
      passwordHash: adminHash,
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    });

    this.users.set("u_member", {
      id: "u_member",
      email: "member@primetrade.ai",
      fullName: "Sarah Connor (Crypto Analyst)",
      role: "member",
      passwordHash: memberHash,
      createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    });

    const seedSignals: TradeSignal[] = [
      {
        id: "sig_btc_buy",
        symbol: "BTC/USDT",
        direction: "BUY",
        entryPrice: 91450.00,
        stopLoss: 89000.00,
        takeProfit: 96500.00,
        timeframe: "4H",
        leverage: 10,
        indicator: "RSI Oversold + Bullish Divergence",
        status: "ACTIVE",
        notes: "Major support cluster holding tightly around the $91k zone. Order flow indicates massive limit-buys defense. RSI bullish divergence validated on the 4H candlestick close.",
        author: "Alex Rivera (Lead Quant Dev)",
        createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: "sig_eth_sell",
        symbol: "ETH/USDT",
        direction: "SELL",
        entryPrice: 3120.50,
        stopLoss: 3205.00,
        takeProfit: 2950.00,
        timeframe: "1H",
        leverage: 5,
        indicator: "H4 Order Block Rejection",
        status: "ACTIVE",
        notes: "Failed to break above the major liquidity pool at $3,150. Bearish pressure mounting on volume clusters. High probability mean-reversion short play.",
        author: "Alex Rivera (Lead Quant Dev)",
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: "sig_sol_buy",
        symbol: "SOL/USDT",
        direction: "BUY",
        entryPrice: 162.80,
        stopLoss: 155.00,
        takeProfit: 185.00,
        timeframe: "1D",
        leverage: 3,
        indicator: "MACD Golden Cross",
        status: "ACTIVE",
        notes: "Solana showcasing relative strength across Majors. High-volume break above the 50-day EMA. Looking for continuation leg up to test primary resistance at $185.",
        author: "Alex Rivera (Lead Quant Dev)",
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: "sig_avax_expired",
        symbol: "AVAX/USDT",
        direction: "BUY",
        entryPrice: 32.40,
        stopLoss: 29.80,
        takeProfit: 38.00,
        timeframe: "4H",
        leverage: 5,
        indicator: "Bollinger Squeeze Release",
        status: "EXPIRED",
        notes: "Price achieved Take Profit 1 ($36.50) before consolidating back down. Expirying signal as structure transitions from breakout into distribution.",
        author: "Alex Rivera (Lead Quant Dev)",
        createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      }
    ];

    seedSignals.forEach(sig => this.signals.set(sig.id, sig));

    this.watchlists.set("w_1", {
      id: "w_1",
      userId: "u_member",
      signalId: "sig_btc_buy",
      symbol: "BTC/USDT",
      direction: "BUY",
      triggerPrice: 91500.00,
      notes: "Alert me when it pulls back closer to the entry trigger.",
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    });
  }
}

export const dbInstance = new DatabaseState();

// --- 1. USER REPOSITORY ---
export const UserRepository = {
  async findByEmail(email: string): Promise<(User & { passwordHash: string }) | null> {
    const formattedEmail = email.toLowerCase().trim();
    if (isMongoConnected) {
      const doc = await MongoUser.findOne({ email: formattedEmail });
      return doc ? mapMongoUser(doc) : null;
    }
    for (const user of dbInstance.users.values()) {
      if (user.email.toLowerCase() === formattedEmail) {
        return { ...user };
      }
    }
    return null;
  },

  async findById(id: string): Promise<User | null> {
    if (isMongoConnected) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MongoUser.findById(id);
      if (!doc) return null;
      const mapped = mapMongoUser(doc);
      if (!mapped) return null;
      const { passwordHash, ...safeUser } = mapped;
      return safeUser;
    }
    const user = dbInstance.users.get(id);
    if (!user) return null;
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  },

  async create(email: string, fullName: string, role: "admin" | "member", passwordPlain: string): Promise<User> {
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(passwordPlain, salt);
    
    if (isMongoConnected) {
      const doc = await MongoUser.create({
        email: email.toLowerCase().trim(),
        fullName,
        role,
        passwordHash,
      });
      const mapped = mapMongoUser(doc);
      if (!mapped) throw new Error("Could not instantiate database user state");
      const { passwordHash: _, ...safeUser } = mapped;
      return safeUser;
    }

    const id = `u_${Math.random().toString(36).substr(2, 9)}`;
    const newUser = {
      id,
      email: email.toLowerCase().trim(),
      fullName,
      role,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    dbInstance.users.set(id, newUser);
    const { passwordHash: _, ...safeUser } = newUser;
    return safeUser;
  },

  async getAll(): Promise<User[]> {
    if (isMongoConnected) {
      const docs = await MongoUser.find({});
      return docs.map(doc => {
        const mapped = mapMongoUser(doc)!;
        const { passwordHash, ...safeUser } = mapped;
        return safeUser;
      });
    }
    return Array.from(dbInstance.users.values()).map(user => {
      const { passwordHash, ...safeUser } = user;
      return safeUser;
    });
  }
};

// --- 2. SIGNAL REPOSITORY ---
export const SignalRepository = {
  async getAll(query: { status?: string, symbol?: string } = {}): Promise<TradeSignal[]> {
    if (isMongoConnected) {
      const conditions: any = {};
      if (query.status) {
        conditions.status = query.status.toUpperCase();
      }
      if (query.symbol) {
        conditions.symbol = { $regex: query.symbol, $options: "i" };
      }
      const docs = await MongoSignal.find(conditions).sort({ createdAt: -1 });
      return docs.map(mapMongoSignal).filter(Boolean) as TradeSignal[];
    }

    let list = Array.from(dbInstance.signals.values());
    if (query.status) {
      list = list.filter(s => s.status.toLowerCase() === query.status?.toLowerCase());
    }
    if (query.symbol) {
      list = list.filter(s => s.symbol.toLowerCase().includes(query.symbol!.toLowerCase()));
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findById(id: string): Promise<TradeSignal | null> {
    if (isMongoConnected) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MongoSignal.findById(id);
      return doc ? mapMongoSignal(doc) : null;
    }
    const signal = dbInstance.signals.get(id);
    return signal ? { ...signal } : null;
  },

  async create(payload: Omit<TradeSignal, "id" | "createdAt" | "updatedAt">): Promise<TradeSignal> {
    if (isMongoConnected) {
      const doc = await MongoSignal.create({
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return mapMongoSignal(doc)!;
    }

    const id = `sig_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();
    const newSignal: TradeSignal = {
      ...payload,
      id,
      createdAt: now,
      updatedAt: now
    };

    dbInstance.signals.set(id, newSignal);
    return newSignal;
  },

  async update(id: string, updates: Partial<Omit<TradeSignal, "id" | "createdAt" | "updatedAt">>): Promise<TradeSignal | null> {
    if (isMongoConnected) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MongoSignal.findByIdAndUpdate(
        id,
        {
          ...updates,
          updatedAt: new Date().toISOString(),
        },
        { new: true }
      );
      return doc ? mapMongoSignal(doc) : null;
    }

    const original = dbInstance.signals.get(id);
    if (!original) return null;

    const updatedSignal: TradeSignal = {
      ...original,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    dbInstance.signals.set(id, updatedSignal);
    return updatedSignal;
  },

  async delete(id: string): Promise<boolean> {
    if (isMongoConnected) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await MongoSignal.deleteOne({ _id: id });
      return res.deletedCount > 0;
    }
    return dbInstance.signals.delete(id);
  }
};

// --- 3. WATCHLIST REPOSITORY ---
export const WatchlistRepository = {
  async getByUserId(userId: string): Promise<WatchlistItem[]> {
    if (isMongoConnected) {
      const docs = await MongoWatchlist.find({ userId }).sort({ createdAt: -1 });
      return docs.map(mapMongoWatchlist).filter(Boolean) as WatchlistItem[];
    }
    return Array.from(dbInstance.watchlists.values())
      .filter(item => item.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findById(id: string): Promise<WatchlistItem | null> {
    if (isMongoConnected) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MongoWatchlist.findById(id);
      return doc ? mapMongoWatchlist(doc) : null;
    }
    const item = dbInstance.watchlists.get(id);
    return item ? { ...item } : null;
  },

  async create(userId: string, signalId: string, alertPrice: number, notes: string): Promise<WatchlistItem> {
    const signal = await SignalRepository.findById(signalId);
    if (!signal) {
      throw new Error("Linked trade signal not found");
    }

    if (isMongoConnected) {
      const doc = await MongoWatchlist.create({
        userId,
        signalId,
        symbol: signal.symbol,
        direction: signal.direction,
        triggerPrice: alertPrice,
        notes,
      });
      return mapMongoWatchlist(doc)!;
    }

    const id = `w_${Math.random().toString(36).substr(2, 9)}`;
    const newItem: WatchlistItem = {
      id,
      userId,
      signalId,
      symbol: signal.symbol,
      direction: signal.direction,
      triggerPrice: alertPrice,
      notes,
      createdAt: new Date().toISOString()
    };

    dbInstance.watchlists.set(id, newItem);
    return newItem;
  },

  async delete(id: string, userId: string): Promise<boolean> {
    if (isMongoConnected) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await MongoWatchlist.deleteOne({ _id: id, userId });
      return res.deletedCount > 0;
    }
    const item = dbInstance.watchlists.get(id);
    if (!item || item.userId !== userId) {
      return false;
    }
    return dbInstance.watchlists.delete(id);
  }
};

// --- 4. SYSTEM METRICS AND OPERATIONS CONTROLS ---
export const StatsRepository = {
  async getMetrics(): Promise<SystemMetrics> {
    if (isMongoConnected) {
      const totalUsers = await MongoUser.countDocuments();
      const totalSignals = await MongoSignal.countDocuments();
      const activeSignalsCount = await MongoSignal.countDocuments({ status: "ACTIVE" });
      return {
        totalUsers,
        totalSignals,
        activeSignalsCount,
        apiRequestsCount: dbInstance.metrics.apiRequestsCount,
        cachedKeysCount: dbInstance.metrics.cachedKeysCount,
        activeSessions: Math.floor(totalUsers * 0.75 + 1),
      };
    }
    return {
      totalUsers: dbInstance.users.size,
      totalSignals: dbInstance.signals.size,
      activeSignalsCount: Array.from(dbInstance.signals.values()).filter(s => s.status === "ACTIVE").length,
      apiRequestsCount: dbInstance.metrics.apiRequestsCount,
      cachedKeysCount: dbInstance.metrics.cachedKeysCount,
      activeSessions: Math.floor(dbInstance.users.size * 0.75 + 1),
    };
  },

  incrementApiHits() {
    dbInstance.metrics.apiRequestsCount += 1;
  }
};
