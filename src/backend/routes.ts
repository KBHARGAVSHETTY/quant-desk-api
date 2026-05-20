import { Router, Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UserRepository, SignalRepository, WatchlistRepository, StatsRepository } from "./db";
import { Logger } from "./logger";
import { UserRole, SignalDirection, SignalStatus } from "../types";

export const apiRouter = Router();

// Secret configuration
// Fallback key provided for ease of testing in direct local VS Code clones
const JWT_SECRET = process.env.JWT_SECRET || "quant-secret-signing-key-phrase";

// Extends default Request with authenticated user payload
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}

// --- 1. MIDDLEWARES ---

// Authentication Guard Middleware
export const authenticateJWT = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        error: "Authentication token missing",
        message: "Access denied. Please provide a valid JWT auth header formatted as: Bearer <token>"
      });
      return;
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; fullName: string; role: UserRole };

    // Hydrate request user profiles
    req.user = {
      id: decoded.id,
      email: decoded.email,
      fullName: decoded.fullName,
      role: decoded.role
    };

    next();
  } catch (error) {
    Logger.warn(`JWT verification failure on URI ${req.path}`, "JWT_GUARD");
    res.status(401).json({
      success: false,
      error: "Authorization token invalid or expired",
      message: "Session has expired or token trace failed. Please log in again."
    });
  }
};

// Role-Based Authorization Guard Middleware
export const requireRole = (allowedRole: UserRole) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: "Unauthenticated context" });
      return;
    }

    if (req.user.role !== allowedRole) {
      Logger.warn(`Access forbidden for user ${req.user.email} (Role: ${req.user.role}) trying to access administrative context.`, "ROLE_GUARD");
      res.status(403).json({
        success: false,
        error: "Access Forbidden",
        message: `This operation requires the elevated [${allowedRole}] authorization level.`
      });
      return;
    }

    next();
  };
};

// --- 2. AUTHENTICATION CONTROLLERS ---

// POST /api/v1/auth/register
apiRouter.post("/auth/register", async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, fullName, secretCode } = req.body;

    // Strict input validation & sanitization
    if (!email || !email.includes("@")) {
      res.status(400).json({ success: false, error: "Validation failure", message: "Please provide a valid email address." });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ success: false, error: "Validation failure", message: "Password must stand at least 6 characters in length." });
      return;
    }
    if (!fullName || fullName.trim().length === 0) {
      res.status(400).json({ success: false, error: "Validation failure", message: "FullName cannot be empty." });
      return;
    }

    // Check duplicate
    const existingUser = await UserRepository.findByEmail(email);
    if (existingUser) {
      res.status(409).json({ success: false, error: "Resource conflict", message: "An account with this email address already exists." });
      return;
    }

    // Assign role based on predefined admin authorization code
    let role: UserRole = "member";
    if (secretCode === "ADMIN_QUANT_PASS") {
      role = "admin";
      Logger.info(`Elevated administrative account registered: ${email}`, "AUTH_CONTROLLER");
    } else {
      Logger.info(`New member account registered: ${email}`, "AUTH_CONTROLLER");
    }

    const user = await UserRepository.create(email, fullName, role, password);

    // Issue JWT token immediately on successful registration
    const token = jwt.sign(
      { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
      JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.status(201).json({
      success: true,
      message: "Account registered successfully",
      token,
      user
    });
  } catch (error) {
    Logger.error("Failed to register user account", error, "AUTH_ROUTE");
    res.status(500).json({ success: false, error: "Server error during registration operations" });
  }
});

