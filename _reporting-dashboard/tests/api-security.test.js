const test=require("node:test");
const assert=require("node:assert/strict");
const {isSameOrigin,parseBody,getCookies,setSessionCookies}=require("../server/supabase");
const login=require("../api/login");
const reports=require("../api/reports");

function responseStub(){
  return {
    headers:{},
    statusCode:0,
    setHeader(name,value){this.headers[name]=value},
    end(body){this.body=body}
  };
}

test("rejects cross-origin and missing-origin state-changing requests",function(){
  assert.equal(isSameOrigin({headers:{origin:"https://evil.example",host:"reports.example"}}),false);
  assert.equal(isSameOrigin({headers:{host:"reports.example"}}),false);
  assert.equal(isSameOrigin({headers:{origin:"https://reports.example",host:"reports.example"}}),true);
});

test("refuses login requests from a different origin before calling Supabase",async function(){
  const res=responseStub();
  await login({method:"POST",headers:{origin:"https://evil.example",host:"reports.example"},body:{}},res);
  assert.equal(res.statusCode,403);
  assert.match(res.body,/origin/i);
});

test("parses HttpOnly session cookie pairs",function(){
  const cookies=getCookies({headers:{cookie:"team_access=abc.def; team_refresh=refresh%2Fvalue"}});
  assert.equal(cookies.team_access,"abc.def");
  assert.equal(cookies.team_refresh,"refresh/value");
});

test("stores Supabase tokens only in secure HttpOnly API cookies",function(){
  const res=responseStub();
  setSessionCookies(res,{access_token:"access",refresh_token:"refresh",expires_in:3600});
  assert.equal(res.headers["Set-Cookie"].length,2);
  assert.match(res.headers["Set-Cookie"][0],/HttpOnly; Secure; SameSite=Lax/);
  assert.match(res.headers["Set-Cookie"][0],/Path=\/api/);
});

test("rejects malformed JSON request bodies with a client error",function(){
  assert.throws(function(){parseBody({body:"{"})},function(error){
    return error.statusCode===400;
  });
});

test("report API fails closed until Supabase is configured",async function(){
  const keys=["SUPABASE_URL","SUPABASE_ANON_KEY","SUPABASE_SERVICE_ROLE_KEY"];
  const previous=keys.map(function(key){return process.env[key]});
  keys.forEach(function(key){delete process.env[key]});
  try{
    const res=responseStub();
    await reports({method:"GET",query:{period:"all-time"},headers:{}},res);
    assert.equal(res.statusCode,503);
    assert.match(res.body,/not configured/i);
  }finally{
    keys.forEach(function(key,index){
      if(previous[index]===undefined)delete process.env[key];
      else process.env[key]=previous[index];
    });
  }
});
