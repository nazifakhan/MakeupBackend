const Product=require("../models/Product");

const AI_FALLBACK_REPLY="I can help with Glamora products, shopping, orders and account questions. Try asking about a product or browsing our catalog.";

const chat=async(req,res)=>{
  try{
    const message=typeof req.body.message==="string"?req.body.message.trim():"";
    if(!message||message.length>1000){
      return res.status(400).json({message:"Enter a question of 1,000 characters or fewer"});
    }
    if(!process.env.OPENAI_API_KEY){
      return res.json({reply:AI_FALLBACK_REPLY,fallback:true});
    }

    const history=Array.isArray(req.body.history)
      ?req.body.history
        .filter(item=>["user","assistant"].includes(item?.role)&&typeof item.content==="string")
        .slice(-8)
        .map(item=>({role:item.role,content:item.content.slice(0,1000)}))
      :[];

    const products=await Product.find({status:true})
      .populate("category","name")
      .populate("brand","name")
      .select("name description price discountPrice category brand skinType ingredients stock images")
      .limit(50)
      .lean();

    const catalog=products.map(product=>({
      id:product._id,
      name:product.name,
      brand:product.brand?.name,
      category:product.category?.name,
      price:product.price,
      salePrice:product.discountPrice,
      stock:product.stock,
      image:product.images?.find(Boolean),
      skinType:product.skinType,
      ingredients:product.ingredients,
      description:product.description?.slice(0,180)
    }));

    const response=await fetch("https://api.openai.com/v1/chat/completions",{
      method:"POST",
      headers:{
        "Content-Type":"application/json",
        Authorization:`Bearer ${process.env.OPENAI_API_KEY}`
      },
      body:JSON.stringify({
        model:process.env.OPENAI_MODEL||"gpt-4o-mini",
        messages:[
          {
            role:"system",
            content:`You are Glamora's makeup and skincare shopping assistant. Answer clearly and kindly. Use this live product catalog when discussing store inventory; never invent products, prices, sale prices or stock. If a product is not listed, say you cannot confirm availability. Distinguish price from salePrice and quote only fields present. Do not diagnose skin conditions; recommend checking ingredients and consulting a qualified professional for medical concerns. Live catalog: ${JSON.stringify(catalog)}`
          },
          ...history,
          ...(history.length&&history[history.length-1].role==="user"?[]:[{role:"user",content:message}])
        ],
        max_tokens:350,
        temperature:0.6
      }),
      signal:AbortSignal.timeout(15000)
    });

    const result=await response.json();
    if(!response.ok){
      console.error("AI assistant provider request failed:",result.error?.message||response.status);
      return res.json({reply:AI_FALLBACK_REPLY,fallback:true});
    }

    const reply=result.choices?.[0]?.message?.content?.trim();
    if(!reply){
      return res.json({reply:AI_FALLBACK_REPLY,fallback:true});
    }
    res.json({reply});
  }catch(error){
    console.error("AI assistant request failed:",error.message);
    res.json({reply:AI_FALLBACK_REPLY,fallback:true});
  }
};

module.exports={chat,AI_FALLBACK_REPLY};
