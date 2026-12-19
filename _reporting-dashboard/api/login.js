const {
  getConfig,sendJson,parseBody,isSameOrigin,setSessionCookies,supabaseJson,getMember,publicMember
}=require("../server/supabase");

module.exports=async function(req,res){
  if(req.method!=="POST")return sendJson(res,405,{error:"Method not allowed."});
  if(!isSameOrigin(req))return sendJson(res,403,{error:"Request origin was not accepted."});

  try{
    const config=getConfig();
    const body=parseBody(req);
    if(typeof body.email!=="string"||typeof body.password!=="string"||!body.email||!body.password){
      return sendJson(res,400,{error:"Enter your invited email and password."});
    }
    const result=await supabaseJson(config.url+"/auth/v1/token?grant_type=password",{
      method:"POST",
      headers:{apikey:config.anonKey,"Content-Type":"application/json"},
      body:JSON.stringify({email:body.email,password:body.password})
    });
    if(!result.response.ok||!result.body||!result.body.access_token||!result.body.refresh_token||!result.body.user||!result.body.user.id){
      return sendJson(res,401,{error:"Sign-in failed. Check your credentials or ask the manager for an invitation."});
    }
    const member=await getMember(config,result.body.user.id);
    if(!member||!member.is_active)return sendJson(res,403,{error:"This account is not an active team account."});
    setSessionCookies(res,result.body);
    return sendJson(res,200,{member:publicMember(member)});
  }catch(error){
    return sendJson(res,error.statusCode||500,{error:error.statusCode?error.message:"Sign-in is temporarily unavailable."});
  }
};
