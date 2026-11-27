require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const mongoose = require("mongoose");
const morgan = require("morgan");
const path = require("path");
const { Server } = require("socket.io");

const auth = require("./routes/auth");
const workspaces = require("./routes/workspaces");
const channels = require("./routes/channels");
const messages = require("./routes/messages");
const conversations = require("./routes/conversations");
const tasks = require("./routes/tasks");
const notifications = require("./routes/notifications");
const search = require("./routes/search");
const analytics = require("./routes/analytics");
const uploads = require("./routes/uploads");
const users = require("./routes/users");

const { setupSocket } = require("./socket/socket");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

const defaultAllowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  "https://collabspace-pro.vercel.app",
];

if (process.env.CLIENT_URL) {
  defaultAllowedOrigins.push(process.env.CLIENT_URL.trim().replace(/\/$/, ""));
}
if (process.env.FRONTEND_URL) {
  defaultAllowedOrigins.push(process.env.FRONTEND_URL.trim().replace(/\/$/, ""));
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (defaultAllowedOrigins.includes(origin)) return true;
  if (/^https:\/\/[\w-]+\.vercel\.app$/.test(origin)) return true;
  if (/^http:\/\/localhost:\d+$/.test(origin)) return true;
  return false;
}

app.use(
  cors({
    origin: function (origin, callback) {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use(morgan("dev"));

app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    setHeaders: (res) => {
      res.set("Access-Control-Allow-Origin", "*");
      res.set("Cross-Origin-Resource-Policy", "cross-origin");
    },
  })
);

app.get("/", (req, res) => {
  res.json({
    success: true,
    name: "CollabSpace Pro API",
    version: "2.0.0",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "healthy",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected",
    time: new Date().toISOString(),
  });
});

const io = new Server(server, {
  cors: {
    origin: function (origin, callback) {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

setupSocket(io);

// Provide io instance on req for REST controllers
app.use((req, res, next) => {
  req.io = io;
  next();
});

app.use("/api/auth", auth);
app.use("/api/workspaces", workspaces);
app.use("/api/channels", channels);
app.use("/api/messages", messages);
app.use("/api/conversations", conversations);
app.use("/api/tasks", tasks);
app.use("/api/notifications", notifications);
app.use("/api/search", search);
app.use("/api/analytics", analytics);
app.use("/api/uploads", uploads);
app.use("/api/users", users);

// Central 404 handler for unknown API routes
app.use("/api/*", (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
});

// Central error handling middleware
app.use((err, req, res, next) => {
  console.error("API Error:", err);
  if (err.name === "CastError") {
    return res.status(400).json({ success: false, message: "Invalid resource identifier" });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({ success: false, message: err.message });
  }
  const statusCode = err.status || err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

(async () => {
  try {
    if (!process.env.MONGODB_URI) {
      console.warn("MONGODB_URI not found in environment, please check .env");
    }
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connected");

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`CollabSpace Pro API running on port ${PORT}`);
    });
  } catch (e) {
    console.error(
      "MongoDB connection failed:",
      e.message
    );

    process.exit(1);
  }
})();