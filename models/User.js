const mongoose=require("mongoose");

const userSchema=new mongoose.Schema({
  name:{
    type:String,
    required:true,
    trim:true
  },

  email:{
    type:String,
    required:true,
    unique:true,
    lowercase:true,
    trim:true
  },

  password:{
    type:String,
    required:true
  },

  resetPasswordToken:{
    type:String,
    select:false
  },

  resetPasswordExpires:{
    type:Date,
    select:false
  },

  resetCodeHash:{
    type:String,
    select:false
  },

  resetCodeExpires:{
    type:Date,
    select:false
  },

  resetCodeRequestedAt:{
    type:Date,
    select:false
  },

  resetCodeAttempts:{
    type:Number,
    default:0,
    select:false
  },

  tokenVersion:{
    type:Number,
    default:0
  },

  phone:{
    type:String
  },

  role:{
    type:String,
    enum:["user","admin"],
    default:"user"
  },

  addresses:[
    {
      name:String,
      phone:String,
      street:String,
      city:String,
      state:String,
      pincode:String,
      isDefault:{
        type:Boolean,
        default:false
      }
    }
  ]

},{timestamps:true});

module.exports=mongoose.model("User",userSchema);