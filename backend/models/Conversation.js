const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 members:[{type:mongoose.Schema.Types.ObjectId,ref:"User"}], lastMessage:{type:mongoose.Schema.Types.ObjectId,ref:"Message",default:null},
 unread:{type:Map,of:Number,default:{}}
},{timestamps:true});
module.exports=mongoose.model("Conversation",schema);
