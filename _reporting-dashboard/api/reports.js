const {
  getConfig,sendJson,getSession,supabaseJson
}=require("../server/supabase");

module.exports=async function(req,res){
  if(req.method!=="GET")return sendJson(res,405,{error:"Method not allowed."});
  try{
    const config=getConfig();
    const session=await getSession(req,res,config);
    if(!session)return sendJson(res,401,{error:"Sign-in required."});

    const period=String(req.query.period||"");
    if(period!=="all-time"&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)){
      return sendJson(res,400,{error:"Choose a valid reporting month."});
    }
    const query=new URLSearchParams({
      select:"report_month,live_customers,monthly_collection,all_time_collection,team_members!inner(id,display_name,role,is_active)",
      "team_members.is_active":"eq.true",
      order:"report_month.desc"
    });
    if(period!=="all-time")query.set("report_month","eq."+period+"-01");
    const result=await supabaseJson(config.url+"/rest/v1/performance_reports?"+query.toString(),{
      headers:{
        apikey:config.anonKey,
        Authorization:"Bearer "+session.accessToken
      }
    });
    if(!result.response.ok||!Array.isArray(result.body))return sendJson(res,502,{error:"Unable to retrieve the report data."});

    let records=result.body;
    if(records.some(function(record){return !record.team_members||!record.team_members.id})){
      return sendJson(res,502,{error:"The report contains an unmapped team member."});
    }
    if(period==="all-time"){
      const latestByMember=new Map();
      records.forEach(function(record){
        const member=record.team_members;
        if(member&&member.id&&!latestByMember.has(member.id))latestByMember.set(member.id,record);
      });
      records=Array.from(latestByMember.values());
    }
    const rows=records.map(function(record){
      return {
        display_name:record.team_members.display_name,
        role:record.team_members.role,
        report_month:record.report_month,
        live_customers:Number(record.live_customers),
        monthly_collection:Number(record.monthly_collection),
        all_time_collection:Number(record.all_time_collection)
      };
    });
    return sendJson(res,200,{rows:rows});
  }catch(error){
    return sendJson(res,error.statusCode||500,{error:error.statusCode?error.message:"Report data is temporarily unavailable."});
  }
};
