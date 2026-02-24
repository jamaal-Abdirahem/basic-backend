const dotenv = require("dotenv");

// Load env variables BEFORE importing anything else
dotenv.config();

const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || "development";

// ─── Start Server ─────────────────────────────────────────────────────────────
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`
🚀 Server running in ${NODE_ENV} mode
📡 Port: ${PORT}
🌐 URL: http://localhost:${PORT}
❤️  Health: http://localhost:${PORT}/health
      `);
    });

    // ── Graceful Shutdown ────────────────────────────────────────────────────
    const gracefulShutdown = (signal) => {
      console.log(`\n⚠️  ${signal} received. Shutting down gracefully...`);
      server.close(() => {
        console.log("🔴 HTTP server closed.");
        process.exit(0);
      });

      // Force close after 10 seconds if graceful shutdown fails
      setTimeout(() => {
        console.error("❌ Forced shutdown after timeout.");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));

    // ── Unhandled Promise Rejections ─────────────────────────────────────────
    process.on("unhandledRejection", (err) => {
      console.error(`❌ Unhandled Promise Rejection: ${err.message}`);
      server.close(() => process.exit(1));
    });

    // ── Uncaught Exceptions ──────────────────────────────────────────────────
    process.on("uncaughtException", (err) => {
      console.error(`❌ Uncaught Exception: ${err.message}`);
      process.exit(1);
    });
  } catch (error) {
    console.error(`❌ Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