// POST /api/v1/auth/login
apiRouter.post("/auth/login", async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, error: "Credentials missing", message: "Email and password parameters are required." });
      return;
    }

    const userRecord = await UserRepository.findByEmail(email);
    if (!userRecord) {
      res.status(401).json({ success: false, error: "Authentication failed", message: "Invalid email or password credentials." });
      return;
    }

    const bcrypt = await import("bcryptjs");
    const passwordsMatch = await bcrypt.compare(password, userRecord.passwordHash);
    if (!passwordsMatch) {
      res.status(401).json({ success: false, error: "Authentication failed", message: "Invalid email or password credentials." });
      return;
    }

    // Issue JWT
    const token = jwt.sign(
      { id: userRecord.id, email: userRecord.email, fullName: userRecord.fullName, role: userRecord.role },
      JWT_SECRET,
      { expiresIn: "8h" }
    );

    const { passwordHash: _, ...safeUser } = userRecord;

    Logger.info(`User logged in successfully: ${safeUser.email} (Role: ${safeUser.role})`, "AUTH_CONTROLLER");

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: safeUser
    });
  } catch (error) {
    Logger.error("Failure encountered on login lifecycle", error, "AUTH_ROUTE");
    res.status(500).json({ success: false, error: "Internal authentication pipeline failure" });
  }
});

// GET /api/v1/auth/me
apiRouter.get("/auth/me", authenticateJWT, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: "Unauthenticated Context" });
      return;
    }
    const userProfile = await UserRepository.findById(req.user.id);
    if (!userProfile) {
      res.status(404).json({ success: false, error: "Profile not found", message: "The database record for this user has been relocated." });
      return;
    }

    res.status(200).json({
      success: true,
      user: userProfile
    });
  } catch (error) {
    Logger.error("Error retrieving user identity profile", error, "AUTH_ROUTE");
    res.status(500).json({ success: false, error: "Internal server error fetching self details" });
  }
});

// --- 3. QUANT SIGNAL ENTITY CRUD CONTROLLERS (Secondary Entity) ---

// GET /api/v1/signals (Public or Standard Members)
apiRouter.get("/signals", async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, symbol } = req.query as { status?: string; symbol?: string };
    const signals = await SignalRepository.getAll({ status, symbol });
    
    res.status(200).json({
      success: true,
      count: signals.length,
      signals
    });
  } catch (error) {
    Logger.error("Failed to query signal lists from memory tables", error, "SIGNALS_ROUTE");
    res.status(500).json({ success: false, error: "Failure reading signals list" });
  }
});

// GET /api/v1/signals/:id
apiRouter.get("/signals/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const signal = await SignalRepository.findById(id);
    if (!signal) {
      res.status(404).json({
        success: false,
        error: "Signal not found",
        message: `No active quant signal with reference ID [${id}] exists.`
      });
      return;
    }

    res.status(200).json({
      success: true,
      signal
    });
  } catch (error) {
    Logger.error(`Error querying detail for signal: ${req.params.id}`, error, "SIGNALS_ROUTE");
    res.status(500).json({ success: false, error: "Server database query error" });
  }
});

