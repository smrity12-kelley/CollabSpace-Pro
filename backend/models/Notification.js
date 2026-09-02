const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,index:true}, type:{type:String,required:true},
 title:String, text:String, workspace:{type:mongoose.Schema.Types.ObjectId,ref:"Workspace",default:null},
 message:{type:mongoose.Schema.Types.ObjectId,ref:"Message",default:null}, actor:{type:mongoose.Schema.Types.ObjectId,ref:"User",default:null},
 read:{type:Boolean,default:false}
},{timestamps:true});
module.exports=mongoose.model("Notification",schema);
