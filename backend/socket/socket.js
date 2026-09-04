const jwt=require("jsonwebtoken"),User=require("../models/User"),Message=require("../models/Message"),Notification=require("../models/Notification"),Workspace=require("../models/Workspace"),Conversation=require("../models/Conversation");
const online=new Map();
function setupSocket(io){
 io.use(async(s,next)=>{try{const t=s.handshake.auth?.token;if(!t)return next(new Error("Auth required"));const d=jwt.verify(t,process.env.JWT_SECRET),u=await User.findById(d.id).select("-password");if(!u)return next(new Error("User not found"));s.user=u;next()}catch(e){next(new Error("Invalid token"))}});
 io.on("connection",async s=>{const uid=s.user._id.toString();if(!online.has(uid))online.set(uid,new Set());online.get(uid).add(s.id);await User.findByIdAndUpdate(uid,{status:"online",lastSeen:new Date()});io.emit("presence",{userId:uid,status:"online"});
 s.on("channel:join",id=>s.join("channel:"+id));s.on("channel:leave",id=>s.leave("channel:"+id));
 s.on("conversation:join",id=>s.join("conversation:"+id));s.on("conversation:leave",id=>s.leave("conversation:"+id));
 s.on("typing",({room,type=true})=>s.to(room).emit("typing",{user:{id:uid,name:s.user.name},typing:type}));
 s.on("message:send",async p=>{try{const m=await Message.create({workspace:p.workspaceId||null,channel:p.channelId||null,conversation:p.conversationId||null,sender:s.user._id,text:p.text||"",attachments:p.attachments||[],replyTo:p.replyTo||null});const full=await Message.findById(m._id).populate("sender","name username avatar status");const room=p.channelId?"channel:"+p.channelId:"conversation:"+p.conversationId;io.to(room).emit("message:new",full);if(p.conversationId){const c=await Conversation.findById(p.conversationId);for(const id of c.members.filter(x=>!x.equals(s.user._id))){await Notification.create({user:id,type:"message",title:"New message",text:`${s.user.name} sent you a message`,actor:s.user._id,message:m._id})}}}catch(e){s.emit("socket:error",{message:e.message})}});
 s.on("message:broadcast",p=>{const message=p?.message;if(!message)return;const room=message.channel?"channel:"+message.channel:message.conversation?"conversation:"+message.conversation:null;if(room)io.to(room).emit("message:new",message)});
 s.on("message:reaction",async({messageId,emoji})=>{const m=await Message.findById(messageId);if(!m)return;const i=m.reactions.findIndex(r=>r.user.equals(s.user._id)&&r.emoji===emoji);if(i>=0)m.reactions.splice(i,1);else m.reactions.push({user:s.user._id,emoji});await m.save();const room=m.channel?"channel:"+m.channel:"conversation:"+m.conversation;io.to(room).emit("message:updated",m)});
 s.on("disconnect",async()=>{const set=online.get(uid);if(set){set.delete(s.id);if(!set.size){online.delete(uid);await User.findByIdAndUpdate(uid,{status:"offline",lastSeen:new Date()});io.emit("presence",{userId:uid,status:"offline"})}}});
 });
}
module.exports={setupSocket};
