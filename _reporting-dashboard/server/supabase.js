function getConfig(){
  const config={
    url:process.env.SUPABASE_URL,
    anonKey:process.env.SUPABASE_ANON_KEY,
    serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY
  };
  if(!config.url||!config.anonKey||!config.serviceKey){
    const error=new Error("The private dashboard is not configured yet.");
    error.statusCode=503;
    throw error;
  }
  config.url=config.url.replace(/\/+$/,"");
  return config;
}

function sendJson(res,status,body){
  res.statusCode=status;
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","no-store");
  res.end(JSON.stringify(body));
}

function parseBody(req){
  if(req.body&&typeof req.body==="object")return req.body;
  if(typeof req.body==="string"){
    try{return JSON.parse(req.body)}catch(error){
      const invalid=new Error("Request body must be valid JSON.");
      invalid.statusCode=400;
      throw invalid;
    }
  }
  return {};
}

function isSameOrigin(req){
  const origin=req.headers.origin;
  const host=req.headers.host;
  if(!origin||!host)return false;
  try{return new URL(origin).host.toLowerCase()===String(host).toLowerCase()}catch(error){return false}
}

function getCookies(req){
  return String(req.headers.cookie||"").split(";").reduce((cookies,pair)=>{
    const separator=pair.indexOf("=");
    if(separator<0)return cookies;
    const name=pair.slice(0,separator).trim();
    try{cookies[name]=decodeURIComponent(pair.slice(separator+1).trim())}catch(error){}
    return cookies;
  },{});
}

function cookie(name,value,path,maxAge){
  return name+"="+encodeURIComponent(value)+"; Path="+path+"; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;
}

function setSessionCookies(res,session){
  res.setHeader("Set-Cookie",[
    cookie("team_access",session.access_token,"/api",Number(session.expires_in)||3600),
    cookie("team_refresh",session.refresh_token,"/api",60*60*24*30)
  ]);
}

function clearSessionCookies(res){
  res.setHeader("Set-Cookie",[
    "team_access=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
    "team_refresh=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0"
  ]);
}

async function supabaseJson(url,options){
  const response=await fetch(url,options);
  let body=null;
  try{body=await response.json()}catch(error){}
  return {response,body};
}

async function getMember(config,userId){
  const url=config.url+"/rest/v1/team_members?select=id,display_name,role,is_active,can_import&auth_user_id=eq."+encodeURIComponent(userId)+"&limit=1";
  const result=await supabaseJson(url,{
    headers:{
      apikey:config.serviceKey,
      Authorization:"Bearer "+config.serviceKey
    }
  });
  if(!result.response.ok)throw new Error("Unable to verify team access.");
  return Array.isArray(result.body)?result.body[0]||null:null;
}

async function getSession(req,res,config){
  const cookies=getCookies(req);
  let accessToken=cookies.team_access;
  let refreshToken=cookies.team_refresh;
  let user=null;

  if(accessToken){
    const result=await supabaseJson(config.url+"/auth/v1/user",{
      headers:{apikey:config.anonKey,Authorization:"Bearer "+accessToken}
    });
    if(result.response.ok)user=result.body;
    else if(result.response.status>=500)throw new Error("Authentication service is unavailable.");
  }

  if(!user&&refreshToken){
    const result=await supabaseJson(config.url+"/auth/v1/token?grant_type=refresh_token",{
      method:"POST",
      headers:{apikey:config.anonKey,"Content-Type":"application/json"},
      body:JSON.stringify({refresh_token:refreshToken})
    });
    if(result.response.status>=500)throw new Error("Authentication service is unavailable.");
    if(result.response.ok&&result.body&&result.body.access_token&&result.body.refresh_token&&result.body.user&&result.body.user.id){
      accessToken=result.body.access_token;
      refreshToken=result.body.refresh_token;
      user=result.body.user;
      setSessionCookies(res,result.body);
    }else{
      clearSessionCookies(res);
    }
  }

  if(!user)return null;
  const member=await getMember(config,user.id);
  if(!member||!member.is_active){
    clearSessionCookies(res);
    return null;
  }
  return {accessToken:accessToken,user:user,member:member};
}

function publicMember(member){
  return {
    display_name:member.display_name,
    role:member.role,
    can_import:Boolean(member.can_import)
  };
}

module.exports={
  getConfig:getConfig,
  sendJson:sendJson,
  parseBody:parseBody,
  isSameOrigin:isSameOrigin,
  getCookies:getCookies,
  setSessionCookies:setSessionCookies,
  clearSessionCookies:clearSessionCookies,
  supabaseJson:supabaseJson,
  getMember:getMember,
  getSession:getSession,
  publicMember:publicMember
};
