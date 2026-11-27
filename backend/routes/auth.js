const router = require("express").Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const protect = require("../middleware/auth");

const token = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const pub = (u) => ({
  id: u._id.toString(),
  _id: u._id.toString(),
  name: u.name,
  username: u.username,
  email: u.email,
  avatar: u.avatar || "",
  bio: u.bio || "",
  jobTitle: u.jobTitle || "",
  location: u.location || "",
  portfolio: u.portfolio || "",
  linkedin: u.linkedin || "",
  skills: u.skills || [],
  status: u.status || "offline",
  lastSeen: u.lastSeen,
  createdAt: u.createdAt,
  theme: u.theme || "light",
  notificationSettings: u.notificationSettings || {
    messages: true,
    mentions: true,
    directMessages: true,
  },
});

router.post("/register", async (req, res) => {
  try {
    let { name, email, password, username } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    email = email.toLowerCase().trim();
    username = (username || name.replace(/\s+/g, ""))
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "")
      .slice(0, 30) || undefined;

    if (await User.findOne({ email })) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    if (username && (await User.findOne({ username }))) {
      username = username + Math.floor(Math.random() * 9999);
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const u = await User.create({
      name: name.trim(),
      email,
      username,
      password: hashedPassword,
      status: "online",
      lastSeen: new Date(),
    });

    res.status(201).json({
      success: true,
      token: token(u._id),
      user: pub(u),
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const u = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select("+password");

    if (!u || !(await bcrypt.compare(password, u.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    u.status = "online";
    u.lastSeen = new Date();
    await u.save();

    res.json({
      success: true,
      token: token(u._id),
      user: pub(u),
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get("/me", protect, (req, res) => {
  res.json({ success: true, user: pub(req.user) });
});

router.put("/profile", protect, async (req, res) => {
  try {
    const allowed = [
      "name",
      "username",
      "avatar",
      "bio",
      "jobTitle",
      "location",
      "portfolio",
      "linkedin",
      "skills",
      "status",
    ];

    if (req.body.username && req.body.username !== req.user.username) {
      const cleanUsername = req.body.username.toLowerCase().trim().replace(/[^a-z0-9_]/g, "");
      const existing = await User.findOne({ username: cleanUsername, _id: { $ne: req.user._id } });
      if (existing) {
        return res.status(409).json({ success: false, message: "Username already taken" });
      }
      req.user.username = cleanUsername;
    }

    allowed.forEach((k) => {
      if (k !== "username" && req.body[k] !== undefined) {
        req.user[k] = req.body[k];
      }
    });

    await req.user.save();
    res.json({ success: true, user: pub(req.user) });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
});

router.put("/settings", protect, async (req, res) => {
  try {
    if (req.body.theme && ["light", "dark", "system"].includes(req.body.theme)) {
      req.user.theme = req.body.theme;
    }
    if (req.body.notificationSettings) {
      req.user.notificationSettings = {
        ...req.user.notificationSettings?.toObject?.(),
        ...req.body.notificationSettings,
      };
    }
    await req.user.save();
    res.json({ success: true, user: pub(req.user) });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
});

router.post("/change-password", protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long",
      });
    }

    const u = await User.findById(req.user._id).select("+password");
    const isMatch = await bcrypt.compare(currentPassword, u.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password does not match",
      });
    }

    u.password = await bcrypt.hash(newPassword, 12);
    await u.save();

    res.json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post("/logout", protect, async (req, res) => {
  try {
    req.user.status = "offline";
    req.user.lastSeen = new Date();
    await req.user.save();
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = router;
