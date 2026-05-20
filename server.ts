import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { apiRouter } from "./src/backend/routes";
import { Logger } from "./src/backend/logger";
import { StatsRepository, connectToMongo } from "./src/backend/db";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Active Live MongoDB Sync or Local High-Performance Memory Buffer fallback
  await connectToMongo();

  // Parse JSON payloads with built-in Express parser
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true, limit: "5mb" }));

  // Global Performance Timing & API Request HIT Tracking Middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    
    // Increment telemetry counters
    StatsRepository.incrementApiHits();

    // Hook into response finish event to print high-visibility dev logging
    res.on("finish", () => {
      const duration = Date.now() - start;
      Logger.api(req.method, req.path, res.statusCode, duration);
    });

    next();
  });

  // 1. Mount API Router FIRST (Version 1 REST Namespace)
  app.use("/api/v1", apiRouter);

  // Health check endpoint for container clustering or load balancers
  app.get("/api/health", (req: Request, res: Response) => {
    res.status(200).json({
      status: "ONLINE",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  // 2. Setup SPA Asset Delivery and HMR Proxies
  if (process.env.NODE_ENV !== "production") {
    Logger.info("Booting Vite Asset compiler middleware (Development Environment Grid)...", "HOST_INIT");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    Logger.info("Activating production static asset distribution servers...", "HOST_INIT");
    const distPath = path.join(process.cwd(), "dist");
    
    // Serve build outputs built by Vite bundler compile stage
    app.use(express.static(distPath));
    
    // Fallback unhandled triggers to React single-page routing indexes
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Bind server listener
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server started on port ${PORT}`);
    console.log(`API endpoints accessible at http://localhost:${PORT}/api/v1`);
  });
}

// Global exception handlers
process.on("uncaughtException", (error) => {
  Logger.error("Uncaught exception:", error, "SYSTEM_FATAL");
});
process.on("unhandledRejection", (reason) => {
  Logger.error("Unhandled promise rejection:", reason, "SYSTEM_WARNING");
});

startServer();
