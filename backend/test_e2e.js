const mongoose = require("mongoose");
const http = require("http");
require("dotenv").config({ path: __dirname + "/.env" });

const express = require("express");
const app = express();
app.use(express.json());

const auth = require("./routes/auth");
const workspaces = require("./routes/workspaces");
const channels = require("./routes/channels");
const messages = require("./routes/messages");
const conversations = require("./routes/conversations");
const tasks = require("./routes/tasks");
const notifications = require("./routes/notifications");
const search = require("./routes/search");
const analytics = require("./routes/analytics");
const users = require("./routes/users");

app.use("/api/auth", auth);
app.use("/api/workspaces", workspaces);
app.use("/api/channels", channels);
app.use("/api/messages", messages);
app.use("/api/conversations", conversations);
app.use("/api/tasks", tasks);
app.use("/api/notifications", notifications);
app.use("/api/search", search);
app.use("/api/analytics", analytics);
app.use("/api/users", users);

const server = http.createServer(app);

async function request(method, path, data = null, token = null) {
  const url = `http://localhost:5055${path}`;
  const options = {
    method,
    headers: {
      "Content-Type": "application/json",
    },
  };
  if (token) options.headers["Authorization"] = `Bearer ${token}`;
  if (data) options.body = JSON.stringify(data);

  const res = await fetch(url, options);
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json };
}

