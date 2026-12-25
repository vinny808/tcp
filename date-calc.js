/* v116: start / stop date calculator. Uses computeCourse() from rules.js (day 1 is the start date; inclusive).
   Mounted in the Tools dialog (medrec-b.html) and on the cheat sheets page. */
/* v117: course math shared by the calculator and the tests. Every 48 hours and weekly end on the last dose day
   (3 doses every 48 hours from Dec 20: Dec 20, 22, 24), not after a rounded-up day count. */
function dateCalcCourse(args) {
  var a = Object.assign({}, args);
  var perDay = Number(a.dosesPerDay);
  var doses = Number(a.doses);
  if (a.doses != null && a.doses !== "" && perDay > 0 && perDay < 1 && doses > 0) {
    var span = Math.round(1 + (doses - 1) / perDay);
    var r = computeCourse({ start: a.start, durationDays: span, discharge: a.discharge });
    if (r.ok) {
      var every = Math.round(1 / perDay);
      r.daySource = "interval";
      r.doseCount = doses;
      r.everyDays = every;
      if (r.remaining != null) {
        // Doses whose day falls on or after discharge.
        var firstLeft = r.days - r.remaining; // days before discharge
        r.dosesLeft = r.remaining === 0 ? 0 : Math.max(0, doses - Math.ceil(firstLeft / every));
      }
    }
    return r;
  }
  return computeCourse(a);
}
if (typeof module !== "undefined" && module.exports) module.exports = { dateCalcCourse: dateCalcCourse };

if (typeof window !== "undefined") (function () {
  function iso(d) { return d.toISOString().slice(0, 10); }
  function todayIso() { var d = new Date(); return iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))); }
  function daysBetween(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000); }
  var FREQ = [["1", "Once daily"], ["2", "Twice daily (BID / q12h)"], ["3", "Three times daily (TID / q8h)"], ["4", "Four times daily (QID / q6h)"], ["6", "Every 4 hours (q4h)"], ["0.5", "Every 48 hours"], ["0.142857", "Weekly"]];
  function mount(host, opts) {
    if (!host || host.dataset.mounted) return;
    host.dataset.mounted = "1";
    host.innerHTML =
      '<div class="dc-grid">' +
      '<label class="field">Start date (day 1)<input type="date" class="dc-start"></label>' +
      '<label class="field">Count by<select class="dc-mode"><option value="days">Number of days</option><option value="doses">Number of doses</option><option value="end">Stop date</option></select></label>' +
      '<label class="field dc-days-f">Days<input class="dc-days" inputmode="numeric" placeholder="e.g. 7"></label>' +
      '<label class="field dc-doses-f" hidden>Doses<input class="dc-doses" inputmode="numeric" placeholder="e.g. 14"></label>' +
      '<label class="field dc-freq-f" hidden>How often<select class="dc-freq">' + FREQ.map(function (f) { return '<option value="' + f[0] + '">' + f[1] + "</option>"; }).join("") + "</select></label>" +
      '<label class="field dc-end-f" hidden>Stop date (last day)<input type="date" class="dc-end"></label>' +
      '<label class="field">Discharge date<input type="date" class="dc-dis"></label>' +
      "</div>" +
      '<p class="dc-out" role="status" aria-live="polite"></p>' +
      '<p class="help">Day 1 is the start date, so a 5-day course that starts Dec 8 ends Dec 12. Remaining days count the discharge date through the last day.</p>';
    var q = function (c) { return host.querySelector(c); };
    var dis = q(".dc-dis");
    var fromPage = opts && opts.discharge ? opts.discharge() : "";
    dis.value = fromPage || todayIso();
    var start = q(".dc-start");
    if (opts && opts.start) start.value = opts.start() || "";
    function run() {
      var mode = q(".dc-mode").value;
      q(".dc-days-f").hidden = mode !== "days";
      q(".dc-doses-f").hidden = mode !== "doses";
      q(".dc-freq-f").hidden = mode !== "doses";
      q(".dc-end-f").hidden = mode !== "end";
      var out = q(".dc-out");
      if (!start.value) { out.textContent = "Enter the start date."; return; }
      var args = { start: start.value, discharge: dis.value };
      if (mode === "days") args.durationDays = q(".dc-days").value;
      else if (mode === "doses") { args.doses = q(".dc-doses").value; args.dosesPerDay = q(".dc-freq").value; }
      else {
        var end = q(".dc-end").value;
        if (!end) { out.textContent = "Enter the stop date."; return; }
        var n = daysBetween(start.value, end) + 1;
        if (n < 1) { out.textContent = "The stop date is before the start date."; return; }
        args.durationDays = n;
      }
      var r = typeof computeCourse === "function" ? dateCalcCourse(args) : { ok: false, error: "Calculator unavailable." };
      if (!r.ok) { out.textContent = r.error; return; }
      var lines = [r.days + "-day course: day 1 " + r.startDisplay + ", last day " + r.endDisplay + "."];
      if (r.daySource === "doses") lines.push(r.doseCount + " doses at " + r.dosesPerDay + " a day = " + r.days + " days (rounded up).");
      if (r.daySource === "interval") lines.push(r.doseCount + " doses, one every " + r.everyDays + " days; the last dose is on the last day.");
      var left = r.daySource === "doses" && r.remaining != null ? Math.min(r.doseCount, Math.ceil(r.remaining * r.dosesPerDay)) : r.daySource === "interval" ? r.dosesLeft : null;
      if (r.remaining != null) lines.push(r.remaining === 0 ? "No days remain after discharge." : r.remaining + " day" + (r.remaining === 1 ? "" : "s") + " remain from discharge" + (left != null ? " (up to " + left + " doses)" : "") + ".");
      out.textContent = lines.join(" ");
    }
    host.addEventListener("input", run);
    host.addEventListener("change", run);
    run();
  }
  window.mountDateCalc = mount;
})();
