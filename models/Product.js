const mongoose=require("mongoose");

const productSchema=new mongoose.Schema({
  name:{
    type:String,
    required:true,
    trim:true
  },

  description:{
    type:String,
    required:true
  },

  category:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"Category",
    required:true
  },

  brand:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"Brand",
    required:true
  },

  price:{
    type:Number,
    required:true
  },

  discountPrice:{
    type:Number
  },

  discountPercentage:{
    type:Number,
    default:0
  },

  stock:{
    type:Number,
    required:true,
    default:0
  },

  images:[
    {
      type:String
    }
  ],

  shades:[
    {
      name:{
        type:String
      },

      hexCode:{
        type:String
      },

      price:{
        type:Number,
        min:0
      },

      stock:{
        type:Number,
        default:0
      },

      image:{
        type:String,
        trim:true
      }
    }
  ],

  ingredients:[
    {
      type:String
    }
  ],

  skinType:[
    {
      type:String
    }
  ],

  rating:{
    type:Number,
    default:0
  },

  totalReviews:{
    type:Number,
    default:0
  },

  status:{
    type:Boolean,
    default:true
  }

},{timestamps:true});

module.exports=mongoose.model("Product",productSchema);