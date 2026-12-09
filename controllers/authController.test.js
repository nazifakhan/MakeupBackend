const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const {afterEach,mock,test}=require("node:test");
const bcrypt=require("bcryptjs");
const mailer=require("../services/mailer");
const User=require("../models/User");
const {
  registerUser,
  requestPasswordReset,
  verifyPasswordResetCode,
  resetPassword
}=require("./authController");

process.env.JWT_SECRET="password-reset-tests-only";

afterEach(()=>mock.restoreAll());

const response=()=>({
  statusCode:200,
  status(code){this.statusCode=code;return this;},
  json(body){this.body=body;return this;}
});

const queryFor=user=>({select:()=>Promise.resolve(user)});

const codeHash=(email,code)=>crypto.createHmac("sha256",process.env.JWT_SECRET)
  .update(`${email}:${code}`)
  .digest("hex");

test("registration rejects a phone number already used by another account",async()=>{
  let created=false;
  let phoneFilter;
  mock.method(User,"findOne",async filter=>{
    if(filter.email) return null;
    phoneFilter=filter;
    return {_id:"existing-user"};
  });
  mock.method(User,"create",async()=>{created=true;});
  const res=response();

  await registerUser({
    body:{
      name:"New Customer",
      email:"new@example.com",
      password:"valid-password",
      phone:"123-456-7890"
    }
  },res);

  assert.equal(res.statusCode,409);
  assert.equal(res.body.message,"This phone number is already used by another account.");
  assert.equal(created,false);
  assert.ok(new RegExp(phoneFilter.phone.$regex).test("123 456 7890"));
});

test("password reset emails a code while storing only its hash",async()=>{
  let mailedCode;
  let issueUpdate;
  const user={
    _id:"user-1",
    email:"customer@example.com",
    name:"Customer",
  };
  mock.method(User,"findOneAndUpdate",(_filter,update)=>{
    issueUpdate=update;
    Object.assign(user,update.$set);
    return queryFor(user);
  });
  mock.method(mailer,"sendPasswordResetCode",async(_user,code)=>{
    mailedCode=code;
    return true;
  });
  const res=response();

  await requestPasswordReset({body:{email:" CUSTOMER@example.com "}},res);

  assert.equal(res.statusCode,200);
  assert.match(mailedCode,/^\d{6}$/);
  assert.notEqual(issueUpdate.$set.resetCodeHash,mailedCode);
  assert.equal(issueUpdate.$set.resetCodeHash,codeHash(user.email,mailedCode));
  assert.equal(user.resetCodeAttempts,0);
  assert.ok(user.resetCodeExpires>Date.now());
  assert.ok(issueUpdate.$unset.resetPasswordToken);
  assert.ok(issueUpdate.$unset.resetPasswordExpires);
});

test("invalid reset codes count toward the attempt limit",async()=>{
  const user={
    _id:"user-2",
    email:"customer@example.com",
    resetCodeHash:codeHash("customer@example.com","123456"),
    resetCodeExpires:new Date(Date.now()+60_000),
    resetCodeAttempts:0
  };
  let update;
  mock.method(User,"findOne",()=>queryFor(user));
  mock.method(User,"updateOne",async(_filter,changes)=>{update=changes;});
  const res=response();

  await verifyPasswordResetCode({body:{email:"customer@example.com",code:"000000"}},res);

  assert.equal(res.statusCode,400);
  assert.deepEqual(update,{$inc:{resetCodeAttempts:1}});
});

test("verified codes issue a short-lived reset token and password reset consumes it",async()=>{
  const user={
    _id:"user-3",
    email:"customer@example.com",
    resetCodeHash:codeHash("customer@example.com","654321"),
    resetCodeExpires:new Date(Date.now()+60_000),
    resetCodeAttempts:0
  };
  const issuedUser={_id:user._id};
  const updatedUser={_id:user._id};
  const updates=[];
  mock.method(User,"findOne",()=>queryFor(user));
  mock.method(User,"findOneAndUpdate",(_filter,change)=>{
    updates.push(change);
    return updates.length===1?queryFor(issuedUser):updatedUser;
  });
  mock.method(bcrypt,"hash",async()=>"$2b$10$hashed-password");

  const verifyRes=response();
  await verifyPasswordResetCode({body:{email:"customer@example.com",code:"654321"}},verifyRes);

  assert.equal(verifyRes.statusCode,200);
  assert.ok(verifyRes.body.resetToken);
  assert.notEqual(updates[0].$set.resetPasswordToken,verifyRes.body.resetToken);
  assert.deepEqual(updates[0].$unset,{
    resetCodeHash:1,
    resetCodeExpires:1,
    resetCodeAttempts:1
  });

  const resetRes=response();
  await resetPassword({body:{token:verifyRes.body.resetToken,password:"new-password-123"}},resetRes);

  assert.equal(resetRes.statusCode,200);
  assert.equal(updates[1].$set.password,"$2b$10$hashed-password");
  assert.deepEqual(updates[1].$inc,{tokenVersion:1});
  assert.equal(updates[1].$unset.resetPasswordToken,1);
});
