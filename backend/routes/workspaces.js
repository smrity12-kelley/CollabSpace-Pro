const router = require("express").Router();
const crypto = require("crypto");
const mongoose = require("mongoose");
const Workspace = require("../models/Workspace");
const Channel = require("../models/Channel");
const Message = require("../models/Message");
const Task = require("../models/Task");
const User = require("../models/User");
const protect = require("../middleware/auth");
const { getWorkspace, admin, owner } = require("../middleware/permissions");

const generateInviteCode = () => crypto.randomBytes(5).toString("hex").toUpperCase();

// POST /api/workspaces (Create workspace)
router.post("/", protect, async (req, res) => {
  try {
    const { name, description = "" } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Workspace name is required" });
    }

    let invite = generateInviteCode();
    while (await Workspace.exists({ inviteCode: invite })) {
      invite = generateInviteCode();
    }

    const workspace = await Workspace.create({
      name: name.trim(),
      description: description.trim(),
      owner: req.user._id,
      members: [{ user: req.user._id, role: "owner" }],
      inviteCode: invite,
    });

    // Create default general channel
    await Channel.create({
      workspace: workspace._id,
      name: "general",
      description: "General workspace discussion",
      type: "public",
      members: [req.user._id],
      createdBy: req.user._id,
    });

    const populated = await Workspace.findById(workspace._id)
      .populate("members.user", "name username email avatar status jobTitle")
      .populate("owner", "name username email avatar");

    res.status(201).json({ success: true, workspace: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/workspaces (List user workspaces)
router.get("/", protect, async (req, res) => {
  try {
    const rawWorkspaces = await Workspace.find({
      "members.user": req.user._id,
      archived: false,
    })
      .populate("members.user", "name username email avatar status jobTitle")
      .populate("owner", "name username email avatar")
      .sort({ updatedAt: -1 });

    const workspaces = rawWorkspaces.map((w) => {
      const obj = w.toObject();
      const userMember = w.members.find((m) => m.user && m.user._id.equals(req.user._id));
      obj.role = userMember?.role || "member";
      return obj;
    });

    res.json({ success: true, workspaces });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/workspaces/:id
router.get("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid workspace ID" });
    }

    const workspace = await Workspace.findById(id)
      .populate("members.user", "name username email avatar status jobTitle bio location")
      .populate("owner", "name username email avatar");

    if (!workspace) {
      return res.status(404).json({ success: false, message: "Workspace not found" });
    }

    const member = workspace.members.find((m) => m.user && m.user._id.equals(req.user._id));
    if (!member) {
      return res.status(403).json({ success: false, message: "Access denied to workspace" });
    }

    const obj = workspace.toObject();
    obj.role = member.role;

    res.json({ success: true, workspace: obj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/workspaces/join
router.post("/join", protect, async (req, res) => {
  try {
    const { inviteCode } = req.body;
    if (!inviteCode || !inviteCode.trim()) {
      return res.status(400).json({ success: false, message: "Invite code is required" });
    }

    const workspace = await Workspace.findOne({
      inviteCode: inviteCode.trim().toUpperCase(),
    });

    if (!workspace) {
      return res.status(404).json({ success: false, message: "Invalid or expired invite code" });
    }

    if (workspace.members.some((m) => m.user.equals(req.user._id))) {
      return res.status(400).json({ success: false, message: "You are already a member of this workspace" });
    }

    workspace.members.push({ user: req.user._id, role: "member" });
    await workspace.save();

    // Add user to all public channels in workspace
    await Channel.updateMany(
      { workspace: workspace._id, type: "public" },
      { $addToSet: { members: req.user._id } }
    );

    const populated = await Workspace.findById(workspace._id)
      .populate("members.user", "name username email avatar status jobTitle")
      .populate("owner", "name username email avatar");

    if (req.io) {
      req.io.to(`workspace:${workspace._id}`).emit("workspace:member_joined", {
        workspaceId: workspace._id,
        user: {
          _id: req.user._id,
          name: req.user.name,
          avatar: req.user.avatar,
        },
      });
    }

    res.json({ success: true, message: "Successfully joined workspace", workspace: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/workspaces/:id (Edit workspace: Admin/Owner)
router.put("/:id", protect, getWorkspace, admin, async (req, res) => {
  try {
    if (req.body.name !== undefined) {
      if (!req.body.name.trim()) {
        return res.status(400).json({ success: false, message: "Workspace name cannot be empty" });
      }
      req.workspace.name = req.body.name.trim();
    }

    if (req.body.description !== undefined) {
      req.workspace.description = req.body.description.trim();
    }

    if (req.body.logo !== undefined) {
      req.workspace.logo = req.body.logo;
    }

    await req.workspace.save();

    if (req.io) {
      req.io.to(`workspace:${req.workspace._id}`).emit("workspace:updated", req.workspace);
    }

    res.json({ success: true, workspace: req.workspace });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/workspaces/:id (Delete workspace: Owner only)
router.delete("/:id", protect, getWorkspace, owner, async (req, res) => {
  try {
    const workspaceId = req.workspace._id;

    await Workspace.findByIdAndDelete(workspaceId);
    await Channel.deleteMany({ workspace: workspaceId });
    await Message.deleteMany({ workspace: workspaceId });
    await Task.deleteMany({ workspace: workspaceId });

    if (req.io) {
      req.io.to(`workspace:${workspaceId}`).emit("workspace:deleted", { workspaceId });
    }

    res.json({ success: true, message: "Workspace and associated resources deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/workspaces/:id/leave
router.post("/:id/leave", protect, getWorkspace, async (req, res) => {
  try {
    if (req.member.role === "owner") {
      return res.status(400).json({
        success: false,
        message: "Workspace owners cannot leave. Delete the workspace or transfer ownership instead.",
      });
    }

    req.workspace.members = req.workspace.members.filter(
      (m) => !m.user.equals(req.user._id)
    );
    await req.workspace.save();

    // Remove from channels
    await Channel.updateMany(
      { workspace: req.workspace._id },
      { $pull: { members: req.user._id } }
    );

    if (req.io) {
      req.io.to(`workspace:${req.workspace._id}`).emit("workspace:member_left", {
        workspaceId: req.workspace._id,
        userId: req.user._id,
      });
    }

    res.json({ success: true, message: "Left workspace successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/workspaces/:id/members/:userId/role (Promote / Demote: Owner or Admin)
router.post("/:id/members/:userId/role", protect, getWorkspace, admin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!["admin", "member"].includes(role)) {
      return res.status(400).json({ success: false, message: "Role must be 'admin' or 'member'" });
    }

    const targetMember = req.workspace.members.find((m) => m.user.equals(userId));
    if (!targetMember) {
      return res.status(404).json({ success: false, message: "Target member not found in workspace" });
    }

    if (targetMember.role === "owner") {
      return res.status(400).json({ success: false, message: "Cannot change the workspace owner's role" });
    }

    // Admins cannot demote or promote other admins (only owner can do that)
    if (req.member.role === "admin" && (targetMember.role === "admin" || role === "admin")) {
      return res.status(403).json({ success: false, message: "Only the workspace owner can promote or demote admins" });
    }

    targetMember.role = role;
    await req.workspace.save();

    if (req.io) {
      req.io.to(`workspace:${req.workspace._id}`).emit("workspace:member_role_changed", {
        workspaceId: req.workspace._id,
        userId,
        role,
      });
    }

    res.json({ success: true, message: `Member role updated to ${role}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/workspaces/:id/members/:userId (Remove member: Owner or Admin)
router.delete("/:id/members/:userId", protect, getWorkspace, admin, async (req, res) => {
  try {
    const { userId } = req.params;

    if (userId === req.workspace.owner.toString()) {
      return res.status(400).json({ success: false, message: "Cannot remove workspace owner" });
    }

    const targetMember = req.workspace.members.find((m) => m.user.toString() === userId);
    if (!targetMember) {
      return res.status(404).json({ success: false, message: "Member not found in workspace" });
    }

    // Admins cannot remove other admins or owner
    if (req.member.role === "admin" && targetMember.role === "admin") {
      return res.status(403).json({ success: false, message: "Only the workspace owner can remove administrators" });
    }

    req.workspace.members = req.workspace.members.filter((m) => m.user.toString() !== userId);
    await req.workspace.save();

    // Pull from channel memberships
    await Channel.updateMany({ workspace: req.workspace._id }, { $pull: { members: userId } });

    if (req.io) {
      req.io.to(`workspace:${req.workspace._id}`).emit("workspace:member_removed", {
        workspaceId: req.workspace._id,
        userId,
      });
    }

    res.json({ success: true, message: "Member removed from workspace" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/workspaces/:id/regenerate-invite (Regenerate invite code: Admin/Owner)
router.post("/:id/regenerate-invite", protect, getWorkspace, admin, async (req, res) => {
  try {
    let nextCode = generateInviteCode();
    while (await Workspace.exists({ inviteCode: nextCode })) {
      nextCode = generateInviteCode();
    }

    req.workspace.inviteCode = nextCode;
    await req.workspace.save();

    res.json({ success: true, inviteCode: req.workspace.inviteCode });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;