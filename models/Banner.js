const mongoose=require("mongoose");

const bannerSchema=new mongoose.Schema({
  title:{
    type:String,
    required:true
  },

  subtitle:{
    type:String
  },

  image:{
    type:String,
    required:true
  },

  buttonText:{
    type:String,
    default:"Shop Now"
  },

  buttonLink:{
    type:String
  },

  discount:{
    type:String
  },

  status:{
    type:Boolean,
    default:true
  },

  startDate:{
    type:Date
  },

  endDate:{
    type:Date
  }

},{timestamps:true});

module.exports=mongoose.model("Banner",bannerSchema);