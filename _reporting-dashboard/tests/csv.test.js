const test=require("node:test");
const assert=require("node:assert/strict");
const {parseCsv,validateRows}=require("../lib/csv");

test("parses quoted commas, escaped quotes, CRLF and a BOM",function(){
  const rows=parseCsv('\uFEFFmember_code,display_name,report_month,live_customers,monthly_collection,all_time_collection\r\nFAKE001,"Demo, ""Member""",2026-12,2,10.00,20.00\r\n');
  assert.equal(rows[0].member_code,"FAKE001");
  assert.equal(rows[0].display_name,'Demo, "Member"');
  assert.equal(rows.length,1);
});

test("validates monthly and all-time report values",function(){
  const rows=parseCsv("member_code,report_month,live_customers,monthly_collection,all_time_collection\nFAKE001,2026-12,2,10.00,20.00");
  assert.equal(validateRows(rows).length,1);
});

test("rejects malformed rows and invalid month or amount values",function(){
  assert.throws(function(){parseCsv('a,b\n"unfinished,field')},/unclosed quoted/i);
  assert.throws(function(){validateRows([{member_code:"FAKE001",report_month:"2026-13",live_customers:"1",monthly_collection:"1",all_time_collection:"2"}])},/YYYY-MM/);
  assert.throws(function(){validateRows([{member_code:"FAKE001",report_month:"2026-12",live_customers:"1",monthly_collection:"3",all_time_collection:"2"}])},/cannot exceed/);
  assert.throws(function(){validateRows([{member_code:"FAKE001",report_month:"2026-12",live_customers:"1",monthly_collection:"1.001",all_time_collection:"2"}])},/two decimal places/);
  assert.throws(function(){parseCsv('a,b\n"x"tail,y')},/after a quoted/i);
  assert.throws(function(){validateRows([{member_code:"FAKE001",report_month:"2026-12",live_customers:"1",monthly_collection:"1",all_time_collection:"1",customer_name:"unneeded"}])},/unsupported columns/);
});
