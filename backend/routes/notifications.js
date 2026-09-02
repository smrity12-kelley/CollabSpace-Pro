const router=require("express").Router(),Notification=require("../models/Notification"),protect=require("../middleware/auth");
router.get("/",protect,async(req,res)=>res.json({success:true,notifications:await Notification.find({user:req.user._id}).populate("actor","name avatar").populate("workspace","name").sort({createdAt:-1}).limit(100)}));
router.put("/:id/read",protect,async(req,res)=>{await Notification.findOneAndUpdate({_id:req.params.id,user:req.user._id},{read:true});res.json({success:true})});
router.put("/read-all",protect,async(req,res)=>{await Notification.updateMany({user:req.user._id,read:false},{read:true});res.json({success:true})});
module.exports=router;
