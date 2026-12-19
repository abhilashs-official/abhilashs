const test=require("node:test");
const assert=require("node:assert/strict");
const {rankRows}=require("../lib/rankings");

test("ranks higher values first and assigns equal values the same rank",function(){
  const rows=[
    {display_name:"Member C",live_customers:4},
    {display_name:"Member A",live_customers:7},
    {display_name:"Member B",live_customers:7}
  ];
  const ranked=rankRows(rows,"live_customers");
  assert.deepEqual(ranked.map(function(row){return [row.display_name,row.rank]}),[
    ["Member A",1],["Member B",1],["Member C",3]
  ]);
});
