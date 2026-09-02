const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 workspace:{type:mongoose.Schema.Types.ObjectId,ref:"Workspace",required:true,index:true},
 name:{type:String,required:true,trim:true,lowercase:true,maxlength:50},
 description:{type:String,default:""}, type:{type:String,enum:["public","private"],default:"public"},
 members:[{type:mongoose.Schema.Types.ObjectId,ref:"User"}], createdBy:{type:mongoose.Schema.Types.ObjectId,ref:"User"}
},{timestamps:true});
schema.index({workspace:1,name:1},{unique:true});
module.exports=mongoose.model("Channel",schema);
