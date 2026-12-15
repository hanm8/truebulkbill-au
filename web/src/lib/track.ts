import type { Fields, Metric } from "./measurement";

let sid = "", touched = 0, source: Fields["source"];
export function track(event:Metric, fields:Fields = {}) {
  try {
    if (!/^(www\.)?truebulkbill\.com\.au$/.test(location.hostname) ||
        navigator.doNotTrack==="1" || ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl) ||
        navigator.webdriver || /bot|spider|crawler|headless/i.test(navigator.userAgent) ||
        /[?&](qa|test)=/i.test(location.search)) return;
    const now = Date.now();
    if (!sid || now-touched>1800000) {
      sid = crypto.randomUUID();
      const host = document.referrer ? new URL(document.referrer).hostname : "";
      source = !host?"direct":host===location.hostname?"internal":/(^|\.)google\.com(\.au)?$/.test(host)?"google":
        /(^|\.)bing\.com$/.test(host)?"bing":/(^|\.)duckduckgo\.com$/.test(host)?"duckduckgo":"other";
    }
    touched = now;
    const parts = location.pathname.split("/").filter(Boolean);
    const locale = parts[0]==="zh"?"zh":"en";
    if (locale==="zh") parts.shift();
    const page = !parts.length?"home":parts[0]==="clinic"?"clinic":
      ["privacy","terms"].includes(parts[0])?"policy":parts[0]==="tools"?"tool":
      parts[0]==="guides"?"guide":parts.length>1?"local":"directory";
    void fetch("/api/metrics",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",
      keepalive:true,headers:{"Content-Type":"application/json"},
      body:JSON.stringify({event,sid,page,locale,source,device:innerWidth<768?"mobile":"desktop",...fields})
    }).catch(()=>{});
  } catch { /* Analytics must never block a clinic action. */ }
}
