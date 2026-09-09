const Wishlist=require("../models/Wishlist");

const getWishlist=async(req,res)=>{
  try{
    const wishlist=await Wishlist.findOne({
      user:req.user.id
    }).populate("products");

    if(!wishlist){
      return res.json({
        products:[]
      });
    }

    res.json(wishlist);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const addToWishlist=async(req,res)=>{
  try{
    const {productId}=req.body;

    let wishlist=await Wishlist.findOne({
      user:req.user.id
    });

    if(!wishlist){
      wishlist=await Wishlist.create({
        user:req.user.id,
        products:[productId]
      });
    }else{
      const exists=wishlist.products.includes(productId);

      if(exists){
        return res.status(400).json({
          message:"Product already in wishlist"
        });
      }

      wishlist.products.push(productId);
      await wishlist.save();
    }

    res.json({
      message:"Product added to wishlist",
      wishlist
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const removeFromWishlist=async(req,res)=>{
  try{
    const wishlist=await Wishlist.findOne({
      user:req.user.id
    });

    if(!wishlist){
      return res.status(404).json({
        message:"Wishlist not found"
      });
    }

    wishlist.products=wishlist.products.filter(
      product=>product.toString()!==req.params.productId
    );

    await wishlist.save();

    res.json({
      message:"Product removed from wishlist",
      wishlist
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  getWishlist,
  addToWishlist,
  removeFromWishlist
};