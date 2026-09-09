const mongoose=require("mongoose");

const categorySchema=new mongoose.Schema({
  name:{
    type:String,
    required:true,
    unique:true,
    trim:true
  },

  slug:{
    type:String,
    unique:true,
    trim:true
  },

  image:{
    type:String
  },

  description:{
    type:String
  },

  status:{
    type:Boolean,
    default:true
  }

},{timestamps:true});

module.exports=mongoose.model("Category",categorySchema);