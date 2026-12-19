(function(root){
  function rankRows(rows, field){
    var sorted=rows.slice().sort(function(a,b){
      return Number(b[field])-Number(a[field]) || a.display_name.localeCompare(b.display_name);
    });
    var previous=null, rank=0;
    return sorted.map(function(row,index){
      var value=Number(row[field]);
      if(value!==previous)rank=index+1;
      previous=value;
      return Object.assign({},row,{rank:rank});
    });
  }
  var api={rankRows:rankRows};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.ReportingRankings=api;
})(typeof globalThis!=="undefined"?globalThis:this);
