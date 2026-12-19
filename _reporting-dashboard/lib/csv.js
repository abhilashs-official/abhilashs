(function(root){
  function parseCsv(text){
    if(typeof text!=="string"||text.length===0)throw new Error("The CSV file is empty.");
    if(text.length>1000000)throw new Error("The CSV file must be smaller than 1 MB.");
    if(text.charCodeAt(0)===0xFEFF)text=text.slice(1);
    var rows=[],row=[],field="",quoted=false,closedQuote=false;
    for(var i=0;i<text.length;i++){
      var char=text[i];
      if(quoted){
        if(char==='"'&&text[i+1]==='"'){field+='"';i++}
        else if(char==='"'){quoted=false;closedQuote=true}
        else field+=char;
      }else if(char==='"'){
        if(field.length)throw new Error("Unexpected quote in CSV field.");
        quoted=true;
      }else if(char===","){
        row.push(field);field="";closedQuote=false;
      }else if(char==="\n"||char==="\r"){
        row.push(field);field="";closedQuote=false;
        if(row.some(function(value){return value.trim()!==""}))rows.push(row);
        row=[];
        if(char==="\r"&&text[i+1]==="\n")i++;
      }else{
        if(closedQuote)throw new Error("Unexpected character after a quoted CSV field.");
        field+=char;
      }
    }
    if(quoted)throw new Error("The CSV has an unclosed quoted field.");
    row.push(field);
    if(row.some(function(value){return value.trim()!==""}))rows.push(row);
    if(rows.length<2)throw new Error("The CSV must include a header and at least one report row.");
    var headers=rows.shift().map(function(value){return value.trim()});
    if(headers.some(function(value){return !value})||new Set(headers).size!==headers.length)throw new Error("The CSV header has a blank or duplicate column.");
    return rows.map(function(values,index){
      if(values.length!==headers.length)throw new Error("CSV row "+(index+2)+" has the wrong number of columns.");
      return headers.reduce(function(record,header,column){
        record[header]=values[column].trim();
        return record;
      },Object.create(null));
    });
  }

  function validateRows(rows){
    var required=["member_code","report_month","live_customers","monthly_collection","all_time_collection"];
    rows.forEach(function(row,index){
      var line=index+2;
      var unexpected=Object.keys(row).filter(function(field){return required.indexOf(field)===-1});
      if(unexpected.length)throw new Error("CSV row "+line+" contains unsupported columns: "+unexpected.join(", ")+".");
      required.forEach(function(field){
        if(!(field in row)||row[field]==="")throw new Error("CSV row "+line+" is missing "+field+".");
      });
      if(!/^[A-Z0-9_-]{2,40}$/i.test(row.member_code))throw new Error("CSV row "+line+" has an invalid member_code.");
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.report_month))throw new Error("CSV row "+line+" must use YYYY-MM for report_month.");
      ["live_customers","monthly_collection","all_time_collection"].forEach(function(field){
        var amount=Number(row[field]);
        if(!Number.isFinite(amount)||amount<0)throw new Error("CSV row "+line+" has an invalid "+field+".");
      });
      if(!/^\d+$/.test(row.live_customers)||Number(row.live_customers)>2147483647)throw new Error("CSV row "+line+" live_customers must be a whole number within range.");
      ["monthly_collection","all_time_collection"].forEach(function(field){
        if(!/^\d+(\.\d{1,2})?$/.test(row[field])||Number(row[field])>999999999999.99){
          throw new Error("CSV row "+line+" "+field+" must be an INR amount with at most two decimal places.");
        }
      });
      if(Number(row.monthly_collection)>Number(row.all_time_collection))throw new Error("CSV row "+line+" monthly_collection cannot exceed all_time_collection.");
    });
    return rows;
  }

  var api={parseCsv:parseCsv,validateRows:validateRows};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.ReportingCsv=api;
})(typeof globalThis!=="undefined"?globalThis:this);
