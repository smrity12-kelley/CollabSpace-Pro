const router=require("express").Router(),multer=require("multer"),path=require("path"),fs=require("fs"),protect=require("../middleware/auth");
const dir=path.join(__dirname,"../uploads");if(!fs.existsSync(dir))fs.mkdirSync(dir,{recursive:true});
const storage=multer.diskStorage({destination:dir,filename:(req,file,cb)=>cb(null,Date.now()+"-"+Math.round(Math.random()*1e9)+path.extname(file.originalname))});
const upload=multer({storage,limits:{fileSize:10*1024*1024},fileFilter:(req,file,cb)=>{const ok=/^(image\/|application\/pdf|text\/plain|application\/zip|application\/msword|application\/vnd.openxmlformats-officedocument)/.test(file.mimetype);cb(ok?null:new Error("Unsupported file type"),ok)}});
router.post("/",protect,upload.single("file"),(req,res)=>res.json({success:true,file:{url:`${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`,name:req.file.originalname,type:req.file.mimetype,size:req.file.size}}));
module.exports=router;
