const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 name:{type:String,required:true,trim:true,maxlength:60}, username:{type:String,unique:true,sparse:true,lowercase:true,trim:true},
 email:{type:String,required:true,unique:true,lowercase:true,trim:true}, password:{type:String,required:true,select:false},
 avatar:{type:String,default:""}, bio:{type:String,default:"",maxlength:500}, jobTitle:{type:String,default:""},
 location:{type:String,default:""}, portfolio:{type:String,default:""}, linkedin:{type:String,default:""},
 skills:[String], status:{type:String,enum:["online","away","dnd","offline"],default:"offline"},
 lastSeen:{type:Date,default:null}, theme:{type:String,enum:["light","dark","system"],default:"light"},
 notificationSettings:{messages:{type:Boolean,default:true},mentions:{type:Boolean,default:true},directMessages:{type:Boolean,default:true}}
},{timestamps:true});
module.exports=mongoose.model("User",schema);
