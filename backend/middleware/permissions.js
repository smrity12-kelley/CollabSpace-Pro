const Workspace=require("../models/Workspace");
async function getWorkspace(req,res,next){const id=req.params.workspaceId||req.params.id||req.body.workspaceId;const w=await Workspace.findById(id);if(!w)return res.status(404).json({success:false,message:"Workspace not found"});req.workspace=w;req.member=w.members.find(m=>m.user.equals(req.user._id));if(!req.member)return res.status(403).json({success:false,message:"Workspace access denied"});next()}
function admin(req,res,next){if(!["owner","admin"].includes(req.member?.role))return res.status(403).json({success:false,message:"Admin permission required"});next()}
module.exports={getWorkspace,admin};
