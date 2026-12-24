"use strict";

// Only fixed action codes may leave the page. No cookies, storage or visitor key.
(() => {
  if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true) return;
  const endpoint = "https://mokesciu-kortele.artfulhippo5.chatgpt.site/metrics/event";
  const sent = new Set();
  function record(kind) {
    if (sent.has(kind)) return;
    sent.add(kind);
    // Keep local previews and automated UI checks out of the visitor totals.
    if (location.origin !== "https://vitalijussersniovas.github.io") return;
    try {
      fetch(endpoint, {method:"POST", body:kind, credentials:"omit", referrerPolicy:"no-referrer",
        mode:"cors", keepalive:true, redirect:"error"}).catch(()=>{});
    } catch { /* Statistics must not interrupt a calculation or sharing. */ }
  }

  let pending = false, timer;
  function finish() {
    if (!pending) return;
    pending = false;
    clearTimeout(timer);
    record("calculation");
  }
  function calculation(valid) {
    clearTimeout(timer);
    pending = valid && !sent.has("calculation");
    if (pending) timer = setTimeout(finish,1500);
  }
  // Blur / leaving the page also commits short edits. Ignore partial input followed by errors.
  addEventListener("pagehide",finish);
  document.addEventListener("visibilitychange",()=>{
    if (document.visibilityState==="hidden") finish();
  });

  // Opening a dialog or choosing a destination is not proof of sending.
  let prompt;
  function clearQuestion() {
    prompt?.remove();
    prompt = undefined;
  }
  function ask(anchor, device=false) {
    record("started");
    if (device) record("native");
    if (!anchor?.isConnected || sent.has("shared")) return;
    const dialog = anchor.closest("dialog");
    if (dialog && !dialog.open) return;
    clearQuestion();
    const box=document.createElement("div");
    box.className="share-check";
    box.setAttribute("role","group");
    box.setAttribute("aria-label","Ar pasidalijai rezultatu?");
    const question=document.createElement("span");
    question.textContent="Ar pasidalijai rezultatu?";
    box.append(question);
    for(const answer of ["Taip","Ne"]) {
      const button=document.createElement("button");
      button.type="button";
      button.textContent=answer;
      button.addEventListener("click",()=>{
        if (box!==prompt) return;
        if (answer==="Taip") record("shared");
        clearQuestion();
      });
      box.append(button);
    }
    anchor.after(box);
    prompt=box;
    dialog?.addEventListener("close",()=>{ if (prompt===box) clearQuestion(); },{once:true});
  }
  globalThis.taxStats = Object.freeze({calculation, finish, basket:()=>record("basket"), ask, clearQuestion});
})();
