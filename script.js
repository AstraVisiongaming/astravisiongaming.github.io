/* AstraVision website: copy island code, enquiry form.
   No tracking, no cookies, no storage. The only network request is the form, sent to Web3Forms
   (a form-to-email service) when the visitor presses Send. */
(function () {
  "use strict";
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

  /* Enquiry form: send the fields to Web3Forms, which emails them to us. Without JavaScript
     the form posts to the same service as a normal page. */
  var form = document.getElementById("enquiry");
  if (!form) return;
  var status = document.getElementById("f-status");
  var btn = form.querySelector('button[type="submit"]');
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var name = v("f-name"), mail = v("f-email"), msg = v("f-msg");
    if (!name || !msg || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) {
      status.textContent = "Please add your name, a working email address and a few lines about your idea.";
      document.getElementById(!name ? "f-name" : (!msg ? "f-msg" : "f-email")).focus();
      return;
    }
    if (form.querySelector('[name="botcheck"]').checked) return;
    var data = {};
    var els = form.elements;
    for (var i = 0; i < els.length; i++) {
      if (!els[i].name || els[i].type === "checkbox") continue;
      data[els[i].name] = els[i].value.trim();
    }
    data.subject = "Project enquiry: " + data.project_type + " - " + name + (data.company ? " (" + data.company + ")" : "");
    btn.disabled = true;
    status.textContent = "Sending...";
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 25000);
    fetch("https://api.web3forms.com/submit", {
      method: "POST",
      signal: ctl ? ctl.signal : undefined,
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(data)
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (res && String(res.success) === "true") {
        form.reset();
        status.textContent = "Thanks, " + name + "! Your message has been sent. We reply within 2 working days.";
      } else {
        throw new Error("not sent");
      }
    }).catch(function () {
      status.textContent = "Sorry, it didn't send. Please email us at astravisionx@gmail.com.";
    }).then(function () { clearTimeout(timer); btn.disabled = false; });
  });
})();
