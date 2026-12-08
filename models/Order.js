const mongoose=require("mongoose");

const orderSchema=new mongoose.Schema({
  user:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"User",
    required:false
  },

  items:[
    {
      product:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Product",
        required:true
      },

      name:{
        type:String,
        required:true
      },

      quantity:{
        type:Number,
        required:true
      },

      price:{
        type:Number,
        required:true
      },

      shade:{
        type:String
      }
    }
  ],

  shippingAddress:{
    name:String,
    phone:String,
    street:String,
    city:String,
    state:String,
    pincode:String
  },

  subtotal:{
    type:Number,
    required:true
  },

  shippingCharge:{
    type:Number,
    default:0
  },

  discount:{
    type:Number,
    default:0
  },

  totalAmount:{
    type:Number,
    required:true
  },

  couponCode:{
    type:String
  },

  paymentStatus:{
    type:String,
    enum:["pending","paid","failed","refunded"],
    default:"pending"
  },

  confirmationEmailStatus:{
    type:String,
    enum:["pending","sending","sent","failed"],
    default:"pending"
  },

  confirmationEmailSentAt:{
    type:Date
  },

  confirmationEmailSendingAt:{
    type:Date
  },

  confirmedAt:{
    type:Date
  },

  cancelledAt:{
    type:Date
  },

  orderStatus:{
    type:String,
    enum:[
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled"
    ],
    default:"pending"
  }

},{timestamps:true});

module.exports=mongoose.model("Order",orderSchema);