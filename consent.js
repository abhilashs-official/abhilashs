(function(){
  var measurementId="G-7MC6XF6M8G";
  var cookie=document.getElementById("cookie");
  var analyticsStarted=false;
  var analyticsAllowed=false;
  var gtag=window.gtag;

  function showCookie(){
    cookie.hidden=false;
    document.body.classList.add("cb");
  }

  function startAnalytics(){
    if(analyticsStarted)return;
    analyticsStarted=true;
    gtag("consent","default",{
      analytics_storage:"denied",
      ad_storage:"denied",
      ad_user_data:"denied",
      ad_personalization:"denied"
    });
    gtag("consent","update",{analytics_storage:"granted"});
    gtag("js",new Date());
    gtag("config",measurementId);
    var script=document.createElement("script");
    script.async=true;
    script.src="https://www.googletagmanager.com/gtag/js?id="+measurementId;
    document.head.appendChild(script);
  }

  function setConsent(value){
    try{localStorage.setItem("ga_consent",value)}catch(e){}
    analyticsAllowed=value==="granted";
    if(analyticsAllowed)startAnalytics();
    else if(analyticsStarted)gtag("consent","update",{analytics_storage:"denied"});
    cookie.hidden=true;
    document.body.classList.remove("cb");
  }

  var saved=null;
  try{saved=localStorage.getItem("ga_consent")}catch(e){}
  if(saved==="granted"){
    analyticsAllowed=true;
    startAnalytics();
  }
  else if(saved!=="denied")showCookie();

  document.getElementById("cookie-accept").addEventListener("click",function(){
    setConsent("granted");
  });
  document.getElementById("cookie-decline").addEventListener("click",function(){
    setConsent("denied");
  });
  document.getElementById("cookie-settings").addEventListener("click",showCookie);

  document.addEventListener("click",function(event){
    if(!analyticsAllowed)return;
    var link=event.target.closest&&event.target.closest("a[href]");
    if(!link)return;
    var href=link.getAttribute("href");
    var eventName=null;
    if(href.indexOf("wa.me")>-1)eventName="whatsapp_click";
    else if(href.indexOf("tel:")===0)eventName="phone_click";
    else if(href.indexOf("mailto:")===0)eventName="email_click";
    else if(href.indexOf("instagram.com")>-1)eventName="instagram_click";
    else if(href.indexOf("youtube.com")>-1)eventName="youtube_click";
    if(eventName){
      gtag("event",eventName,{
        link_url:href,
        link_text:(link.textContent||"").trim().slice(0,60)
      });
    }
  });

  if(location.hash==="#cookie-settings")showCookie();
})();