// POST /api/v1/signals (Admin-Only: Create Strategy Signal)
apiRouter.post("/signals", authenticateJWT, requireRole("admin"), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { symbol, direction, entryPrice, stopLoss, takeProfit, timeframe, leverage, indicator, notes } = req.body;

    // Rich Schema validations
    if (!symbol || !symbol.includes("/")) {
      res.status(400).json({ success: false, error: "Schema Validation Error", message: "Symbol must represent a valid trading pair (e.g. BTC/USDT or SOL/BTC)." });
      return;
    }
    if (direction !== "BUY" && direction !== "SELL") {
      res.status(400).json({ success: false, error: "Schema Validation Error", message: "Direction must hold exact literal BUY or SELL positions." });
      return;
    }
    if (isNaN(Number(entryPrice)) || Number(entryPrice) <= 0) {
      res.status(400).json({ success: false, error: "Schema Validation Error", message: "EntryPrice must contain a positive numeric value." });
      return;
    }
    if (isNaN(Number(stopLoss)) || Number(stopLoss) <= 0) {
      res.status(400).json({ success: false, error: "Schema Validation Error", message: "StopLoss must contain a positive numeric target." });
      return;
    }
    if (isNaN(Number(takeProfit)) || Number(takeProfit) <= 0) {
      res.status(400).json({ success: false, error: "Schema Validation Error", message: "TakeProfit must contain a positive numeric target." });
      return;
    }

    // Direction-based bounds alignment guard (prevent logic failures)
    if (direction === "BUY" && Number(stopLoss) >= Number(entryPrice)) {
      res.status(400).json({ success: false, error: "Logical validation error", message: "For BUY orders, StopLoss must exist lower than the EntryTrigger." });
      return;
    }
    if (direction === "SELL" && Number(stopLoss) <= Number(entryPrice)) {
      res.status(400).json({ success: false, error: "Logical validation error", message: "For SELL orders, StopLoss must exist higher than the EntryTrigger." });
      return;
    }

    const authorName = req.user?.fullName || "Lead Quant Strategist";

    const newSignal = await SignalRepository.create({
      symbol: symbol.toUpperCase().trim(),
      direction: direction as SignalDirection,
      entryPrice: Number(entryPrice),
      stopLoss: Number(stopLoss),
      takeProfit: Number(takeProfit),
      timeframe: timeframe ? timeframe.toString().toUpperCase().trim() : "4H",
      leverage: isNaN(Number(leverage)) ? 1 : Number(leverage),
      indicator: indicator ? indicator.toString().trim() : "Custom Indicator",
      status: "ACTIVE" as SignalStatus,
      notes: notes ? notes.toString().trim() : "",
      author: authorName
    });

    Logger.info(`New strategy signal published for ${newSignal.symbol} by admin ${req.user?.email}`, "SIGNALS_ROUTE");

    res.status(201).json({
      success: true,
      message: "Quantitative strategy signal published successfully",
      signal: newSignal
    });
  } catch (error) {
    Logger.error("Failed to post signal entity on repository layer", error, "SIGNALS_ROUTE");
    res.status(500).json({ success: false, error: "Database create pipeline fault" });
  }
});

// PUT /api/v1/signals/:id (Admin-Only: Edit Strategy Signal)
apiRouter.put("/signals/:id", authenticateJWT, requireRole("admin"), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const existing = await SignalRepository.findById(id);
    if (!existing) {
      res.status(404).json({ success: false, error: "Signal Not Found", message: `Cannot modify non-existent node ${id}` });
      return;
    }

    // Allow partial updates with cast conversions
    const updates: any = {};
    if (req.body.symbol) updates.symbol = req.body.symbol.toUpperCase().trim();
    if (req.body.direction) updates.direction = req.body.direction;
    if (req.body.entryPrice !== undefined) updates.entryPrice = Number(req.body.entryPrice);
    if (req.body.stopLoss !== undefined) updates.stopLoss = Number(req.body.stopLoss);
    if (req.body.takeProfit !== undefined) updates.takeProfit = Number(req.body.takeProfit);
    if (req.body.timeframe) updates.timeframe = req.body.timeframe.toString().toUpperCase().trim();
    if (req.body.leverage !== undefined) updates.leverage = Number(req.body.leverage);
    if (req.body.indicator) updates.indicator = req.body.indicator.toString().trim();
    if (req.body.status) updates.status = req.body.status;
    if (req.body.notes !== undefined) updates.notes = req.body.notes.toString().trim();

    // Revalidate if directions or ranges are altered
    if (updates.direction !== undefined && updates.direction !== "BUY" && updates.direction !== "SELL") {
      res.status(400).json({ success: false, error: "Validation failure", message: "Invalid direction value assigned." });
      return;
    }

    const updated = await SignalRepository.update(id, updates);
    Logger.info(`Strategy signal ID [${id}] updated by quant administrator ${req.user?.email}`, "SIGNALS_ROUTE");

    res.status(200).json({
      success: true,
      message: "Signal updated successfully",
      signal: updated
    });
  } catch (error) {
    Logger.error(`Failure performing update edit on node: ${req.params.id}`, error, "SIGNALS_ROUTE");
    res.status(500).json({ success: false, error: "Database operation failure of PUT node" });
  }
});

