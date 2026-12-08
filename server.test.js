const assert=require("node:assert/strict");
const {after, before, test}=require("node:test");
process.env.MONGO_URI="";
const app=require("./server");

let server;
let baseUrl;

before(()=>{
  server=app.listen(0);
  const {port}=server.address();
  baseUrl=`http://127.0.0.1:${port}`;
});

after(()=>new Promise((resolve,reject)=>{
  server.close((error)=>{
    if(error) reject(error);
    else resolve();
  });
}));

test("root health route responds without a database connection",async()=>{
  const response=await fetch(baseUrl);
  assert.equal(response.status,200);
  assert.equal(await response.text(),"Glamora API is running");
});

test("API routes return a clear service error when MongoDB is not configured",async()=>{
  const response=await fetch(`${baseUrl}/api/products`);
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{
    message:"The API is unavailable. Check the backend database configuration."
  });
});
