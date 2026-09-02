const mongoose=require("mongoose");
const memberSchema=new mongoose.Schema({user:{type:mongoose.Schema.Types.ObjectId,ref:"User"},role:{type:String,enum:["owner","admin","member"],default:"member"},joinedAt:{type:Date,default:Date.now}},{_id:false});
const schema=new mongoose.Schema({
 name:{type:String,required:true,trim:true,maxlength:80},description:{type:String,default:"",maxlength:300},logo:{type:String,default:""},
 owner:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},members:[memberSchema],
 inviteCode:{type:String,unique:true,index:true},archived:{type:Boolean,default:false}
},{timestamps:true});
module.exports=mongoose.model("Workspace",schema);