// DELETE /api/v1/signals/:id (Admin-Only)
apiRouter.delete("/signals/:id", authenticateJWT, requireRole("admin"), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const success = await SignalRepository.delete(id);
    if (!success) {
      res.status(404).json({ success: false, error: "Delete failed", message: `Target record ${id} does not exist.` });
      return;
    }

    Logger.info(`Strategy signal ID [${id}] deleted by admin ${req.user?.email}`, "SIGNALS_ROUTE");
    res.status(200).json({
      success: true,
      message: `Signal with ID ${id} deleted successfully.`
    });
  } catch (error) {
    Logger.error(`Failed to delete signal ID: ${req.params.id}`, error, "SIGNALS_ROUTE");
    res.status(500).json({ success: false, error: "Failed to delete signal" });
  }
});

// --- 4. USER WATCHLIST ACTIONS (Sub-CRUD for logged in users) ---

// GET /api/v1/watchlist (Retrieves personal items)
apiRouter.get("/watchlist", authenticateJWT, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const list = await WatchlistRepository.getByUserId(req.user!.id);
    res.status(200).json({
      success: true,
      count: list.length,
      watchlist: list
    });
  } catch (error) {
    Logger.error(`Error querying watchlist items for user ID: ${req.user?.id}`, error, "WATCHLIST_ROUTE");
    res.status(500).json({ success: false, error: "Could not access personal list" });
  }
});

// POST /api/v1/watchlist (Adds target trigger)
apiRouter.post("/watchlist", authenticateJWT, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { signalId, triggerPrice, notes } = req.body;

    if (!signalId) {
      res.status(400).json({ success: false, error: "Parameter error", message: "Target signal ID is required to pin onto alert watchlist." });
      return;
    }

    const signal = await SignalRepository.findById(signalId);
    if (!signal) {
      res.status(404).json({ success: false, error: "Signal not found", message: "The trade signal you are targeting doesn't exist." });
      return;
    }

    // Default trigger price to signals initial entry price if unassigned
    const alertVal = triggerPrice ? Number(triggerPrice) : signal.entryPrice;

    const newItem = await WatchlistRepository.create(
      req.user!.id,
      signalId,
      alertVal,
      notes ? notes.toString().trim() : "Custom price tracker alert"
    );

    Logger.info(`User ${req.user?.email} added signal alert tracking node for ${signal.symbol}`, "WATCHLIST_ROUTE");

    res.status(201).json({
      success: true,
      message: "Signal tracked inside watchlist successfully",
      item: newItem
    });
  } catch (error) {
    Logger.error("Failed to construct alert node in list", error, "WATCHLIST_ROUTE");
    res.status(500).json({ success: false, error: "Unable to create watchlist node record" });
  }
});

// DELETE /api/v1/watchlist/:id (Removes personal items)
apiRouter.delete("/watchlist/:id", authenticateJWT, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const successfullyDeleted = await WatchlistRepository.delete(id, req.user!.id);
    if (!successfullyDeleted) {
      res.status(404).json({
        success: false,
        error: "Not found",
        message: "No watchlist alerts matching this query could be found."
      });
      return;
    }

    Logger.info(`User ${req.user?.email} removed alert [${id}]`, "WATCHLIST_ROUTE");
    res.status(200).json({
      success: true,
      message: "Watchlist item deleted successfully."
    });
  } catch (error) {
    Logger.error(`Failed to delete watchlist item: ${req.params.id}`, error, "WATCHLIST_ROUTE");
    res.status(500).json({ success: false, error: "Failed to delete watchlist item" });
  }
});

// --- 5. SYSTEM CONTROL AND METRICS TELEMETRY ---

// GET /api/v1/metrics
// Evaluators can see system levels
apiRouter.get("/metrics", async (req: Request, res: Response): Promise<void> => {
  try {
    const telemetry = await StatsRepository.getMetrics();
    res.status(200).json({
      success: true,
      metrics: telemetry
    });
  } catch (error) {
    res.status(500).json({ success: false, error: "Failed to assemble core diagnostics" });
  }
});
