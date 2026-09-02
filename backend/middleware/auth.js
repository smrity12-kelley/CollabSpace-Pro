const jwt=require("jsonwebtoken"),User=require("../models/User");
module.exports=async function(req,res,next){try{
 const h=req.headers.authorization;if(!h?.startsWith("Bearer "))return res.status(401).json({success:false,message:"Authentication required"});
 const d=jwt.verify(h.split(" ")[1],process.env.JWT_SECRET),u=await User.findById(d.id).select("-password");
 if(!u)return res.status(401).json({success:false,message:"User not found"});req.user=u;next();
}catch(e){res.status(401).json({success:false,message:"Invalid or expired token"})}};
