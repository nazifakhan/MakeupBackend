const User=require("../models/User");
const bcrypt=require("bcryptjs");
const crypto=require("crypto");
const jwt=require("jsonwebtoken");
const mailer=require("../services/mailer");
const {normalizePhone,phoneConflictFilter}=require("../services/contactValidation");

const resetCodeLifetime=10*60*1000;
const resetCodeCooldown=60*1000;
const resetCodeMaxAttempts=5;

const normalizeEmail=value=>typeof value==="string"?value.trim().toLowerCase():"";
const isValidEmail=email=>email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const hashResetCode=(email,code)=>crypto.createHmac("sha256",process.env.JWT_SECRET).update(`${email}:${code}`).digest("hex");
const invalidResetCodeMessage="The verification code is invalid or expired. Request a new code and try again.";

const generateToken=(id,tokenVersion=0,role)=>{
  return jwt.sign(
    {id,tokenVersion},
    process.env.JWT_SECRET,
    role==="admin"?{expiresIn:"7d"}:{}
  );
};

const registerUser=async(req,res)=>{
  try{
    const {name,password}=req.body;
    const email=typeof req.body.email==="string"?req.body.email.trim().toLowerCase():"";
    const phone=typeof req.body.phone==="string"?req.body.phone.trim():"";
    const phoneDigits=normalizePhone(phone);
    if(phone&& (phoneDigits.length<7||phoneDigits.length>15)){
      return res.status(400).json({message:"Enter a phone number with 7 to 15 digits."});
    }

    const existingUser=await User.findOne({email});

    if(existingUser){
      return res.status(409).json({message:"An account already uses this email address."});
    }

    const phoneFilter=phoneConflictFilter(phone);
    if(phoneFilter&&await User.findOne(phoneFilter)){
      return res.status(409).json({message:"This phone number is already used by another account."});
    }

    const hashedPassword=await bcrypt.hash(password,10);

    const user=await User.create({
      name,
      email,
      password:hashedPassword,
      phone:phone||undefined
    });

    const emailSent=await mailer.sendRegistrationConfirmation(user);

    res.status(201).json({
      message:"Registration successful",
      emailSent,
      user:{
        id:user._id,
        name:user.name,
        email:user.email,
        role:user.role
      },
      token:generateToken(user._id,user.tokenVersion,user.role)
    });

  }catch(error){
    if(error.code===11000){
      const field=Object.keys(error.keyPattern||{})[0];
      return res.status(409).json({
        message:field==="phone"
          ?"This phone number is already used by another account."
          :"An account already uses this email address."
      });
    }
    res.status(500).json({
      message:error.message
    });
  }
};

