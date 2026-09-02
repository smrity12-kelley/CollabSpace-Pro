const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 workspace:{type:mongoose.Schema.Types.ObjectId,ref:"Workspace",required:true}, title:{type:String,required:true,maxlength:150},
 description:{type:String,default:""}, assignee:{type:mongoose.Schema.Types.ObjectId,ref:"User",default:null},
 priority:{type:String,enum:["low","medium","high","urgent"],default:"medium"},
 status:{type:String,enum:["todo","in_progress","review","done"],default:"todo"}, dueDate:{type:Date,default:null},
 createdBy:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true}, comments:[{user:{type:mongoose.Schema.Types.ObjectId,ref:"User"},text:String,createdAt:{type:Date,default:Date.now}}]
},{timestamps:true});
module.exports=mongoose.model("Task",schema);
