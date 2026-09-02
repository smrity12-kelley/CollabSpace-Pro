const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 workspace:{type:mongoose.Schema.Types.ObjectId,ref:"Workspace",index:true}, channel:{type:mongoose.Schema.Types.ObjectId,ref:"Channel",index:true},
 conversation:{type:mongoose.Schema.Types.ObjectId,ref:"Conversation",index:true}, sender:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},
 text:{type:String,default:"",maxlength:5000}, attachments:[{url:String,name:String,type:String,size:Number}],
 replyTo:{type:mongoose.Schema.Types.ObjectId,ref:"Message",default:null},
 threadRoot:{type:mongoose.Schema.Types.ObjectId,ref:"Message",default:null},
 reactions:[{user:{type:mongoose.Schema.Types.ObjectId,ref:"User"},emoji:String}],
 readBy:[{type:mongoose.Schema.Types.ObjectId,ref:"User"}], pinned:{type:Boolean,default:false}, edited:{type:Boolean,default:false}
},{timestamps:true});
schema.index({channel:1,createdAt:1}); schema.index({conversation:1,createdAt:1});
module.exports=mongoose.model("Message",schema);
