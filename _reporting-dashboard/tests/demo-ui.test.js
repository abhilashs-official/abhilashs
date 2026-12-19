const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

test("demo preview renders fictional live-customer and collection rankings",function(){
  const ids=[
    "login-panel","dashboard","import-panel","account","account-name","leave-demo","member-role","period","report-month",
    "data-message","customer-ranking","collection-ranking","customer-total","collection-total","collection-label",
    "collection-heading","customer-label","login-error","sign-out","import-form","csv-file","import-message",
    "login-form","show-demo"
  ];
  const elements=Object.create(null);
  ids.forEach(function(id){
    elements[id]={hidden:false,value:"",textContent:"",innerHTML:"",handlers:{},addEventListener:function(type,handler){this.handlers[type]=handler}};
  });
  elements.period.value="month";
  const context={
    document:{getElementById:function(id){return elements[id]}},
    fetch:function(){return Promise.resolve({ok:false,json:function(){return Promise.resolve({})}})}
  };
  context.window=context;
  vm.createContext(context);
  ["lib/rankings.js","demo-data.js","app.js"].forEach(function(file){
    vm.runInContext(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),context);
  });

  elements["show-demo"].handlers.click();
  assert.equal(elements.dashboard.hidden,false);
  assert.match(elements["customer-ranking"].innerHTML,/Demo Member D/);
  assert.match(elements["collection-ranking"].innerHTML,/Demo Member B/);
  assert.equal(elements["customer-total"].textContent,"5");

  elements.period.value="all-time";
  elements.period.handlers.change();
  assert.equal(elements["collection-heading"].textContent,"All-time collection ranking");
  assert.match(elements["collection-ranking"].innerHTML,/Demo Member D/);
  elements["leave-demo"].handlers.click();
  assert.equal(elements.dashboard.hidden,true);
});
