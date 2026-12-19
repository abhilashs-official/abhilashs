const {
  getConfig,sendJson,isSameOrigin,getCookies,clearSessionCookies,supabaseJson
}=require("../server/supabase");

module.exports=async function(req,res){
  if(req.method!=="POST")return sendJson(res,405,{error:"Method not allowed."});
  if(!isSameOrigin(req))return sendJson(res,403,{error:"Request origin was not accepted."});
  try{
    const config=getConfig();
    const accessToken=getCookies(req).team_access;
    if(accessToken){
      const result=await supabaseJson(config.url+"/auth/v1/logout",{
        method:"POST",
        headers:{apikey:config.anonKey,Authorization:"Bearer "+accessToken}
      });
      if(!result.response.ok&&result.response.status!==401){
        clearSessionCookies(res);
        return sendJson(res,502,{error:"The server could not revoke the session."});
      }
    }
    clearSessionCookies(res);
    return sendJson(res,200,{ok:true});
  }catch(error){
    clearSessionCookies(res);
    return sendJson(res,error.statusCode||502,{error:error.statusCode?error.message:"The server could not revoke the session."});
  }
};
