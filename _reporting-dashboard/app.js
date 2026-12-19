(function(){
  var loginPanel=document.getElementById("login-panel");
  var dashboard=document.getElementById("dashboard");
  var importPanel=document.getElementById("import-panel");
  var currentUser=null;
  var demoMode=false;
  var formatter=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2});

  function showMessage(element,message,kind){
    element.textContent=message;
    element.className=kind||"";
    element.hidden=false;
  }

  function setView(isDashboard){
    loginPanel.hidden=isDashboard;
    dashboard.hidden=!isDashboard;
    document.getElementById("account").hidden=!isDashboard||demoMode;
    document.getElementById("leave-demo").hidden=!demoMode;
    document.getElementById("account-name").textContent=currentUser?currentUser.display_name:"";
    document.getElementById("member-role").textContent=currentUser?currentUser.role:"Business Development Officer";
    importPanel.hidden=!currentUser||!currentUser.can_import||demoMode;
  }

  function reportMode(){
    return document.getElementById("period").value;
  }

  function selectedMonth(){
    return document.getElementById("report-month").value;
  }

  function displayRows(rows,period){
    var customerRows=ReportingRankings.rankRows(rows,"live_customers");
    var collectionField=period==="all-time"?"all_time_collection":"monthly_collection";
    var collectionRows=ReportingRankings.rankRows(rows,collectionField);
    document.getElementById("customer-ranking").innerHTML=tableRows(customerRows,"live_customers",false);
    document.getElementById("collection-ranking").innerHTML=tableRows(collectionRows,collectionField,true);
    var collectionTotal=rows.reduce(function(total,row){return total+Number(row[collectionField])},0);
    document.getElementById("customer-total").textContent=rows.length.toLocaleString("en-IN");
    document.getElementById("collection-total").textContent=formatter.format(collectionTotal);
    document.getElementById("collection-label").textContent=period==="all-time"?"All-time collection":"Monthly collection";
    document.getElementById("collection-heading").textContent=period==="all-time"?"All-time collection ranking":"Monthly collection ranking";
    document.getElementById("customer-label").textContent="Members reporting";
  }

  function tableRows(rows,field,isCurrency){
    if(!rows.length)return '<tr><td class="empty" colspan="3">No report data for this period.</td></tr>';
    return rows.map(function(row){
      var value=isCurrency?formatter.format(Number(row[field])):Number(row[field]).toLocaleString("en-IN");
      return "<tr><td>"+row.rank+"</td><td>"+escapeHtml(row.display_name)+"</td><td>"+value+"</td></tr>";
    }).join("");
  }

  function escapeHtml(value){
    return String(value).replace(/[&<>"']/g,function(char){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char];
    });
  }

  function demoRows(period,month){
    if(month!==DEMO_REPORT.reportMonth&&period!=="all-time")return [];
    return DEMO_REPORT.rows.map(function(row){return Object.assign({},row)});
  }

  async function loadReports(){
    var period=reportMode();
    var message=document.getElementById("data-message");
    if(demoMode){
      displayRows(demoRows(period,selectedMonth()),period);
      if(selectedMonth()!==DEMO_REPORT.reportMonth&&period!=="all-time")showMessage(message,"Demo data is available for "+DEMO_REPORT.reportMonth+".","data-message");
      else message.hidden=true;
      return;
    }
    var params=new URLSearchParams({period:period==="all-time"?"all-time":selectedMonth()});
    try{
      var response=await fetch("/api/reports?"+params.toString(),{credentials:"same-origin"});
      var body=await response.json();
      if(!response.ok)throw new Error(body.error||"Unable to load reports.");
      displayRows(body.rows,period);
      message.hidden=true;
    }catch(error){
      showMessage(message,error.message,"data-message failure");
    }
  }

  document.getElementById("period").addEventListener("change",function(){
    document.getElementById("report-month").hidden=reportMode()==="all-time";
    loadReports();
  });
  document.getElementById("report-month").addEventListener("change",loadReports);
  document.getElementById("show-demo").addEventListener("click",function(){
    demoMode=true;
    currentUser=null;
    monthInput.value=DEMO_REPORT.reportMonth;
    setView(true);
    loadReports();
  });
  document.getElementById("leave-demo").addEventListener("click",function(){
    demoMode=false;
    setView(false);
  });
  document.getElementById("login-form").addEventListener("submit",async function(event){
    event.preventDefault();
    var error=document.getElementById("login-error");
    error.hidden=true;
    var form=new FormData(event.currentTarget);
    try{
      var response=await fetch("/api/login",{
        method:"POST",
        credentials:"same-origin",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:form.get("email"),password:form.get("password")})
      });
      var body=await response.json();
      if(!response.ok)throw new Error(body.error||"Sign-in failed.");
      currentUser=body.member;
      demoMode=false;
      setView(true);
      await loadReports();
    }catch(err){
      showMessage(error,err.message,"error");
    }
  });
  document.getElementById("sign-out").addEventListener("click",async function(){
    try{
      var response=await fetch("/api/logout",{method:"POST",credentials:"same-origin"});
      if(!response.ok)throw new Error("The session could not be revoked; try again.");
      currentUser=null;demoMode=false;setView(false);
    }catch(error){
      currentUser=null;demoMode=false;setView(false);
      showMessage(document.getElementById("login-error"),error.message,"error");
    }
  });
  document.getElementById("import-form").addEventListener("submit",async function(event){
    event.preventDefault();
    var status=document.getElementById("import-message");
    var file=document.getElementById("csv-file").files[0];
    if(!file)return;
    try{
      if(file.size>1000000)throw new Error("Choose a CSV smaller than 1 MB.");
      var csv=await file.text();
      var response=await fetch("/api/import",{
        method:"POST",
        credentials:"same-origin",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({csv:csv})
      });
      var body=await response.json();
      if(!response.ok)throw new Error(body.error||"Import failed.");
      showMessage(status,"Imported "+body.imported+" report rows. Rankings have been refreshed.","success");
      await loadReports();
    }catch(error){
      showMessage(status,error.message,"failure");
    }
  });

  var monthInput=document.getElementById("report-month");
  var now=new Date();
  var currentMonth=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
  monthInput.value=currentMonth;
  monthInput.max=currentMonth;
  setView(false);
  fetch("/api/session",{credentials:"same-origin"})
    .then(async function(response){
      if(response.status===401||response.status===404)return;
      if(!response.ok){
        var error=await response.json();
        showMessage(document.getElementById("login-error"),error.error||"Unable to check sign-in status.","error");
        return;
      }
      var body=await response.json();
      currentUser=body.member;
      setView(true);
      loadReports();
    })
    .catch(function(){
      showMessage(document.getElementById("login-error"),"Unable to check sign-in status.","error");
    });
})();
