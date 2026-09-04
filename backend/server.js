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

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://collabspace-pro.vercel.app",
];

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests without an origin, such as Postman/server-to-server requests
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "5mb" }));
app.use(morgan("dev"));

app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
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

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

setupSocket(io);

(async () => {
  try {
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