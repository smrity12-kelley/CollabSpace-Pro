const mongoose = require("mongoose");
const Workspace = require("../models/Workspace");

async function getWorkspace(req, res, next) {
  try {
    const id = req.params.workspaceId || req.params.id || req.body.workspaceId;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Valid workspace ID is required" });
    }

    const w = await Workspace.findById(id);
    if (!w) {
      return res.status(404).json({ success: false, message: "Workspace not found" });
    }

    req.workspace = w;
    req.member = w.members.find((m) => m.user && m.user.equals(req.user._id));

    if (!req.member) {
      return res.status(403).json({ success: false, message: "Workspace access denied" });
    }

    next();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

function admin(req, res, next) {
  if (!req.member || !["owner", "admin"].includes(req.member.role)) {
    return res.status(403).json({ success: false, message: "Admin permission required" });
  }
  next();
}

function owner(req, res, next) {
  if (!req.member || req.member.role !== "owner") {
    return res.status(403).json({ success: false, message: "Owner permission required" });
  }
  next();
}

module.exports = { getWorkspace, admin, owner };
