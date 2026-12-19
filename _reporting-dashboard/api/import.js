const {parseCsv,validateRows}=require("../lib/csv");
const {
  getConfig,sendJson,parseBody,isSameOrigin,getSession,supabaseJson
}=require("../server/supabase");

module.exports=async function(req,res){
  if(req.method!=="POST")return sendJson(res,405,{error:"Method not allowed."});
  if(!isSameOrigin(req))return sendJson(res,403,{error:"Request origin was not accepted."});
  if(Number(req.headers["content-length"]||0)>1500000)return sendJson(res,413,{error:"The CSV upload is too large."});
  try{
    const config=getConfig();
    const session=await getSession(req,res,config);
    if(!session)return sendJson(res,401,{error:"Sign-in required."});
    if(!session.member.can_import)return sendJson(res,403,{error:"Only an authorized report manager can import files."});

    const body=parseBody(req);
    if(typeof body.csv!=="string")return sendJson(res,400,{error:"Upload a CSV report."});
    let rows;
    try{rows=validateRows(parseCsv(body.csv))}catch(error){return sendJson(res,400,{error:error.message})}
    if(rows.length>5000)return sendJson(res,413,{error:"A report may contain no more than 5,000 rows."});

    const keys=new Set();
    for(let index=0;index<rows.length;index++){
      const row=rows[index];
      const key=row.member_code+"|"+row.report_month;
      if(keys.has(key))return sendJson(res,400,{error:"CSV row "+(index+2)+" repeats a member and report month."});
      keys.add(key);
    }

    const codes=Array.from(new Set(rows.map(function(row){return row.member_code})));
    const memberQuery=new URLSearchParams({
      select:"id,member_code,is_active",
      member_code:"in.("+codes.map(function(code){return '"'+code+'"'}).join(",")+")"
    });
    const membersResult=await supabaseJson(config.url+"/rest/v1/team_members?"+memberQuery.toString(),{
      headers:{
        apikey:config.serviceKey,
        Authorization:"Bearer "+config.serviceKey
      }
    });
    if(!membersResult.response.ok||!Array.isArray(membersResult.body)){
      return sendJson(res,502,{error:"Unable to verify team members in the report."});
    }
    const members=new Map(membersResult.body.map(function(member){return [member.member_code,member]}));
    const unknown=rows.find(function(row){return !members.has(row.member_code)||!members.get(row.member_code).is_active});
    if(unknown)return sendJson(res,400,{error:"Unknown or inactive member code: "+unknown.member_code+"."});

    const activeResult=await supabaseJson(config.url+"/rest/v1/team_members?select=member_code&is_active=eq.true",{
      headers:{
        apikey:config.serviceKey,
        Authorization:"Bearer "+config.serviceKey
      }
    });
    if(!activeResult.response.ok||!Array.isArray(activeResult.body)){
      return sendJson(res,502,{error:"Unable to verify the active team roster."});
    }
    const expectedCodes=new Set(activeResult.body.map(function(member){return member.member_code}));
    const codesByMonth=new Map();
    rows.forEach(function(row){
      if(!codesByMonth.has(row.report_month))codesByMonth.set(row.report_month,new Set());
      codesByMonth.get(row.report_month).add(row.member_code);
    });
    for(const [month,presentCodes] of codesByMonth){
      const missingCount=Array.from(expectedCodes).filter(function(code){return !presentCodes.has(code)}).length;
      if(missingCount)return sendJson(res,400,{error:"The "+month+" report is missing "+missingCount+" active team member row(s). Include zero values where applicable."});
    }

    const payload=rows.map(function(row){
      return {
        member_id:members.get(row.member_code).id,
        report_month:row.report_month+"-01",
        live_customers:Number(row.live_customers),
        monthly_collection:Number(row.monthly_collection),
        all_time_collection:Number(row.all_time_collection),
        updated_at:new Date().toISOString()
      };
    });
    const importUrl=config.url+"/rest/v1/performance_reports?on_conflict=member_id%2Creport_month";
    const imported=await supabaseJson(importUrl,{
      method:"POST",
      headers:{
        apikey:config.serviceKey,
        Authorization:"Bearer "+config.serviceKey,
        "Content-Type":"application/json",
        Prefer:"resolution=merge-duplicates,return=minimal"
      },
      body:JSON.stringify(payload)
    });
    if(!imported.response.ok)return sendJson(res,502,{error:"The report could not be saved. Check the CSV and database configuration."});
    return sendJson(res,200,{imported:payload.length});
  }catch(error){
    return sendJson(res,error.statusCode||500,{error:error.statusCode?error.message:"Import is temporarily unavailable."});
  }
};
