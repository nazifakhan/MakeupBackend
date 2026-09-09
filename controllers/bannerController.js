const Banner=require("../models/Banner");

const createBanner=async(req,res)=>{
  try{
    const banner=await Banner.create(req.body);

    res.status(201).json({
      message:"Banner created successfully",
      banner
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getBanners=async(req,res)=>{
  try{
    const banners=await Banner.find();

    res.json(banners);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const updateBanner=async(req,res)=>{
  try{
    const banner=await Banner.findByIdAndUpdate(
      req.params.id,
      req.body,
      {new:true}
    );

    if(!banner){
      return res.status(404).json({
        message:"Banner not found"
      });
    }

    res.json({
      message:"Banner updated successfully",
      banner
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const deleteBanner=async(req,res)=>{
  try{
    const banner=await Banner.findByIdAndDelete(req.params.id);

    if(!banner){
      return res.status(404).json({
        message:"Banner not found"
      });
    }

    res.json({
      message:"Banner deleted successfully"
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  createBanner,
  getBanners,
  updateBanner,
  deleteBanner
};