const loginUser=async(req,res)=>{
  try{
    const {email,password}=req.body;

    const user=await User.findOne({email});

    if(!user){
      return res.status(404).json({
        message:"User not found"
      });
    }

    const passwordMatch=await bcrypt.compare(
      password,
      user.password
    );

    if(!passwordMatch){
      return res.status(401).json({
        message:"Invalid password"
      });
    }

    const emailSent=await mailer.sendLoginConfirmation(user);

    res.json({
      message:"Login successful",
      emailSent,
      user:{
        id:user._id,
        name:user.name,
        email:user.email,
        role:user.role
      },
      token:generateToken(user._id,user.tokenVersion,user.role)
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const requestPasswordReset=async(req,res)=>{
  try{
    const email=normalizeEmail(req.body.email);
    if(!isValidEmail(email)){
      return res.status(400).json({message:"Enter a valid email address."});
    }

    if(!process.env.JWT_SECRET){
      return res.status(503).json({message:"Password reset is temporarily unavailable."});
    }

    const message="If an account exists and email delivery is configured, a verification code will be sent. Codes expire in 10 minutes; wait 60 seconds before requesting another.";
    const now=Date.now();
    const code=String(crypto.randomInt(100000,1000000));
    const resetCodeHash=hashResetCode(email,code);
    const user=await User.findOneAndUpdate(
      {
        email,
        $or:[
          {resetCodeRequestedAt:{$exists:false}},
          {resetCodeRequestedAt:{$lte:new Date(now-resetCodeCooldown)}}
        ]
      },
      {
        $set:{
          resetCodeHash,
          resetCodeExpires:new Date(now+resetCodeLifetime),
          resetCodeRequestedAt:new Date(now),
          resetCodeAttempts:0
        },
        $unset:{resetPasswordToken:1,resetPasswordExpires:1}
      },
      {new:true}
    ).select("+resetCodeHash +resetCodeExpires +resetCodeRequestedAt +resetCodeAttempts");
    if(!user) return res.json({message});

    const emailSent=await mailer.sendPasswordResetCode(user,code);
    if(!emailSent){
      await User.updateOne(
        {_id:user._id,resetCodeHash},
        {$unset:{resetCodeHash:1,resetCodeExpires:1,resetCodeRequestedAt:1},$set:{resetCodeAttempts:0}}
      );
    }

    return res.json({message});
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const verifyPasswordResetCode=async(req,res)=>{
  try{
    const email=normalizeEmail(req.body.email);
    const code=typeof req.body.code==="string"?req.body.code.trim():"";
    if(!isValidEmail(email)||!/^\d{6}$/.test(code)){
      return res.status(400).json({message:invalidResetCodeMessage});
    }
    if(!process.env.JWT_SECRET){
      return res.status(503).json({message:"Password reset is temporarily unavailable."});
    }

    const user=await User.findOne({email}).select("+resetCodeHash +resetCodeExpires +resetCodeAttempts");
    const expiresAt=Date.parse(user?.resetCodeExpires);
    if(!user||!user.resetCodeHash||!Number.isFinite(expiresAt)||expiresAt<=Date.now()||user.resetCodeAttempts>=resetCodeMaxAttempts){
      return res.status(400).json({message:invalidResetCodeMessage});
    }

    const submittedHash=hashResetCode(email,code);
    if(!/^[a-f0-9]{64}$/i.test(user.resetCodeHash)){
      return res.status(400).json({message:invalidResetCodeMessage});
    }
    const codeMatches=crypto.timingSafeEqual(
      Buffer.from(user.resetCodeHash,"hex"),
      Buffer.from(submittedHash,"hex")
    );
    if(!codeMatches){
      await User.updateOne(
        {
          _id:user._id,
          resetCodeHash:user.resetCodeHash,
          resetCodeExpires:{$gt:new Date()},
          resetCodeAttempts:{$lt:resetCodeMaxAttempts}
        },
        {$inc:{resetCodeAttempts:1}}
      );
      return res.status(400).json({message:invalidResetCodeMessage});
    }

    const resetToken=crypto.randomBytes(32).toString("hex");
    const resetPasswordToken=crypto.createHash("sha256").update(resetToken).digest("hex");
    const updatedUser=await User.findOneAndUpdate(
      {
        _id:user._id,
        resetCodeHash:user.resetCodeHash,
        resetCodeExpires:{$gt:new Date()},
        resetCodeAttempts:{$lt:resetCodeMaxAttempts}
      },
      {
        $set:{
          resetPasswordToken,
          resetPasswordExpires:new Date(Date.now()+10*60*1000)
        },
        $unset:{
          resetCodeHash:1,
          resetCodeExpires:1,
          resetCodeAttempts:1
        }
      },
      {new:true}
    );
    if(!updatedUser){
      return res.status(400).json({message:invalidResetCodeMessage});
    }

    return res.json({message:"Email verified. You can now choose a new password.",resetToken});
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const resetPassword=async(req,res)=>{
  try{
    const {token,password}=req.body;
    if(typeof token!=="string"||!token||typeof password!=="string"||password.length<8||password.length>128){
      return res.status(400).json({message:"A valid email verification and a password between 8 and 128 characters are required."});
    }

    const resetPasswordToken=crypto.createHash("sha256").update(token).digest("hex");
    const pendingReset=await User.findOne({
      resetPasswordToken,
      resetPasswordExpires:{$gt:new Date()}
    }).select("+resetPasswordToken +resetPasswordExpires");
    if(!pendingReset){
      return res.status(400).json({message:"Your verification has expired. Request a new code and try again."});
    }

    const hashedPassword=await bcrypt.hash(password,10);
    const user=await User.findOneAndUpdate(
      {
        _id:pendingReset._id,
        resetPasswordToken,
        resetPasswordExpires:{$gt:new Date()}
      },
      {
        $set:{password:hashedPassword},
        $unset:{
          resetPasswordToken:1,
          resetPasswordExpires:1,
          resetCodeHash:1,
          resetCodeExpires:1,
          resetCodeAttempts:1
        },
        $inc:{tokenVersion:1}
      },
      {new:true}
    );
    if(!user){
      return res.status(400).json({message:"Your verification has expired. Request a new code and try again."});
    }

    return res.json({message:"Password updated. You can now sign in with your new password."});
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

module.exports={
  registerUser,
  loginUser,
  requestPasswordReset,
  verifyPasswordResetCode,
  resetPassword
};