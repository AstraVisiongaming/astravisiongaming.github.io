/* AstraVision website: currency toggle, copy island code, mailto enquiry form.
   No tracking, no cookies, no storage, no network requests. */
(function () {
  "use strict";
  var root = document.documentElement;

  /* Currency: INR for visitors whose clock is set to India, USD for everyone else. */
  function setCur(c) {
    root.classList.remove("cur-inr", "cur-usd");
    root.classList.add("cur-" + c);
    var btns = document.querySelectorAll(".cur button");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-cur") === c ? "true" : "false");
    }
  }
  var tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  setCur(/^Asia\/(Kolkata|Calcutta)$/.test(tz) ? "inr" : "usd");
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".cur button");
    if (b) setCur(b.getAttribute("data-cur"));
  });

  /* Copy island code */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".copy");
    if (!b) return;
    var code = b.getAttribute("data-code");
    function done() { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done, function () { b.textContent = code; });
    } else {
      b.textContent = code;
    }
  });

  /* Enquiry form: build a mailto link with subject and body, open the visitor's email app. */
  var form = document.getElementById("enquiry");
  if (!form) return;
  var status = document.getElementById("f-status");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var name = v("f-name"), msg = v("f-msg");
    if (!name || !msg) {
      status.textContent = "Please add your name and a few lines about your idea.";
      (name ? document.getElementById("f-msg") : document.getElementById("f-name")).focus();
      return;
    }
    var company = v("f-company"), type = v("f-type"), budget = v("f-budget"), time = v("f-time");
    var subject = "Project enquiry: " + type + " - " + name + (company ? " (" + company + ")" : "");
    var body =
      "Name: " + name + "\n" +
      "Company or channel: " + (company || "-") + "\n" +
      "Project type: " + type + "\n" +
      "Budget range: " + budget + "\n" +
      "Timeline: " + time + "\n\n" +
      msg + "\n";
    window.location.href = "mailto:astravisionx@gmail.com?subject=" +
      encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    status.textContent = "Your email app should open now. If it doesn't, email us at astravisionx@gmail.com.";
  });
})();
