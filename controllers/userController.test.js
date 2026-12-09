const assert=require("node:assert/strict");
const {afterEach,mock,test}=require("node:test");
const User=require("../models/User");
const {updateMyProfile}=require("./userController");

afterEach(()=>mock.restoreAll());

test("profile updates reject a phone number already assigned to another user",async()=>{
  let saved=false;
  mock.method(User,"findOne",async()=>({_id:"other-user"}));
  const req={
    body:{name:"Customer",phone:"123-456-7890"},
    user:{
      _id:"current-user",
      name:"Old Name",
      phone:"9999999999",
      save:async()=>{saved=true;}
    }
  };
  const res={
    statusCode:200,
    status(code){this.statusCode=code;return this;},
    json(body){this.body=body;return this;}
  };

  await updateMyProfile(req,res);

  assert.equal(res.statusCode,409);
  assert.equal(res.body.message,"This phone number is already used by another account.");
  assert.equal(saved,false);
});
