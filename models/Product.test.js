const assert=require("node:assert/strict");
const {test}=require("node:test");
const Product=require("./Product");

test("product shades support an optional image URL",()=>{
  const imagePath=Product.schema.path("shades").schema.path("image");

  assert.ok(imagePath);
  assert.equal(imagePath.options.type,String);
  assert.equal(imagePath.options.trim,true);
});