async function runE2E() {
  console.log("=== STARTING COLABSPACE PRO E2E VERIFICATION ===");
  await mongoose.connect(process.env.MONGODB_URI);
  await new Promise((resolve) => server.listen(5055, resolve));
  console.log("Test server running on port 5055.");

  const testEmail = `test_${Date.now()}@example.com`;
  const testPassword = "Password123!";
  let token = null;
  let userId = null;
  let workspaceId = null;
  let channelId = null;
  let messageId = null;
  let taskId = null;

  try {
    // 1. Registration
    console.log("\n[1] Testing Registration...");
    const regRes = await request("POST", "/api/auth/register", {
      name: "E2E Test User",
      email: testEmail,
      password: testPassword,
    });
    if (regRes.status !== 201 || !regRes.data.token) {
      throw new Error(`Register failed: ${JSON.stringify(regRes.data)}`);
    }
    token = regRes.data.token;
    userId = regRes.data.user.id || regRes.data.user._id;
    console.log("PASS: User registered successfully. User ID:", userId);

    // 2. Login
    console.log("\n[2] Testing Login...");
    const loginRes = await request("POST", "/api/auth/login", {
      email: testEmail,
      password: testPassword,
    });
    if (loginRes.status !== 200 || !loginRes.data.token) {
      throw new Error(`Login failed: ${JSON.stringify(loginRes.data)}`);
    }
    console.log("PASS: Logged in successfully.");

    // 3. /me check
    console.log("\n[3] Testing /api/auth/me...");
    const meRes = await request("GET", "/api/auth/me", null, token);
    if (meRes.status !== 200 || meRes.data.user.email !== testEmail) {
      throw new Error(`Auth /me failed: ${JSON.stringify(meRes.data)}`);
    }
    console.log("PASS: /auth/me verified.");

    // 4. Update Profile
    console.log("\n[4] Testing Profile Update...");
    const profRes = await request(
      "PUT",
      "/api/auth/profile",
      {
        jobTitle: "Principal Architect",
        location: "Bengaluru, IN",
        bio: "Testing CollabSpace Pro end to end.",
        skills: ["Node.js", "React", "MongoDB"],
        status: "online",
      },
      token
    );
    if (profRes.status !== 200 || profRes.data.user.jobTitle !== "Principal Architect") {
      throw new Error(`Profile update failed: ${JSON.stringify(profRes.data)}`);
    }
    console.log("PASS: Profile updated.");

    // 5. Update Settings
    console.log("\n[5] Testing Settings Update...");
    const settRes = await request("PUT", "/api/auth/settings", { theme: "dark" }, token);
    if (settRes.status !== 200 || settRes.data.user.theme !== "dark") {
      throw new Error(`Settings update failed: ${JSON.stringify(settRes.data)}`);
    }
    console.log("PASS: Settings updated to dark theme.");

    // 6. Create Workspace
    console.log("\n[6] Testing Workspace Creation...");
    const wsRes = await request(
      "POST",
      "/api/workspaces",
      {
        name: "E2E Test Workspace",
        description: "Automated verification workspace",
      },
      token
    );
    if (wsRes.status !== 201 || !wsRes.data.workspace._id) {
      throw new Error(`Workspace create failed: ${JSON.stringify(wsRes.data)}`);
    }
    workspaceId = wsRes.data.workspace._id;
    console.log("PASS: Workspace created. ID:", workspaceId);

    // 7. Channel listing & automatic general channel
    console.log("\n[7] Testing Channels in Workspace...");
    const chsRes = await request("GET", `/api/channels/${workspaceId}`, null, token);
    if (chsRes.status !== 200 || chsRes.data.channels.length === 0) {
      throw new Error(`Channel list failed: ${JSON.stringify(chsRes.data)}`);
    }
    const generalCh = chsRes.data.channels.find((c) => c.name === "general");
    if (!generalCh) throw new Error("Default #general channel not created!");
    channelId = generalCh._id;
    console.log("PASS: Found #general channel. ID:", channelId);

    // 8. Create new custom channel
    console.log("\n[8] Testing Custom Channel Creation...");
    const newChRes = await request(
      "POST",
      `/api/channels/${workspaceId}`,
      {
        name: "product-roadmap",
        description: "Roadmap discussion",
        type: "public",
      },
      token
    );
    if (newChRes.status !== 201 || newChRes.data.channel.name !== "product-roadmap") {
      throw new Error(`Custom channel create failed: ${JSON.stringify(newChRes.data)}`);
    }
    console.log("PASS: Custom channel #product-roadmap created.");

    // 9. Send message to channel
    console.log("\n[9] Testing Send Message...");
    const msgRes = await request(
      "POST",
      "/api/messages",
      {
        channelId,
        text: "Hello team, welcome to CollabSpace Pro E2E test!",
      },
      token
    );
    if (msgRes.status !== 201 || !msgRes.data.message._id) {
      throw new Error(`Send message failed: ${JSON.stringify(msgRes.data)}`);
    }
    messageId = msgRes.data.message._id;
    console.log("PASS: Message sent. ID:", messageId);

    // 10. React to message
    console.log("\n[10] Testing Message Reaction...");
    const reactRes = await request("POST", `/api/messages/${messageId}/reaction`, { emoji: "🚀" }, token);
    if (reactRes.status !== 200 || reactRes.data.reactions.length === 0) {
      throw new Error(`Reaction failed: ${JSON.stringify(reactRes.data)}`);
    }
    console.log("PASS: Emoji reaction added.");

    // 11. Pin message
    console.log("\n[11] Testing Pin Message...");
    const pinRes = await request("POST", `/api/messages/${messageId}/pin`, {}, token);
    if (pinRes.status !== 200 || pinRes.data.pinned !== true) {
      throw new Error(`Pin failed: ${JSON.stringify(pinRes.data)}`);
    }
    console.log("PASS: Message pinned.");

    // 12. Edit message
    console.log("\n[12] Testing Edit Message...");
    const editRes = await request(
      "PUT",
      `/api/messages/${messageId}`,
      { text: "Hello team, welcome to CollabSpace Pro (Edited)!" },
      token
    );
    if (editRes.status !== 200 || editRes.data.message.edited !== true) {
      throw new Error(`Edit message failed: ${JSON.stringify(editRes.data)}`);
    }
    console.log("PASS: Message edited.");

    // 13. Thread Reply
    console.log("\n[13] Testing Thread Reply...");
    const threadRes = await request(
      "POST",
      `/api/messages/${messageId}/thread`,
      { text: "Replying in thread: everything looking great!" },
      token
    );
    if (threadRes.status !== 201 || threadRes.data.replyCount !== 1) {
      throw new Error(`Thread reply failed: ${JSON.stringify(threadRes.data)}`);
    }
    console.log("PASS: Thread reply recorded. Reply count:", threadRes.data.replyCount);

    // 14. Create Task
    console.log("\n[14] Testing Task Creation...");
    const taskRes = await request(
      "POST",
      `/api/tasks/${workspaceId}`,
      {
        title: "Deploy CollabSpace Pro to Production",
        description: "Verify Render and Vercel environments and monitoring",
        priority: "urgent",
        status: "in_progress",
      },
      token
    );
    if (taskRes.status !== 201 || !taskRes.data.task._id) {
      throw new Error(`Task creation failed: ${JSON.stringify(taskRes.data)}`);
    }
    taskId = taskRes.data.task._id;
    console.log("PASS: Task created. ID:", taskId);

    // 15. Task Comment
    console.log("\n[15] Testing Task Comment...");
    const commRes = await request(
      "POST",
      `/api/tasks/${taskId}/comments`,
      { text: "All checks passing smoothly." },
      token
    );
    if (commRes.status !== 200 || commRes.data.task.comments.length !== 1) {
      throw new Error(`Task comment failed: ${JSON.stringify(commRes.data)}`);
    }
    console.log("PASS: Task comment posted.");

    // 16. Update Task Status
    console.log("\n[16] Testing Task Status Update...");
    const statusRes = await request("PUT", `/api/tasks/${taskId}`, { status: "done" }, token);
    if (statusRes.status !== 200 || statusRes.data.task.status !== "done") {
      throw new Error(`Task status update failed: ${JSON.stringify(statusRes.data)}`);
    }
    console.log("PASS: Task marked as DONE.");

    // 17. Analytics Verification
    console.log("\n[17] Testing Workspace Analytics...");
    const anRes = await request("GET", `/api/analytics/${workspaceId}`, null, token);
    if (anRes.status !== 200 || anRes.data.stats.messages === 0) {
      throw new Error(`Analytics failed: ${JSON.stringify(anRes.data)}`);
    }
    console.log("PASS: Analytics metrics verified:", {
      messages: anRes.data.stats.messages,
      tasks: anRes.data.stats.tasks,
      completedTasks: anRes.data.stats.completedTasks,
      completionRate: `${anRes.data.stats.completionRate}%`,
      activityTrends: anRes.data.stats.activityTrends.length,
    });

    // 18. Global Search
    console.log("\n[18] Testing Global Search...");
    const searchRes = await request("GET", "/api/search?q=CollabSpace", null, token);
    if (searchRes.status !== 200 || searchRes.data.messages.length === 0) {
      throw new Error(`Search failed: ${JSON.stringify(searchRes.data)}`);
    }
    console.log("PASS: Global search returned results:", {
      messagesFound: searchRes.data.messages.length,
      usersFound: searchRes.data.users.length,
      channelsFound: searchRes.data.channels.length,
    });

    // 19. Notifications
    console.log("\n[19] Testing Notifications...");
    const notifRes = await request("GET", "/api/notifications", null, token);
    if (notifRes.status !== 200) {
      throw new Error(`Notifications failed: ${JSON.stringify(notifRes.data)}`);
    }
    console.log("PASS: Notifications endpoint verified.");

    // 20. Clean up test workspace and user
    console.log("\n[20] Cleaning up test data...");
    await request("DELETE", `/api/workspaces/${workspaceId}`, null, token);
    const User = require("./models/User");
    await User.findByIdAndDelete(userId);
    console.log("PASS: Cleaned up test workspace and test user.");

    console.log("\n==============================================");
    console.log("  ALL 20 FULL-STACK E2E TESTS PASSED 100%!  ");
    console.log("==============================================\n");
  } catch (err) {
    console.error("\nFAIL in test:", err.message);
    process.exit(1);
  } finally {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  }
}

runE2E();
