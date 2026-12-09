const bcrypt=require("bcryptjs");
const User=require("../models/User");

const ensureAdminUser=async()=>{
  const email=process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password=process.env.ADMIN_PASSWORD;

  if(!email && !password){
    return;
  }

  if(!email || !password){
    throw new Error("Both ADMIN_EMAIL and ADMIN_PASSWORD must be configured together");
  }

  if(password.length<8){
    throw new Error("ADMIN_PASSWORD must contain at least 8 characters");
  }

  let admin=await User.findOne({email});
  const hashedPassword=await bcrypt.hash(password,10);

  if(admin){
    const passwordIsHashed=/^\$2[aby]\$\d{2}\$/.test(admin.password);
    const passwordMatches=passwordIsHashed&&await bcrypt.compare(password,admin.password);
    const syncPassword=process.env.SYNC_ADMIN_PASSWORD==="true";
    if(admin.role!=="admin" || !passwordIsHashed || (syncPassword&&!passwordMatches)){
      admin.role="admin";
      if(!passwordIsHashed||syncPassword) admin.password=hashedPassword;
      await admin.save();
    }
  }else{
    admin=await User.create({
      name:"Store Admin",
      email,
      password:hashedPassword,
      role:"admin"
    });
  }

  console.log(`Admin account ${admin.email} is ready`);
};

module.exports=ensureAdminUser;
