"use strict";
// Keep the recovery link functional even when the plotting scripts fail.
const loadState=document.getElementById("load-state");
const retryLink=document.getElementById("retry-load");
retryLink.href=location.href;
retryLink.addEventListener("click",event=>{
  event.preventDefault();
  location.reload();
});
function loadingFeedback(text) {
  if (!loadState.hidden) document.getElementById("load-message").textContent=text;
}
const slowLoad=setTimeout(()=>loadingFeedback("实验加载时间较长，可以继续等待或重试。"),8000);
window.addEventListener("load",()=>{
  clearTimeout(slowLoad);
  loadingFeedback("实验图形未能载入，请重新加载。");
});
