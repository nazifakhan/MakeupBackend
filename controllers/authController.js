const User=require("../models/User");
const bcrypt=require("bcryptjs");
const crypto=require("crypto");
const jwt=require("jsonwebtoken");
const {sendRegistrationConfirmation,sendLoginConfirmation,sendPasswordResetEmail}=require("../services/mailer");

const generateToken=(id,tokenVersion=0,role)=>{
  return jwt.sign(
    {id,tokenVersion},
    process.env.JWT_SECRET,
    role==="admin"?{expiresIn:"7d"}:{}
  );
};

const registerUser=async(req,res)=>{
  try{
    const {name,email,password,phone}=req.body;

    const existingUser=await User.findOne({email});

    if(existingUser){
      return res.status(400).json({
        message:"User already exists"
      });
    }

    const hashedPassword=await bcrypt.hash(password,10);

    const user=await User.create({
      name,
      email,
      password:hashedPassword,
      phone
    });

    const emailSent=await sendRegistrationConfirmation(user);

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

    const emailSent=await sendLoginConfirmation(user);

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
    const email=String(req.body.email||"").trim().toLowerCase();
    const user=await User.findOne({email});

    if(user){
      const resetToken=crypto.randomBytes(32).toString("hex");
      user.resetPasswordToken=crypto.createHash("sha256").update(resetToken).digest("hex");
      user.resetPasswordExpires=Date.now()+60*60*1000;
      await user.save();

      const emailSent=await sendPasswordResetEmail(user,resetToken);
      if(!emailSent){
        user.resetPasswordToken=undefined;
        user.resetPasswordExpires=undefined;
        await user.save();
      }
    }

    res.json({
      message:"If an account exists for that email address and email delivery is configured, password reset instructions will arrive shortly."
    });
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const resetPassword=async(req,res)=>{
  try{
    const {token,password}=req.body;
    if(typeof token!=="string"||!token||typeof password!=="string"||password.length<8){
      return res.status(400).json({message:"A valid reset link and a password of at least 8 characters are required."});
    }

    const resetPasswordToken=crypto.createHash("sha256").update(token).digest("hex");
    const user=await User.findOne({
      resetPasswordToken,
      resetPasswordExpires:{$gt:Date.now()}
    }).select("+resetPasswordToken +resetPasswordExpires");

    if(!user){
      return res.status(400).json({message:"This password reset link is invalid or has expired. Request a new one and try again."});
    }

    user.password=await bcrypt.hash(password,10);
    user.resetPasswordToken=undefined;
    user.resetPasswordExpires=undefined;
    user.tokenVersion=(user.tokenVersion||0)+1;
    await user.save();

    res.json({message:"Password updated. You can now sign in with your new password."});
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

module.exports={
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword
};