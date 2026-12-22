/* FinSys custom select: accessible, responsive, keyboard-operable menu. */
(function(){
 function enhance(select){
  if(select.dataset.fsEnhanced||select.multiple)return;select.dataset.fsEnhanced="true";
  const wrap=document.createElement("div");wrap.className="fs-select-wrap";wrap.style.position="relative";wrap.style.width="100%";
  const trigger=document.createElement("button");trigger.type="button";trigger.id=(select.id||"select")+"-custom";trigger.className="fs-select-trigger";trigger.setAttribute("aria-haspopup","listbox");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-label",select.getAttribute("aria-label")||select.labels?.[0]?.textContent||"Choose an option");
  const text=document.createElement("span"),chev=document.createElement("span");chev.setAttribute("aria-hidden","true");chev.textContent="▾";trigger.append(text,chev);
  const menu=document.createElement("div");menu.className="fs-select-menu";menu.setAttribute("role","listbox");menu.hidden=true;
  const options=Array.from(select.options);let active=select.selectedIndex;
  function paint(){text.textContent=select.selectedOptions[0]?.textContent||"Choose…";menu.replaceChildren();options.forEach((o,i)=>{if(o.disabled)return;const b=document.createElement("button");b.type="button";b.className="fs-select-option";b.setAttribute("role","option");b.setAttribute("aria-selected",String(i===select.selectedIndex));b.textContent=o.textContent;b.dataset.index=i;b.addEventListener("click",()=>choose(i));menu.append(b)});}
  function open(){menu.hidden=false;trigger.setAttribute("aria-expanded","true");active=select.selectedIndex;const current=menu.querySelector('[aria-selected="true"]');(current||menu.querySelector("button"))?.focus();}
  function close(){menu.hidden=true;trigger.setAttribute("aria-expanded","false");trigger.focus();}
  function choose(i){select.selectedIndex=i;select.dispatchEvent(new Event("input",{bubbles:true}));select.dispatchEvent(new Event("change",{bubbles:true}));paint();close();}
  trigger.addEventListener("click",()=>menu.hidden?open():close());
  trigger.addEventListener("keydown",e=>{if(["ArrowDown","ArrowUp","Enter"," "].includes(e.key)){e.preventDefault();open()}});
  menu.addEventListener("keydown",e=>{const items=Array.from(menu.querySelectorAll("button"));let i=items.indexOf(document.activeElement);if(e.key==="Escape"){e.preventDefault();close()}else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();i=(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length;items[i]?.focus()}else if(e.key==="Home"){e.preventDefault();items[0]?.focus()}else if(e.key==="End"){e.preventDefault();items.at(-1)?.focus()}else if(e.key==="Tab"){menu.hidden=true;trigger.setAttribute("aria-expanded","false") }});
  select.addEventListener("change",paint);select.addEventListener("input",paint);
  select.parentNode.insertBefore(wrap,select);wrap.append(trigger,menu);select.classList.add("fs-native-select");select.setAttribute("aria-hidden","true");select.tabIndex=-1;const label=select.parentElement.querySelector("label");if(label)label.htmlFor=trigger.id;paint();
  const observer=new MutationObserver(paint);observer.observe(select,{childList:true,subtree:true,attributes:true});
  document.addEventListener("click",e=>{if(!wrap.contains(e.target)&&!menu.hidden){menu.hidden=true;trigger.setAttribute("aria-expanded","false")}});
 }
 function init(){document.querySelectorAll("select").forEach(enhance)}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
