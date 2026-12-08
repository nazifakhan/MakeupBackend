const assert=require("node:assert/strict");
const {afterEach,test}=require("node:test");
const {chat,AI_FALLBACK_REPLY}=require("./assistantController");

const originalApiKey=process.env.OPENAI_API_KEY;

afterEach(()=>{
  if(originalApiKey===undefined){
    delete process.env.OPENAI_API_KEY;
  }else{
    process.env.OPENAI_API_KEY=originalApiKey;
  }
});

test("chat returns a predefined response when the AI provider is not configured",async()=>{
  delete process.env.OPENAI_API_KEY;
  const res={
    statusCode:200,
    status(code){this.statusCode=code;return this;},
    json(body){this.body=body;return this;}
  };

  await chat({body:{message:"Can you help me choose makeup?"}},res);

  assert.equal(res.statusCode,200);
  assert.equal(res.body.reply,AI_FALLBACK_REPLY);
  assert.equal(res.body.fallback,true);
});
