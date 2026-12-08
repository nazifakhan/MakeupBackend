const Cart=require("../models/Cart");
const Product=require("../models/Product");

const getCart=async(req,res)=>{
  try{
    const cart=await Cart.findOne({
      user:req.user.id
    }).populate("items.product");

    if(!cart){
      return res.json({
        items:[],
        totalAmount:0
      });
    }

    res.json(cart);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const addToCart=async(req,res)=>{
  try{
    const {productId,quantity,shade}=req.body;

    const product=await Product.findById(productId);

    if(!product){
      return res.status(404).json({
        message:"Product not found"
      });
    }

    const shadeOption=shade
      ? product.shades.find(option=>option.name===shade)
      : null;

    if(shade && !shadeOption){
      return res.status(400).json({
        message:"Selected color option is unavailable"
      });
    }

    let cart=await Cart.findOne({
      user:req.user.id
    });

    if(!cart){
      cart=await Cart.create({
        user:req.user.id,
        items:[],
        totalAmount:0
      });
    }

    const existingItem=cart.items.find(
      item=>
        item.product.toString()===productId &&
        item.shade===shade
    );

    if(existingItem){
      existingItem.quantity+=quantity;
    }else{
      cart.items.push({
        product:productId,
        quantity,
        price:shadeOption?.price??product.discountPrice??product.price,
        shade
      });
    }

    cart.totalAmount=cart.items.reduce(
      (total,item)=>total+(item.price*item.quantity),
      0
    );

    await cart.save();

    res.json({
      message:"Product added to cart",
      cart
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const updateCartItem=async(req,res)=>{
  try{
    const {quantity}=req.body;

    const cart=await Cart.findOne({
      user:req.user.id
    });

    if(!cart){
      return res.status(404).json({
        message:"Cart not found"
      });
    }

    const item=cart.items.id(req.params.itemId);

    if(!item){
      return res.status(404).json({
        message:"Cart item not found"
      });
    }

    item.quantity=quantity;

    cart.totalAmount=cart.items.reduce(
      (total,item)=>total+(item.price*item.quantity),
      0
    );

    await cart.save();

    res.json({
      message:"Cart updated",
      cart
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const removeFromCart=async(req,res)=>{
  try{
    const cart=await Cart.findOne({
      user:req.user.id
    });

    if(!cart){
      return res.status(404).json({
        message:"Cart not found"
      });
    }

    cart.items=cart.items.filter(
      item=>item._id.toString()!==req.params.itemId
    );

    cart.totalAmount=cart.items.reduce(
      (total,item)=>total+(item.price*item.quantity),
      0
    );

    await cart.save();

    res.json({
      message:"Product removed from cart",
      cart
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart
};