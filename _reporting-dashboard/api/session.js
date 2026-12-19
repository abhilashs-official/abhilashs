const {getConfig,sendJson,getSession,publicMember}=require("../server/supabase");

module.exports=async function(req,res){
  if(req.method!=="GET")return sendJson(res,405,{error:"Method not allowed."});
  try{
    const session=await getSession(req,res,getConfig());
    if(!session)return sendJson(res,401,{error:"Sign-in required."});
    return sendJson(res,200,{member:publicMember(session.member)});
  }catch(error){
    return sendJson(res,error.statusCode||500,{error:error.statusCode?error.message:"Session check is temporarily unavailable."});
  }
};
