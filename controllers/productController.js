const Product=require("../models/Product");

const createProduct=async(req,res)=>{
  try{
    const product=await Product.create(req.body);

    res.status(201).json({
      message:"Product created successfully",
      product
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getProducts=async(req,res)=>{
  try{
    const products=await Product.find()
      .populate("category","name")
      .populate("brand","name");

    res.json(products);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getProductById=async(req,res)=>{
  try{
    const product=await Product.findById(req.params.id)
      .populate("category","name")
      .populate("brand","name");

    if(!product){
      return res.status(404).json({
        message:"Product not found"
      });
    }

    res.json(product);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const updateProduct=async(req,res)=>{
  try{
    const product=await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      {new:true}
    );

    if(!product){
      return res.status(404).json({
        message:"Product not found"
      });
    }

    res.json({
      message:"Product updated successfully",
      product
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const deleteProduct=async(req,res)=>{
  try{
    const product=await Product.findByIdAndDelete(req.params.id);

    if(!product){
      return res.status(404).json({
        message:"Product not found"
      });
    }

    res.json({
      message:"Product deleted successfully"
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct
};