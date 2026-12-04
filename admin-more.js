/* Administrator dashboard — finance, expenses, reports, complaints and documents, parking,
   rentals, activity log, access, settings, profile, search and notifications. */

/* ==========================================================================
   Finance
   ========================================================================== */
var FIN_PAGE = 10;
// Which payment (method, reference, date) settled each paid charge: charges and payments of the same unit, text and amount are paired oldest to oldest.
function paidThrough(dues, pays) {
  var byKey = {}, out = {};
  pays.slice().sort(function (a, b) { return Number(a.id) - Number(b.id); }).forEach(function (r) { var k = r.v.unit + "|" + r.v.forText + "|" + Number(r.v.amount); (byKey[k] = byKey[k] || []).push(r.v); });
  dues.filter(function (d) { return d.v.paid; }).sort(function (a, b) { return Number(a.id) - Number(b.id); }).forEach(function (d) {
    var k = d.v.unit + "|" + d.v.note + "|" + Number(d.v.amount), p = (byKey[k] || []).shift();
    if (p) out[d.id] = p;
  });
  return out;
}
// The "Paid through" cell: the type of payment the resident used, with its reference number and date.
function paidCell(p, paid) {
  if (!paid) return '<span style="color:var(--muted)">—</span>';
  if (!p) return '<span style="color:var(--muted)">Not recorded</span>';
  return '<b>' + esc(p.method || "—") + '</b><div style="font-size:12px;color:var(--muted)">' + (p.reference && p.reference !== "—" ? "Ref " + esc(p.reference) + " · " : "") + esc(p.date || "") + "</div>";
}
// Goes to another page of the charges list.
function goFinPage(n) { state.finPage = Math.max(0, n); render(); }
function viewFin() {
  var dues = newest(list("due")), open = dues.filter(function (d) { return !d.v.paid; });
  var outstanding = open.reduce(function (s, d) { return s + Number(d.v.amount || 0); }, 0);
  var unpaidUnits = {}; open.forEach(function (d) { unpaidUnits[d.v.unit] = 1; });
  var pays = newest(list("payment"));
  var fq = (state.finQ || "").trim().toLowerCase();
  var paidDues = dues.filter(function (d) { return d.v.paid; });
  var paidInfo = paidThrough(dues, pays);
  var kindOf = function (d) { var n = d.v.note || ""; return /^Late charge/.test(n) ? "late" : /^Association dues/.test(n) ? "dues" : /^Parking/.test(n) ? "parking" : "other"; };
  var finKind = state.finKind || "all";
  var shownDues = (state.finFilter === "unpaid" ? open : state.finFilter === "paid" ? paidDues : dues).filter(function (d) { return (finKind === "all" || kindOf(d) === finKind) && (!fq || (d.v.unit + " " + d.v.note + " " + (d.v.name || "")).toLowerCase().indexOf(fq) >= 0); });
  var finPages = Math.max(1, Math.ceil(shownDues.length / FIN_PAGE)), finPage = Math.min(Math.max(0, state.finPage || 0), finPages - 1);
  var rows = shownDues.slice(finPage * FIN_PAGE, (finPage + 1) * FIN_PAGE);
  var year = new Date().getFullYear();
  // collection summary: every day of a month (people pay every day) or every month of the year
  var nowD = new Date(), todayKey = dayKey(nowD), selKey = state.finMonth == null ? thisMonthKey() : state.finMonth;
  var selYear = Math.floor(selKey / 12), selMon = selKey % 12, dayCount = new Date(selYear, selMon + 1, 0).getDate();
  var perDay = [], todayTotal = 0, selTotal = 0;
  for (var di = 1; di <= dayCount; di++) perDay.push({ label: String(di), value: 0, tone: "yellow", title: "" });
  var rangeR = collRange(), ranged = !!rangeR, rangeDays = [], rangeMonths = [], rangeTotal = 0, rangeCount = 0, rangeLong = false;
  if (ranged) {
    var spanDays = Math.round((rangeR.to - rangeR.from) / 86400000) + 1;
    rangeLong = spanDays > 62;
    if (!rangeLong) for (var rd = 0; rd < spanDays; rd++) { var dd = new Date(rangeR.from.getFullYear(), rangeR.from.getMonth(), rangeR.from.getDate() + rd); rangeDays.push({ label: String(dd.getDate()), value: 0, tone: dayKey(dd) === todayKey ? "pink" : "yellow", title: "", key: dayKey(dd), d: dd }); }
  }
  var collM = state.collMethod || "all", collMethods = [];
  vals("payment").forEach(function (p) { var m = p.method || "Other"; if (collMethods.indexOf(m) < 0) collMethods.push(m); });
  vals("payment").forEach(function (p) {
    if (collM !== "all" && (p.method || "Other") !== collM) return;
    var pd = parseShort(p.date); if (!pd) return;
    var amt = Number(p.amount || 0);
    if (ranged && pd >= rangeR.from && pd <= rangeR.to) {
      rangeTotal += amt; rangeCount++;
      if (rangeLong) { var mk = pd.getFullYear() * 12 + pd.getMonth(); rangeMonths[mk] = (rangeMonths[mk] || 0) + amt; }
      else { var ri2 = Math.round((pd - rangeR.from) / 86400000); if (rangeDays[ri2]) rangeDays[ri2].value += amt; }
    }
    if (dayKey(pd) === todayKey) todayTotal += amt;
    if (pd.getFullYear() === selYear && pd.getMonth() === selMon) { perDay[pd.getDate() - 1].value += amt; selTotal += amt; }
  });
  perDay.forEach(function (x, i) {
    x.tone = (selKey === thisMonthKey() && i + 1 === nowD.getDate()) ? "pink" : "yellow";
    x.title = LONG_MONTHS[selMon] + " " + (i + 1) + ": " + peso(x.value);
  });
  rangeDays.forEach(function (x) { x.title = LONG_MONTHS[x.d.getMonth()] + " " + x.d.getDate() + ", " + x.d.getFullYear() + ": " + peso(x.value); });
  var rangeBars = [];
  if (ranged && rangeLong) for (var mk2 = rangeR.from.getFullYear() * 12 + rangeR.from.getMonth(); mk2 <= rangeR.to.getFullYear() * 12 + rangeR.to.getMonth(); mk2++) rangeBars.push({ label: MONTHS[mk2 % 12], value: Math.round(rangeMonths[mk2] || 0), tone: mk2 === thisMonthKey() ? "pink" : "yellow" });
  var perMonth = MONTHS.map(function (m, i) {
    var total = vals("payment").filter(function (p) { return monthOf(p.date) === year * 12 + i && (collM === "all" || (p.method || "Other") === collM); }).reduce(function (s, p) { return s + Number(p.amount || 0); }, 0);
    return { label: m, value: Math.round(total), tone: i === new Date().getMonth() ? "pink" : "yellow" };
  });
  var proofs = newest(list("proof")).filter(function (r) { return r.v.status === "Pending"; });
  // the payment desk: one resident/unit, and the unpaid charges ticked as paid
  var deskUnits = {}; open.forEach(function (d) { if (!deskUnits[d.v.unit]) deskUnits[d.v.unit] = d.v.name || ""; });
  var deskUnitIds = sortedUnits().map(function (u) { return u.id; }).filter(function (id) { return deskUnits[id] !== undefined; });
  Object.keys(deskUnits).forEach(function (id) { if (deskUnitIds.indexOf(id) < 0) deskUnitIds.push(id); });
  if (state.payUnit && deskUnits[state.payUnit] === undefined) { state.payUnit = ""; state.payDues = []; }
  var deskDues = open.filter(function (d) { return d.v.unit === state.payUnit; }).sort(function (x, y) { return Number(x.id) - Number(y.id); });
  state.payDues = (state.payDues || []).filter(function (id) { return deskDues.some(function (d) { return String(d.id) === String(id); }); });
  var deskTotal = deskDues.filter(function (d) { return state.payDues.indexOf(String(d.id)) >= 0; }).reduce(function (t, d) { return t + Number(d.v.amount || 0); }, 0);
  var deskPending = state.payUnit ? list("proof").filter(function (o) { return o.unit === state.payUnit && o.v.status === "Pending"; }).length : 0;
  var methods = payMethods();
  var rate = setting("dues_rate_sqm").rate;
  var verifyHtml = verifyPanel(proofs);
  var summaryHtml = '<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap"><div><h2 style="margin:0">Collection summary</h2><p class="hint" style="margin:4px 0 0">' +
      (ranged ? "Money collected from " + longDate(rangeR.from) + " to " + longDate(rangeR.to) + ", in pesos." : state.finView === "month" ? "Money collected each month of " + year + ", in pesos." : "Money collected each day of " + LONG_MONTHS[selMon] + " " + selYear + ", in pesos.") + '</p></div>' +
      '<div class="filters" style="padding:0"><button class="' + (state.finView !== "month" ? "active" : "") + '" onclick="set({finView:\'day\'})">Daily</button><button class="' + (state.finView === "month" ? "active" : "") + '" onclick="set({finView:\'month\'})">Monthly</button></div></div>' +
      '<div class="coll-tools"><select class="fin-kind" aria-label="Payment method" onchange="set({collMethod:this.value})"><option value="all">All payment methods</option>' + collMethods.map(function (m) { return '<option value="' + escAttr(m) + '"' + (collM === m ? " selected" : "") + ">" + esc(m) + "</option>"; }).join("") + '</select>' + '<label class="coll-date">From <input type="date" id="collFromInput" class="fin-date" value="' + escAttr(state.collFrom || "") + '" max="' + todayKey + '" onchange="set({collFrom:this.value})"></label><label class="coll-date">To <input type="date" id="collToInput" class="fin-date" value="' + escAttr(state.collTo || "") + '" max="' + todayKey + '" onchange="set({collTo:this.value})"></label>' + (ranged || state.collFrom || state.collTo ? '<button class="btn" type="button" onclick="set({collFrom:\'\',collTo:\'\'})">Clear dates</button>' : "") + '<button class="btn" type="button" onclick="collSeePayments()">See these payments</button></div>' +
      (ranged ? '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:12px 0 4px"><span style="font-size:13px;color:var(--muted)">Collected in this range: <b style="color:var(--ink,inherit)">' + peso(rangeTotal) + "</b> &middot; " + rangeCount + " payment" + (rangeCount === 1 ? "" : "s") + "</span></div>" : state.finView === "month" ? "" :
        '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:12px 0 4px"><button class="btn" style="min-height:32px;padding:0 12px" onclick="finMonthShift(-1)" aria-label="Previous month">&#8249;</button><b style="min-width:130px;text-align:center">' + LONG_MONTHS[selMon] + " " + selYear + '</b><button class="btn" style="min-height:32px;padding:0 12px" onclick="finMonthShift(1)" aria-label="Next month"' + (selKey >= thisMonthKey() ? " disabled" : "") + '>&#8250;</button>' +
        '<span style="font-size:13px;color:var(--muted)">Collected today: <b style="color:var(--ink,inherit)">' + peso(todayTotal) + "</b> &middot; This month: <b>" + peso(selTotal) + "</b></span></div>") +
      (ranged ? (rangeLong ? barChart(rangeBars, "₱") : dailyChart(rangeDays)) : state.finView === "month" ? barChart(perMonth, "₱") : dailyChart(perDay)) + "</div>";
  var logHtml = dayLogCard(dues);
  var chargesHtml = '<div class="card fin-charges" style="padding:0;overflow:hidden"><div class="filters" style="padding:14px 18px">' +
    '<button class="' + (state.finFilter === "unpaid" ? "active" : "") + '" onclick="set({finFilter:\'unpaid\',finPage:0})">Unpaid (' + open.length + ')</button><button class="' + (state.finFilter === "paid" ? "active" : "") + '" onclick="set({finFilter:\'paid\',finPage:0})">Paid (' + paidDues.length + ')</button><button class="' + (state.finFilter === "all" ? "active" : "") + '" onclick="set({finFilter:\'all\',finPage:0})">All (' + dues.length + ')</button>' +
    '<input type="search" id="finSearchInput" value="' + escAttr(state.finQ || "") + '" oninput="set({finQ:this.value,finPage:0})" placeholder="Search unit or description..." autocomplete="off" class="fin-search">' +
    '<select class="fin-kind" aria-label="Type of charge" onchange="set({finKind:this.value,finPage:0})">' + [["all", "All types"], ["dues", "Monthly dues"], ["parking", "Parking"], ["late", "Late charges"], ["other", "Other"]].map(function (k) { return '<option value="' + k[0] + '"' + (finKind === k[0] ? " selected" : "") + ">" + k[1] + "</option>"; }).join("") + '</select></div>' + lateWarnHtml(open) +
    tableRows(rows.map(function (r) {
      var d = r.v, od = !d.paid && isOverdue(d);
      var late = d.paid ? null : daysLate(d), chip = d.paid ? '<span class="chip good">Paid</span>' : od ? '<span class="chip bad">⚠ Overdue by ' + late + " day" + (late === 1 ? "" : "s") + "</span>" : late === 0 ? '<span class="chip warn">⚠ Due today</span>' : '<span class="chip warn">Unpaid</span>';
      var feeChip = d.paid ? "" : d.lateFeeId ? '<span class="chip bad">Late charge added</span>' : /^Late charge/.test(d.note || "") ? '<span class="chip bad">Late charge</span>' : "", remChip = d.paid || !remindedLabel(d) ? "" : '<span class="chip ' + (remindedRecently(d, 24) ? "good" : "") + '">' + esc(remindedLabel(d)) + "</span>";
      return '<tr' + (od ? ' class="row-late"' : "") + '><td class="nw" style="font-weight:700">' + esc(d.unit) + "</td><td>" + esc(d.note) + (billedOn(r.id, d) ? '<div class="cell-sub">Billed ' + esc(billedOn(r.id, d)) + "</div>" : "") + (feeChip || remChip ? '<div class="cell-sub row-tags">' + feeChip + remChip + "</div>" : "") + (d.paid ? '<div class="cell-sub">' + paidCell(paidInfo[r.id], d.paid).replace(/<\/?div[^>]*>/g, " ").replace(/<b>/g, "Paid by <b>") + "</div>" : "") + '</td><td class="nw" style="color:var(--muted)">' + esc(d.dueDate || "On receipt") + '</td><td class="nw"><b>' + peso(Number(d.amount)) + '</b><div style="margin-top:4px">' + chip + '</div></td><td><div class="row-actions">' +
        (d.paid ? "" : '<button class="btn primary" onclick="chooseDue(\'' + escAttr(r.id) + '\')">Collect</button><button class="btn" onclick="editDue(\'' + escAttr(r.id) + '\')">Edit</button><button class="btn" onclick="remindDue(\'' + escAttr(r.id) + '\')">' + (remindedLabel(d) ? "Remind again" : "Remind") + "</button>") +
        '<button class="btn danger" onclick="deleteDue(\'' + escAttr(r.id) + '\')">Delete</button></div></td></tr>';
    }), ["UNIT", "FOR", "DUE", "AMOUNT", "ACTIONS"], dues.length ? (fq ? "No charge matches your search." : "Nothing unpaid. Everyone is up to date.") : "No charges yet. Use “Bill monthly dues” or “Add charge”.") + (shownDues.length > FIN_PAGE ? pagerHtml(shownDues.length, finPage, FIN_PAGE, "goFinPage") : "") + "</div>";
  var unitsHtml = unitDuesCard();
  var duesSetHtml = '<div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Dues settings</h2><p class="hint" style="margin:0">Dues are charged <b>per square meter</b>. Each unit pays its floor area × this rate every month, so “Bill monthly dues” works out every unit\'s amount by itself. Set a unit\'s floor area under Units. You can still change the amount of one unit\'s charge with “Edit”.</p>' +
    '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap"><label class="fl" style="width:200px">Monthly dues per sqm (₱)<input id="duesRate" type="number" min="0" step="0.01" value="' + escAttr(state.duesDraft != null ? state.duesDraft : (rate || "")) + '" oninput="state.duesDraft=this.value;duesPreview()"></label><button class="btn primary" onclick="saveDuesRate()">Save rate</button>' +
    '<span style="font-size:13px;color:var(--muted)">Current: <b>' + (rate ? peso(rate) + " per sqm" : "not set yet") + '</b></span></div>' +
    '<label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" ' + (state.duesRecalc === false ? "" : "checked") + ' onchange="state.duesRecalc=this.checked"> When I save a new rate, also update the unpaid monthly dues to it</label>' +
    duesCalcHtml() +
    '<div id="duesPreview">' + duesPreviewHtml(state.duesDraft != null ? state.duesDraft : rate) + "</div>" +
    lateFeeSettingsHtml() + '</div>';
  var motorHtml = parkRatesCard();
  var deskHtml = '<div class="card" id="payDesk" style="display:flex;flex-direction:column;gap:10px"><h2>Record payment</h2>' +
    '<p class="hint" style="margin:0">The resident paid at the office or online but did not update the dashboard? Record it here. The charges you tick are marked paid and the resident\'s dues go down right away.</p>' +
    '<label class="fl">Resident / unit<select onchange="choosePayUnit(this.value)"><option value="">Select a unit with unpaid charges</option>' + deskUnitIds.map(function (id) {
      return '<option value="' + escAttr(id) + '" ' + (state.payUnit === id ? "selected" : "") + ">" + esc(id) + (deskUnits[id] ? " — " + esc(deskUnits[id]) : "") + "</option>";
    }).join("") + "</select></label>" +
    (state.payUnit ? '<div class="fl"><span>Charges that were paid</span>' + deskDues.map(function (d) {
      var on = state.payDues.indexOf(String(d.id)) >= 0;
      return '<label style="display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13.5px;font-weight:600;color:var(--ink,inherit);cursor:pointer"><input type="checkbox" style="width:18px;height:18px;min-height:0;padding:0;margin:0;flex:none;accent-color:#6C5CC7" ' + (on ? "checked" : "") + " onchange=\"togglePayDue('" + escAttr(d.id) + "',this.checked)\"><span style=\"flex:1\">" + esc(d.v.note) + '</span><b>' + peso(Number(d.v.amount)) + "</b></label>";
    }).join("") + "</div>" : "") +
    (deskPending ? '<div class="chip warn" style="white-space:normal;line-height:1.4">This unit also sent ' + deskPending + " payment" + (deskPending > 1 ? "s" : "") + ' for checking. The matching one is closed when you record this, so it is not counted twice.</div>' : "") +
    '<label class="fl">Paid by<select onchange="state.payMethod=this.value">' + methods.map(function (m) { return "<option " + ((state.payMethod || PAY_OFFICE) === m.name ? "selected" : "") + ">" + esc(m.name) + "</option>"; }).join("") + "</select></label>" +
    '<label class="fl">Reference no. (optional)<input id="payRef" value="' + escAttr(state.payRef) + '" oninput="state.payRef=this.value"></label>' +
    '<label class="fl">Date paid<input type="date" id="payDate" max="' + dayKey(new Date()) + '" value="' + escAttr(state.payDate || dayKey(new Date())) + '" onchange="state.payDate=this.value"></label>' +
    '<div class="fl"><span>Photo of proof (optional)</span>' + (state.payImage ? '<div class="pay-photo"><img alt="Proof of payment" src="' + escAttr(state.payImage) + '"><div><button type="button" class="btn" onclick="viewImage(state.payImage,\'Proof of payment\')">View</button><button type="button" class="btn" onclick="payPhotoPick()">Change</button><button type="button" class="btn" onclick="payPhotoClear()">Remove</button></div></div>' : '<div><button type="button" class="btn" onclick="payPhotoPick()">+ Add photo</button></div><small class="hint" style="margin:0">A picture of the receipt, deposit slip or screenshot. It is kept with the payment.</small>') + "</div>" +
    '<div class="kv" style="font-size:13px">' + (state.payUnit ? "<span>Charges ticked</span><b>" + state.payDues.length + "</b><span>Total received</span><b>" + peso(deskTotal) + "</b>" : '<span style="grid-column:1/-1">Choose a unit to begin.</span>') + "</div>" +
    '<button class="btn primary" onclick="recordPayment()">Record payment &amp; update dues</button></div>';
  var dailyExpHtml = dailyExpensesCard();
  var receiptsHtml = '<div class="card" style="display:flex;flex-direction:column;gap:8px"><h2>Provisional receipts</h2>' +
    (pays.slice(0, 6).map(function (r) {
      var p = r.v, pr = list("proof").filter(function (x) { return x.v.receiptNo === p.receiptNo && x.v.image; })[0];
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-top:1px solid var(--border2)"><span style="font-size:13px"><b>' + esc(p.receiptNo) + "</b> · " + esc(p.unit) + " · " + peso(Number(p.amount)) + '<br><span style="color:var(--muted);font-size:12px">' + esc(p.method || "") + " · " + esc(p.date || "") + '</span></span><span style="display:flex;gap:6px">' + (pr ? '<button class="btn" style="min-height:30px;padding:0 10px;font-size:12px" onclick="viewProofImage(\'' + escAttr(pr.id) + '\')">Photo</button>' : "") + '<button class="btn" style="min-height:30px;padding:0 10px;font-size:12px" onclick="receiptFor(\'payment\',\'' + escAttr(r.id) + '\')">Provisional receipt</button></span></div>';
    }).join("") || '<p class="hint" style="margin:0">No payments recorded yet.</p>') +
    '<button class="btn" onclick="set({finTab:\'payments\',payPage:0})">See all payments</button></div>';
  var pcCount = payCheckList().length;
  /* Five sections that follow the life of a charge: see the state of things (Overview), collect and verify payments (Collect),
     bill residents (Billing), look things up (Records) and set the rules (Setup). Each section has its own small tabs. */
  var SEC = [["overview", "Overview", ["overview"]], ["collect", "Collect", ["verify", "paycheck", "pay"]], ["billing", "Billing", ["charges", "units"]], ["records", "Records", ["payments", "daily"]], ["setup", "Setup", ["settings", "parking", "paymethods", "import"]]];
  var tab = state.finTab || "overview";
  var sec = SEC.filter(function (x) { return x[2].indexOf(tab) >= 0; })[0];
  if (!sec) { sec = SEC[0]; tab = "overview"; }
  var todo = proofs.length + pcCount;
  var secHome = function (x) { return x[0] === "collect" ? (proofs.length ? "verify" : pcCount ? "paycheck" : "pay") : x[2][0]; };
  var tabLabels = { overview: "Overview", verify: "To verify" + (proofs.length ? " (" + proofs.length + ")" : ""), paycheck: "Payment check" + (pcCount ? " (" + pcCount + ")" : ""), pay: "Record payment", charges: "Charges (" + open.length + " unpaid)", units: "Unit dues", payments: "Payments & receipts", daily: "Daily log", settings: "Dues & late charge", parking: "Parking rates", paymethods: "Payment options", import: "Import" };
  var tools = sec[0] === "overview" ? '<button class="btn" onclick="set({finTab:\'pay\'})">Record payment</button><button class="btn primary" onclick="billDues()">Bill monthly dues</button>'
    : sec[0] === "billing" ? '<button class="btn primary" onclick="billDues()">Bill monthly dues</button><button class="btn" onclick="remindAll()">Send reminders</button><button class="btn" onclick="chargeForm()">Add charge</button>'
    : sec[0] === "records" ? '<button class="btn" onclick="exportPayments()">Export payments (.csv)</button><button class="btn" onclick="exportDues()">Export dues (.csv)</button>' : "";
  var tabBar = '<div class="fin-nav">' + subNav(SEC.map(function (x) { return [secHome(x), x[1], x[0] === "collect" ? (todo || "") : x[0] === "billing" ? open.length : "", x[0] === "collect" && todo > 0]; }), secHome(sec), "finTab", tools) +
    '</div>' + (sec[2].length > 1 ? '<div class="subnav fin-sub"><div class="seg small" role="tablist">' + sec[2].map(function (id) { return '<button type="button" role="tab" aria-selected="' + (id === tab) + '" class="' + (id === tab ? "on" : "") + '" onclick="set({finTab:\'' + id + '\'})"><span>' + tabLabels[id] + "</span></button>"; }).join("") + "</div></div>" : "");

  // Overview: where things stand, what needs you, and how a payment moves
  var overdueList = open.filter(function (d) { return isOverdue(d.v); });
  var overdueSum = overdueList.reduce(function (t, d) { return t + Number(d.v.amount || 0); }, 0);
  var tiles = '<div class="stat-row">' +
    statBtn(peso(monthEarnings()), "Collected this month", "good", false, "set({finTab:'payments',payPage:0})") +
    statBtn(peso(outstanding), "Outstanding · " + Object.keys(unpaidUnits).length + " unit" + (Object.keys(unpaidUnits).length === 1 ? "" : "s"), outstanding ? "warn" : "", false, "set({finTab:'charges',finFilter:'unpaid',finPage:0})") +
    statBtn(peso(overdueSum), "Overdue · " + overdueList.length + " charge" + (overdueList.length === 1 ? "" : "s"), overdueList.length ? "warn" : "", false, "set({finTab:'charges',finFilter:'unpaid',finPage:0})") +
    statBtn(String(todo), "Waiting for you", todo ? "warn" : "", false, "set({finTab:'" + (proofs.length ? "verify" : "paycheck") + "'})") + "</div>";
  var fxCard = function (tone, title, text, acts) { return '<div class="fx-card ' + tone + '"><span class="fx-ico">' + icon("fin") + '</span><div class="fx-main"><b>' + title + "</b><small>" + text + '</small></div><div class="fx-act">' + acts + "</div></div>"; };
  var plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };
  var attn = [];
  if (proofs.length) attn.push(fxCard("warn", plural(proofs.length, "payment") + " to verify", "Residents sent their payment details. Check the reference and photo, then post.", '<button class="btn primary" onclick="set({finTab:\'verify\'})">Verify now</button>'));
  if (pcCount) attn.push(fxCard("warn", plural(pcCount, "charge") + " to check", "Due or past due with no payment on record. Confirm with the resident whether they paid.", '<button class="btn primary" onclick="set({finTab:\'paycheck\',pcPage:0})">Check them</button>'));
  if (overdueList.length) attn.push(fxCard("bad", plural(overdueList.length, "overdue charge") + " · " + peso(overdueSum), overdueList.filter(function (d) { return !remindedRecently(d.v, 24); }).length + " not reminded in the last 24 hours.", '<button class="btn" onclick="set({finTab:\'charges\',finFilter:\'unpaid\',finPage:0})">View them</button><button class="btn primary" onclick="remindAll()">Send reminders</button>'));
  if (!attn.length) attn.push(fxCard("good", "All caught up", "Nothing is waiting to be verified, and no charge is overdue.", ""));
  var attnHtml = '<div class="fx-group"><div class="fx-head"><h2>Needs your attention</h2></div>' + attn.join("") + "</div>";
  var paidThisMonth = pays.filter(function (r) { return monthOf(r.v.date) === thisMonthKey(); }).length;
  var step = function (n, title, text, js) { return (js ? '<button type="button" class="fin-step" onclick="' + js + '">' : '<div class="fin-step">') + '<i>' + n + "</i><b>" + title + "</b><small>" + text + "</small>" + (js ? "</button>" : "</div>"); };
  var flowHtml = '<div class="card fin-flow"><h2>How a payment moves</h2><p class="hint" style="margin:4px 0 12px">Residents pay outside the system. The system records it only after the administrator verifies it.</p><div class="fin-steps">' +
    step(1, "Charge billed", plural(open.length, "charge") + " unpaid", "set({finTab:'charges',finFilter:'unpaid',finPage:0})") +
    step(2, "Resident pays and sends the reference", "Office, bank or e-wallet, then reference no. and photo", "") +
    step(3, "Administrator verifies", proofs.length ? proofs.length + " waiting" : "Nothing waiting", "set({finTab:'verify'})") +
    step(4, "Provisional receipt issued", paidThisMonth + " this month", "set({finTab:'payments',payPage:0})") + "</div></div>";
  var infoCard = function (title, hint, inner) { return '<div class="card"><h2>' + title + '</h2><p class="hint" style="margin:4px 0 12px">' + hint + "</p>" + inner + "</div>"; };
  var payMethodsHtml = infoCard("Payment options", "How residents can pay. Residents pay outside the system, then send the reference number so the administrator can verify it. Residents see the options that are on.",
    methods.map(function (m) { return '<div class="am-row"><div><b>' + esc(m.name) + "</b><small>" + esc(m.details || "") + '</small></div><span class="chip ' + (m.enabled ? "good" : "") + '">' + (m.enabled ? "On" : "Off") + "</span></div>"; }).join("") +
    '<div style="margin-top:12px"><button class="btn primary" onclick="payMethodsForm()">Edit payment options</button></div>');
  var importHtml = infoCard("Import from Excel or CSV", "Already keep your charges or payment history in a file? Bring it in instead of typing each row.",
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" onclick="rhImport(\'charges\')">Import charges</button><button class="btn" onclick="rhImport(\'payments\')">Import payments received</button></div>');

  var body = tab === "overview" ? tiles + '<div style="margin-top:16px">' + attnHtml + '</div><div style="margin-top:16px">' + summaryHtml + "</div><div style=\"margin-top:16px\">" + flowHtml + "</div>"
    : tab === "verify" ? verifyHtml
    : tab === "paycheck" ? (pcCount ? payCheckPanel(0) : '<div class="card"><h2>Payment check</h2><p class="hint" style="margin:6px 0 0">Nothing to check right now. Every charge that is due has a payment, or the resident has already sent their details.</p></div>')
    : tab === "pay" ? '<div class="fin-grid" style="margin-top:0"><div class="fin-main">' + deskHtml + '</div><aside class="fin-side">' + receiptsHtml + "</aside></div>"
    : tab === "charges" ? chargesHtml + chargeTypesCard(dues)
    : tab === "units" ? unitsHtml
    : tab === "payments" ? finPaymentsHtml(pays)
    : tab === "daily" ? '<div class="fin-grid" style="margin-top:0"><div class="fin-main">' + logHtml + '</div><aside class="fin-side">' + dailyExpHtml + "</aside></div>"
    : tab === "settings" ? '<div class="fin-main">' + duesSetHtml + "</div>"
    : tab === "parking" ? '<div class="fin-main">' + motorHtml + "</div>"
    : tab === "paymethods" ? payMethodsHtml : importHtml;
  return tabBar + body;
}
// Opens Records > Payments with the month and payment method that the collection summary is showing.
function collSeePayments() {
  var m = state.collMethod || "all", r = collRange();
  if (r) { set({ finTab: "payments", payPage: 0, payMethodF: m, payMonthF: "all", payFromF: dayKey(r.from), payToF: dayKey(r.to) }); return; }
  var k = state.finView === "month" ? "all" : String(state.finMonth == null ? thisMonthKey() : state.finMonth);
  set({ finTab: "payments", payPage: 0, payMethodF: m, payMonthF: k, payFromF: "", payToF: "" });
}
// The dates picked on the collection summary as a range: { from, to } (a missing end defaults to today, or 30 days before the other end). null when none is picked.
function isoDate(t) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
function longDate(d) { return LONG_MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear(); }
function collRange() {
  var f = isoDate(state.collFrom), t = isoDate(state.collTo), n = new Date(); n.setHours(0, 0, 0, 0);
  if (!f && !t) return null;
  if (f && !t) t = n; else if (!f && t) f = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 29);
  if (f > t) { var x = f; f = t; t = x; }
  return { from: f, to: t };
}
// Goes to another page of the payments list (Records > Payments & receipts).
function goPayPage(n) { state.payPage = Math.max(0, n); render(); }
// Records > Payments & receipts: every verified payment with its provisional receipt, searchable and in pages.
function finPaymentsHtml(pays) {
  var q = (state.payQ || "").trim().toLowerCase(), SIZE = 10, proofs = list("proof");
  var pm = state.payMethodF || "all", pmo = state.payMonthF || "all", pf = isoDate(state.payFromF), pt = isoDate(state.payToF);
  var methodsUsed = [], monthsUsed = [];
  pays.forEach(function (r) { var m = r.v.method || "Other"; if (methodsUsed.indexOf(m) < 0) methodsUsed.push(m); var k = monthOf(r.v.date); if (k != null && !isNaN(k) && monthsUsed.indexOf(k) < 0) monthsUsed.push(k); });
  monthsUsed.sort(function (a, b) { return b - a; });
  var all = pays.filter(function (r) { var p = r.v; return (pm === "all" || (p.method || "Other") === pm) && (pmo === "all" || String(monthOf(p.date)) === pmo) && (!(pf || pt) || (function () { var d = parseShort(p.date); return !!d && (!pf || d >= pf) && (!pt || d <= pt); })()) && (!q || [p.receiptNo, p.unit, p.payer, p.forText, p.method, p.reference].join(" ").toLowerCase().indexOf(q) >= 0); });
  var pages = Math.max(1, Math.ceil(all.length / SIZE)), pg = Math.min(Math.max(0, state.payPage || 0), pages - 1), rows = all.slice(pg * SIZE, (pg + 1) * SIZE);
  var total = all.reduce(function (s, r) { return s + Number(r.v.amount || 0); }, 0);
  return '<div class="card" style="padding:0;overflow:hidden"><div class="filters" style="padding:14px 18px"><input type="search" id="payLogSearch" value="' + escAttr(state.payQ || "") + '" oninput="set({payQ:this.value,payPage:0})" placeholder="Search receipt no., unit, name or reference..." autocomplete="off" class="fin-search" style="flex:1 1 260px;max-width:440px">' +
    '<select class="fin-kind" aria-label="Paid through" onchange="set({payMethodF:this.value,payPage:0})"><option value="all">All payment methods</option>' + methodsUsed.map(function (m) { return '<option value="' + escAttr(m) + '"' + (pm === m ? " selected" : "") + ">" + esc(m) + "</option>"; }).join("") + "</select>" +
    '<select class="fin-kind" aria-label="Month" onchange="set({payMonthF:this.value,payPage:0})"><option value="all">All months</option>' + monthsUsed.map(function (k) { return '<option value="' + k + '"' + (pmo === String(k) ? " selected" : "") + ">" + LONG_MONTHS[k % 12] + " " + Math.floor(k / 12) + "</option>"; }).join("") + '</select><label class="coll-date">From <input type="date" id="payFromInput" class="fin-date" value="' + escAttr(state.payFromF || "") + '" onchange="set({payFromF:this.value,payPage:0})"></label><label class="coll-date">To <input type="date" id="payToInput" class="fin-date" value="' + escAttr(state.payToF || "") + '" onchange="set({payToF:this.value,payPage:0})"></label>' + (pf || pt ? '<button class="btn" type="button" onclick="set({payFromF:\'\',payToF:\'\',payPage:0})">Clear dates</button>' : "") + '<span class="hint" style="margin:0 0 0 auto">' + all.length + " payment" + (all.length === 1 ? "" : "s") + " · " + peso(total) + "</span></div>" +
    tableRows(rows.map(function (r) {
      var p = r.v, pr = proofs.filter(function (x) { return x.v.receiptNo === p.receiptNo && x.v.image; })[0];
      return '<tr><td class="nw"><b>' + esc(p.receiptNo || "—") + '</b><div class="cell-sub">' + esc(p.date || "") + '</div></td><td class="nw" style="font-weight:700">' + esc(p.unit) + (p.payer ? '<div class="cell-sub" style="font-weight:400">' + esc(p.payer) + "</div>" : "") + "</td><td>" + esc(p.forText || "") + "</td><td>" + paidCell(p, true) + '</td><td class="nw"><b>' + peso(Number(p.amount || 0)) + '</b></td><td><div class="row-actions">' +
        (pr ? '<button class="btn" onclick="viewProofImage(\'' + escAttr(pr.id) + '\')">Photo</button>' : "") + '<button class="btn" onclick="receiptFor(\'payment\',\'' + escAttr(r.id) + '\')">Provisional receipt</button></div></td></tr>';
    }), ["PROVISIONAL RECEIPT", "UNIT", "PAID FOR", "PAID THROUGH", "AMOUNT", "ACTIONS"], pays.length ? "No payment matches your search or filters." : "No payments recorded yet. A payment appears here after you verify it.") +
    (all.length > SIZE ? pagerHtml(all.length, pg, SIZE, "goPayPage") : "") + "</div>";
}
// "Unit dues and payments": every unit's floor area, monthly dues (area x rate), billed, paid and balance, all computed from the records.
// Change a unit's floor area right from the Finance table. The monthly dues follow it automatically (area × rate per sqm).
function editUnitArea(unit) {
  var u = unitRec(unit) || {}, rate = Number(setting("dues_rate_sqm").rate) || 0;
  openForm({
    title: "Unit size and due day · " + unit,
    intro: "Each unit has its own due day, so payments come in on different days of the month. Each unit pays by its floor area, so units of different sizes pay different amounts. Monthly dues = floor area × " + (rate ? peso(rate) + " per sqm" : "the rate per sqm (set it first under Dues settings)") + ".",
    fields: [
      { name: "area", label: "Floor area (sqm)", type: "number", step: "0.01", value: u.area || "", placeholder: "e.g. 45" },
      { name: "dueDay", label: "Dues are due on day (1 to 31)", type: "number", step: "1", value: u.dueDay || "", placeholder: "e.g. 15" },
      { name: "recalc", label: "Charges not paid yet", type: "select", options: ["Recalculate the unpaid monthly dues with the new size", "Keep them as billed"], value: "Recalculate the unpaid monthly dues with the new size" }
    ],
    submit: "Save",
    onSubmit: async function (d) {
      var area = parseFloat(d.area);
      if (!(area > 0)) return { error: "Enter the floor area in square meters, e.g. 45." };
      var dueDay = d.dueDay === "" || d.dueDay == null ? "" : parseInt(d.dueDay, 10);
      if (dueDay !== "" && !(dueDay >= 1 && dueDay <= 31)) return { error: "The due day is a day of the month from 1 to 31." };
      await put("unit", unit, unit, Object.assign({}, u, { unit: unit, area: area, dueDay: dueDay }));
      var n = 0;
      if (rate > 0 && String(d.recalc).indexOf("Recalculate") === 0) {
        var open = list("due").filter(function (r) { return r.v.unit === unit && !r.v.paid && Number(r.v.area) > 0 && Number(r.v.rate) > 0; });
        for (var i = 0; i < open.length; i++) {
          await put("due", open[i].id, unit, Object.assign({}, open[i].v, { area: area, rate: rate, amount: Math.round(area * rate * 100) / 100 }));
          n++;
        }
      }
      logAct("Unit size set, " + unit + ": " + area + " sqm" + (n ? " (" + n + " unpaid monthly charge" + (n === 1 ? "" : "s") + " updated)" : ""), "Units");
      toast(unit + " is now " + area + " sqm" + (rate ? ", monthly dues " + peso(Math.round(area * rate * 100) / 100) : "") + (n ? ". " + n + " unpaid monthly charge" + (n === 1 ? "" : "s") + " updated." : "."));
    }
  });
}
/* ---------- price calculator (Dues settings) ----------
   Dues are billed per month, but the calculator can quote and show a price per day, per month or per year.
   Per day = per year / 365, per month = per year / 12. */
var CALC_PERIODS = [["day", "Per day"], ["month", "Per month"], ["year", "Per year"]];
function toMonthly(x, period) { return period === "day" ? x * 365 / 12 : period === "year" ? x / 12 : x; }
function fromMonthly(x, period) { return period === "day" ? x * 12 / 365 : period === "year" ? x * 12 : x; }
function calcNum(v) { var n = parseFloat(String(v == null ? "" : v).replace(/,/g, "")); return isFinite(n) ? n : NaN; }
function calcRound(n, d) { var f = Math.pow(10, d == null ? 2 : d); return Math.round(n * f) / f; }
function calcState() { if (!state.calc) state.calc = { mode: "cost", period: "month", area: "", rate: null, total: "", unit: "" }; return state.calc; }
// The rate field when nobody typed in it yet: the saved rate, expressed for the chosen period.
function calcRateValue(c) {
  if (c.rate != null) return c.rate;
  var saved = Number(setting("dues_rate_sqm").rate) || 0, draft = calcNum(state.duesDraft);
  var base = draft > 0 ? draft : saved;
  return base > 0 ? String(calcRound(fromMonthly(base, c.period), 4)) : "";
}
// The numbers shown in the result area for the current inputs.
function calcCompute() {
  var c = calcState(), area = calcNum(c.area), total = calcNum(c.total), rate = calcNum(calcRateValue(c)), per = c.period;
  var pl = per === "day" ? "day" : per === "year" ? "year" : "month", out = { tiles: [], main: null, useRate: 0, note: "" };
  function tiles(monthly) { return [["Per day", monthly * 12 / 365], ["Per month", monthly], ["Per quarter", monthly * 3], ["Per year", monthly * 12]]; }
  if (c.mode === "cost") {
    if (!(area > 0) || !(rate > 0)) { out.note = "Enter the size and the price per square meter."; return out; }
    var amt = area * rate, monthly = toMonthly(amt, per);
    out.main = { label: "A " + calcRound(area, 2) + " sqm unit pays", value: peso(calcRound(amt, 2)), sub: "per " + pl + " at " + peso(rate) + " per sqm per " + pl };
    out.tiles = tiles(monthly).map(function (t) { return [t[0], peso(calcRound(t[1], 2))]; });
    out.useRate = toMonthly(rate, per); out.note = "Every unit pays its own size × the rate, so a bigger unit pays more.";
  } else if (c.mode === "rate") {
    if (!(area > 0) || !(total > 0)) { out.note = "Enter the total amount and the size."; return out; }
    var r = total / area, rm = toMonthly(r, per);
    out.main = { label: "Price per square meter", value: peso(calcRound(r, 2)), sub: "per sqm per " + pl + " (" + peso(total) + " ÷ " + calcRound(area, 2) + " sqm)" };
    out.tiles = [["Per sqm per day", rm * 12 / 365], ["Per sqm per month", rm], ["Per sqm per year", rm * 12]].map(function (t) { return [t[0], peso(calcRound(t[1], 2))]; });
    out.useRate = rm; out.note = "Use this when you know what a whole unit should pay and want the rate that gives it.";
  } else {
    if (!(total > 0) || !(rate > 0)) { out.note = "Enter the budget and the price per square meter."; return out; }
    var sq = total / rate;
    out.main = { label: "Size that fits the budget", value: calcRound(sq, 2) + " sqm", sub: peso(total) + " per " + pl + " ÷ " + peso(rate) + " per sqm" };
    out.tiles = [["Budget per month", peso(calcRound(toMonthly(total, per), 2))], ["Budget per year", peso(calcRound(toMonthly(total, per) * 12, 2))], ["Rate per sqm per month", peso(calcRound(toMonthly(rate, per), 2))]];
    out.useRate = toMonthly(rate, per); out.note = "How big a unit can be for a given amount at this rate.";
  }
  return out;
}
function calcOutHtml() {
  var o = calcCompute(), c = calcState();
  if (!o.main) return '<div class="calc-empty">' + esc(o.note) + "</div>";
  return '<div class="calc-main"><small>' + esc(o.main.label) + "</small><b>" + esc(o.main.value) + "</b><span>" + esc(o.main.sub) + "</span></div>" +
    '<div class="calc-tiles">' + o.tiles.map(function (t) { return '<div class="calc-tile"><small>' + esc(t[0]) + "</small><b>" + esc(t[1]) + "</b></div>"; }).join("") + "</div>" +
    '<div class="calc-foot"><span>' + esc(o.note) + "</span>" + (o.useRate > 0 ? '<button class="btn" onclick="calcUseRate()">Use ' + peso(calcRound(o.useRate, 2)) + " per sqm as the monthly rate</button>" : "") + "</div>";
}
function duesCalcHtml() {
  var c = calcState(), pl = c.period;
  var modes = [["cost", "Dues for a size"], ["rate", "Rate from a total"], ["size", "Size from a budget"]];
  var plural = pl === "day" ? "day" : pl === "year" ? "year" : "month";
  function field(label, key, val, ph, extra) { return '<label class="fl">' + label + '<input type="number" min="0" step="any" inputmode="decimal" value="' + escAttr(val) + '" placeholder="' + ph + '" oninput="calcIn(\'' + key + '\',this.value)"' + (extra || "") + "></label>"; }
  var units = sortedUnits().filter(function (u) { return Number(u.v.area) > 0; });
  var unitPick = '<label class="fl">Or use a unit\'s size<select onchange="calcPickUnit(this.value)"><option value="">Pick a unit</option>' + units.map(function (u) { return '<option value="' + escAttr(u.id) + '"' + (c.unit === u.id ? " selected" : "") + ">" + esc(u.id) + " · " + Number(u.v.area) + " sqm</option>"; }).join("") + "</select></label>";
  var fields = c.mode === "cost" ? field("Size (sqm)", "area", c.area, "e.g. 45", ' id="calcArea"') + unitPick + field("Price per sqm (₱ per " + plural + ")", "rate", calcRateValue(c), "e.g. 100")
    : c.mode === "rate" ? field("Total amount (₱ per " + plural + ")", "total", c.total, "e.g. 4500") + field("Size (sqm)", "area", c.area, "e.g. 45", ' id="calcArea"') + unitPick
    : field("Budget (₱ per " + plural + ")", "total", c.total, "e.g. 4500") + field("Price per sqm (₱ per " + plural + ")", "rate", calcRateValue(c), "e.g. 100");
  return '<div class="calc"><div class="calc-head"><div><b>Price calculator</b><span>Work out dues for any size, per day, month or year. Nothing is saved until you press the button at the bottom.</span></div></div>' +
    '<div class="calc-tabs" role="tablist">' + modes.map(function (m) { return '<button role="tab" aria-selected="' + (c.mode === m[0]) + '" class="' + (c.mode === m[0] ? "on" : "") + '" onclick="calcSetMode(\'' + m[0] + '\')">' + m[1] + "</button>"; }).join("") + "</div>" +
    '<div class="calc-per"><span>Quote the price</span>' + CALC_PERIODS.map(function (p) { return '<button class="' + (c.period === p[0] ? "on" : "") + '" onclick="calcSetPeriod(\'' + p[0] + '\')">' + p[1].replace("Per ", "per ") + "</button>"; }).join("") + "</div>" +
    '<div class="calc-grid">' + fields + '</div><div id="calcOut" class="calc-out">' + calcOutHtml() + "</div></div>";
}
function calcSetMode(m) { calcState().mode = m; render(); }
function calcSetPeriod(p) { var c = calcState(); c.period = p; c.rate = null; render(); }
function calcIn(key, v) { var c = calcState(); c[key] = v; if (key === "area") c.unit = ""; var el = document.getElementById("calcOut"); if (el) el.innerHTML = calcOutHtml(); }
function calcPickUnit(id) { var c = calcState(), u = unitRec(id); c.unit = id; c.area = u && u.area ? String(u.area) : ""; render(); }
function calcUseRate() {
  var o = calcCompute(); if (!(o.useRate > 0)) return;
  state.duesDraft = String(calcRound(o.useRate, 2));
  toast("Rate of " + peso(calcRound(o.useRate, 2)) + " per sqm per month is ready. Press “Save rate” to keep it.");
  render();
}
// The table under the calculator: what each unit size pays at the rate in the box, per day, month and year.
function duesPreviewHtml(raw) {
  var rate = parseFloat(raw), units = sortedUnits();
  if (!(rate > 0)) return '<p class="hint" style="margin:0">Type the monthly price per square meter above to see what every unit size will pay. It is worked out automatically (floor area × price).</p>';
  var groups = {}, none = 0, total = 0;
  units.forEach(function (r) { var a = Number(r.v.area) || 0; if (!(a > 0)) { none++; return; } groups[a] = (groups[a] || 0) + 1; total += Math.round(a * rate * 100) / 100; });
  var sizes = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; });
  var rows = sizes.map(function (a) {
    var m = Math.round(a * rate * 100) / 100;
    return '<tr><td style="font-weight:700">' + a + ' sqm</td><td>' + a + " × " + peso(rate) + '</td><td>' + peso(calcRound(m * 12 / 365, 2)) + '</td><td style="font-weight:700">' + peso(m) + "</td><td>" + peso(calcRound(m * 12, 2)) + "</td><td style=\"color:var(--muted)\">" + groups[a] + " unit" + (groups[a] === 1 ? "" : "s") + "</td></tr>";
  }).join("");
  return '<div style="border:1px solid var(--border2);border-radius:14px;overflow:hidden"><div style="padding:10px 14px;font-size:13px;font-weight:700;background:var(--soft,rgba(120,115,217,.08))">Dues by unit size · ' + peso(rate) + ' per sqm per month</div>' +
    (rows ? '<div style="max-height:240px;overflow:auto"><table><thead><tr><th>SIZE</th><th>CALCULATION</th><th>PER DAY</th><th>PER MONTH</th><th>PER YEAR</th><th>UNITS</th></tr></thead><tbody>' + rows + "</tbody></table></div>" : '<p class="hint" style="margin:10px 14px">No unit has a floor area yet. Set it with “Edit size” in the table above.</p>') +
    '<div style="padding:10px 14px;font-size:13px;color:var(--muted)">All units: <b style="color:inherit">' + peso(total) + "</b> per month · <b style=\"color:inherit\">" + peso(calcRound(total * 12, 2)) + "</b> per year · " + peso(calcRound(total * 12 / 365, 2)) + " per day" + (none ? " · " + none + " unit" + (none === 1 ? " has" : "s have") + " no size yet" : "") + "</div></div>";
}
function duesPreview() { var el = document.getElementById("duesPreview"); if (el) el.innerHTML = duesPreviewHtml(state.duesDraft); }
// Saves the dues rate per sqm; optionally brings the unpaid monthly dues (billed from floor area) up to the new rate.
function saveDuesRate() {
  var n = parseFloat(state.duesDraft);
  if (!(n > 0)) return toast("Enter an amount above zero.");
  act(async function () {
    await put("setting", "dues_rate_sqm", "", { rate: n });
    var k = 0;
    if (state.duesRecalc !== false) {
      var open = list("due").filter(function (r) { return !r.v.paid && Number(r.v.area) > 0 && Number(r.v.rate) > 0 && Number(r.v.rate) !== n; });
      for (var i = 0; i < open.length; i++) { await put("due", open[i].id, open[i].v.unit, Object.assign({}, open[i].v, { rate: n, amount: Math.round(Number(open[i].v.area) * n * 100) / 100 })); k++; }
    }
    logAct("Monthly dues per sqm set to " + peso(n) + (k ? " (" + k + " unpaid monthly charge" + (k === 1 ? "" : "s") + " updated)" : ""), "Finance");
    state.duesDraft = null;
    toast("Monthly dues per sqm saved." + (k ? " " + k + " unpaid monthly charge" + (k === 1 ? "" : "s") + " updated to the new rate." : ""));
  });
}
// Reminders: the resident sees "Reminder from the office" under Notifications until the charge is paid.
var REMIND_DEFAULT = "Please settle your dues when you can. Thank you!";
// Unpaid charges that are overdue, due within "days" days, or have no due date.
function remindCandidates(days) {
  var today = Date.now();
  return list("due").filter(function (r) {
    if (r.v.paid) return false;
    if (remindedRecently(r.v, 24)) return false;   // already reminded today: not again
    if (!r.v.dueDate) return true;
    var d = parseShort(r.v.dueDate); return !d || d.getTime() - today < days * 86400000;
  });
}
// Reminds one unit about one charge. The office can edit the message the resident sees.
function remindDue(id) {
  var row = getRow("due", id); if (!row) return;
  openForm({
    title: "Remind " + row.value.unit,
    intro: esc(row.value.note) + " · " + peso(Number(row.value.amount)) + ". The resident sees this under Notifications." + (remindedLabel(row.value) ? '<br><b style="color:' + (remindedRecently(row.value, 24) ? "#A02B1D" : "inherit") + '">' + esc(remindedLabel(row.value)) + "." + (remindedRecently(row.value, 24) ? " They were reminded less than a day ago, so you may not need to send another." : "") + "</b>" : ""),
    fields: [{ name: "msg", label: "Message to the resident (you can edit it)", type: "textarea", value: row.value.remindMsg || REMIND_DEFAULT }],
    submit: "Send reminder",
    onSubmit: async function (d) {
      var v = Object.assign({}, row.value, { remindedOn: shortDate(new Date()), remindedAt: Date.now(), reminders: (Number(row.value.reminders) || 0) + 1, remindMsg: (d.msg || "").trim() });
      await put("due", id, v.unit, v);
      logAct("Reminder sent, " + v.unit + ": " + v.note, "Finance");
      toast("Reminder sent to " + v.unit + ". They will see it under Notifications.");
    }
  });
}
// Reminds every unit with an unpaid charge that is overdue or due soon. The office edits the message and how many days ahead to include.
function remindAll() {
  var n7 = remindCandidates(7), skipped = list("due").filter(function (r) { return !r.v.paid && remindedRecently(r.v, 24); }).length;
  openForm({
    title: "Send reminders",
    intro: "Right now " + n7.length + " unpaid charge" + (n7.length === 1 ? " is" : "s are") + " overdue or due within 7 days and not reminded in the last 24 hours." + (skipped ? " <b>" + skipped + " already reminded today " + (skipped === 1 ? "is" : "are") + " skipped</b> so nobody gets the same message twice." : "") + " Change the number of days to include more or fewer. Each resident sees the reminder under Notifications.",
    fields: [
      { name: "days", label: "Include charges overdue or due within this many days", type: "number", step: "1", value: 7 },
      { name: "msg", label: "Message to the residents (you can edit it)", type: "textarea", value: REMIND_DEFAULT }
    ],
    submit: "Send reminders",
    onSubmit: async function (d) {
      var days = parseInt(d.days, 10);
      if (!(days >= 0 && days <= 365)) return { error: "Enter the number of days, from 0 to 365." };
      var list2 = remindCandidates(days);
      if (!list2.length) return { error: "No unpaid charge is overdue or due within " + days + " day" + (days === 1 ? "" : "s") + "." };
      var units = {}; list2.forEach(function (r) { units[r.v.unit] = 1; });
      var msg = (d.msg || "").trim(), nu = Object.keys(units).length;
      for (var i = 0; i < list2.length; i++) await put("due", list2[i].id, list2[i].v.unit, Object.assign({}, list2[i].v, { remindedOn: shortDate(new Date()), remindedAt: Date.now(), reminders: (Number(list2[i].v.reminders) || 0) + 1, remindMsg: msg }));
      logAct("Reminders sent to " + nu + " unit(s)", "Finance");
      toast("Reminders sent to " + nu + " unit" + (nu === 1 ? "" : "s") + " (" + list2.length + " charge" + (list2.length === 1 ? "" : "s") + ").");
    }
  });
}
function unitDuesCard() {
  var rate = Number(setting("dues_rate_sqm").rate) || 0, tb = 0, tp = 0, tbal = 0;
  var rows = sortedUnits().map(function (r) {
    var x = unitDues(r.id); tb += x.billed; tp += x.paid; tbal += x.balance;
    return "<tr><td style=\"font-weight:700\">" + esc(r.id) + '</td><td style="color:var(--muted)">' + (x.area ? esc(String(x.area)) + " sqm" : '<span class="chip warn">No area</span>') + "</td><td>" + (x.area && rate ? peso(x.monthly) : "—") + '</td><td style="color:var(--muted)">' + (r.v.dueDay ? "Day " + esc(String(r.v.dueDay)) : "—") + "</td><td>" + peso(x.billed) + "</td><td>" + peso(x.paid) + '</td><td style="font-weight:700">' + (x.balance ? peso(x.balance) : "—") + '</td><td><button class="btn" style="min-height:30px;padding:0 12px" onclick="editUnitArea(\'' + escAttr(r.id) + '\')">' + (x.area ? "Edit size" : "Set size") + "</button></td></tr>";
  });
  return '<div class="card" style="padding:0;overflow:hidden"><div style="padding:16px 18px 6px"><h2 style="margin:0">Unit dues and payments</h2><p class="hint" style="margin:4px 0 0">Worked out automatically. Floor area × rate per sqm = monthly dues. Billed, paid and balance come from the charges and provisional receipts, so they update as soon as you bill or record a payment.</p>' +
    '<p style="margin:8px 0 0;font-size:13px;color:var(--muted)">All units: billed <b>' + peso(tb) + "</b> · paid <b>" + peso(tp) + "</b> · balance <b>" + peso(tbal) + "</b></p></div>" +
    '<div style="max-height:380px;overflow:auto">' + tableRows(rows, ["UNIT", "AREA", "MONTHLY DUES", "DUE DAY", "BILLED", "PAID", "BALANCE", ""], "No units yet.") + "</div></div>";
}
// Popup form to change the amount (or due date) of one unit's unpaid charge.
// "All charges": one line for each kind of charge (same description), so the whole thing can be changed or removed in one go.
function chargeTypesCard(dues) {
  var g = {}, order = [];
  dues.forEach(function (r) {
    var n = r.v.note || "Charge"; if (!g[n]) { g[n] = { note: n, units: {}, unpaid: 0, paid: 0, amts: {}, dues: {}, firstUnpaid: "" }; order.push(n); }
    var x = g[n]; x.units[r.v.unit] = 1;
    if (r.v.paid) x.paid++; else { x.unpaid++; x.amts[Number(r.v.amount)] = 1; x.dues[r.v.dueDate || "On receipt"] = 1; if (!x.firstUnpaid) x.firstUnpaid = r.id; }
  });
  var rows = order.map(function (n) { return g[n]; }).filter(function (x) { return x.unpaid; }).sort(function (a, b) { return b.unpaid - a.unpaid; });
  if (!rows.length) return "";
  function range(o, f) { var k = Object.keys(o); if (k.length === 1) return f(k[0]); return "Different (" + k.length + ")"; }
  var body = rows.map(function (x) {
    var lateKind = /^Late charge/.test(x.note);
    return '<tr><td><b>' + esc(x.note) + '</b></td><td class="nw">' + Object.keys(x.units).length + '</td><td class="nw"><span class="chip warn">' + x.unpaid + ' unpaid</span>' + (x.paid ? ' <span class="chip good">' + x.paid + ' paid</span>' : "") + '</td><td class="nw">' + range(x.amts, function (k) { return peso(Number(k)); }) + '</td><td class="nw">' + range(x.dues, esc) + '</td><td><div class="row-actions">' +
      (x.unpaid > 1 || !lateKind ? '<button class="btn primary" data-n="' + escAttr(x.note) + '" onclick="editChargeAll(this.dataset.n)">Edit all</button>' : "") + '<button class="btn danger" data-n="' + escAttr(x.note) + '" onclick="removeChargeAll(this.dataset.n)">Remove unpaid</button></div></td></tr>';
  }).join("");
  return '<details class="card fin-bulk" style="padding:0;overflow:hidden;margin-top:16px"><summary style="padding:16px 18px;cursor:pointer;font-weight:700;font-size:15px">Change a kind of charge for every unit <span class="chip">' + rows.length + '</span></summary><div style="padding:0 0 0"><div style="padding:0 18px 6px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">All charges, edit as a whole</h2><button class="btn primary" onclick="chargeForm()">+ New kind of charge</button></div><p class="hint" style="margin:4px 0 0">One line for each kind of charge. <b>Edit all</b> changes the description, amount or due date for every unit\'s unpaid charge of that kind at once. Paid charges are never touched. To change just one unit, use Edit on its row in the list above.</p></div>' +
    '<table><thead><tr><th>CHARGE</th><th>UNITS</th><th>STATUS</th><th>AMOUNT</th><th>DUE</th><th>ACTIONS</th></tr></thead><tbody>' + body + "</tbody></table></div></details>";
}
function editChargeAll(note) {
  var r = list("due").filter(function (x) { return !x.v.paid && x.v.note === note; })[0];
  if (!r) return toast("There is no unpaid charge like that any more.");
  editDue(r.id, true);
}
function removeChargeAll(note) {
  var l = list("due").filter(function (x) { return !x.v.paid && x.v.note === note; });
  if (!l.length) return toast("There is no unpaid charge like that any more.");
  confirmBox("Remove “" + note + "”?", "This removes " + l.length + " unpaid charge" + (l.length === 1 ? "" : "s") + " from the residents' dues. Paid ones stay.", "Remove", async function () {
    for (var i = 0; i < l.length; i++) await del("due", l[i].id);
    logAct("Charge removed from " + l.length + " unit(s): " + note, "Finance");
    toast("Removed " + l.length + " unpaid charge" + (l.length === 1 ? "" : "s") + ".");
  }, true);
}
function editDue(id, allUnits) {
  var row = getRow("due", id);
  if (!row || row.value.paid) return toast("Only an unpaid charge can be edited.");
  var c = row.value, same = list("due").filter(function (r) { return !r.v.paid && r.v.note === c.note; }), sameAmt = same.every(function (r) { return Math.abs(Number(r.v.amount) - Number(c.amount)) < 0.005; }), SCOPE1 = "This unit only", SCOPEN = "All units: " + same.length + " unpaid charge" + (same.length === 1 ? "" : "s") + " named this", SCOPEX = "Remove it from all units (unpaid ones)";
  openForm({
    title: "Edit charge · " + c.unit,
    intro: (c.area && c.rate ? "Worked out as " + c.area + " sqm × " + peso(c.rate) + " = " + peso(c.area * c.rate) + ". " : "") + "Change the description, amount or due date. Pick <b>" + esc(SCOPEN.split(":")[0]) + "</b> to change every unit's unpaid charge with this description in one go (paid ones are never touched)." + (same.length > 1 && !sameAmt ? " <b>These units pay different amounts.</b> Leave the amount as it is to keep each unit's own amount; type a new amount only if everyone should pay that same amount." : ""),
    fields: [{ name: "note", label: "Description", value: c.note || "" }, { name: "amount", label: "Amount (₱)", type: "number", step: "0.01", value: c.amount }, { name: "due", label: "Due date (optional)", value: c.dueDate || "", placeholder: "e.g. Oct 30, 2026" },
      { name: "scope", label: "Apply to", type: "select", options: same.length > 1 ? [SCOPE1, SCOPEN, SCOPEX] : [SCOPE1, SCOPEX], value: allUnits && same.length > 1 ? SCOPEN : SCOPE1 }],
    onSubmit: async function (d) {
      var cur = getRow("due", id);
      if (!cur || cur.value.paid) return { error: "This charge was already paid." };
      if (d.scope === SCOPEX) {
        var gone = list("due").filter(function (r) { return !r.v.paid && r.v.note === c.note; });
        for (var g = 0; g < gone.length; g++) await del("due", gone[g].id);
        logAct("Charge removed from " + gone.length + " unit(s): " + c.note, "Finance");
        return toast("Removed " + gone.length + " unpaid charge" + (gone.length === 1 ? "" : "s") + ". Paid ones were kept.");
      }
      var a = parseFloat(d.amount), note = String(d.note || "").trim();
      if (!note) return { error: "Add a short description." };
      if (!(a > 0)) return { error: "Enter a valid amount." };
      var due = "";
      if (d.due) { var p = parseShort(d.due); if (!p) return { error: 'Enter the due date like "Oct 15, 2026".' }; due = shortDate(p); }
      var targets = d.scope === SCOPE1 ? [cur] : list("due").filter(function (r) { return !r.v.paid && r.v.note === c.note; }).map(function (r) { return { id: r.id, unit: r.unit, value: r.v }; });
      for (var i = 0; i < targets.length; i++) {
        var t = targets[i];
        var keepOwn = d.scope !== SCOPE1 && !sameAmt && Math.abs(a - Number(c.amount)) < 0.005;
        await put("due", t.id, t.unit, Object.assign({}, t.value, { note: note, amount: keepOwn ? t.value.amount : a, dueDate: due, edited: true }));
        // a payment already sent for the old description follows the new one
        var pend = list("proof").filter(function (o) { return o.v.status === "Pending" && o.unit === t.unit && o.v.forText === c.note; });
        for (var k = 0; k < pend.length; k++) await put("proof", pend[k].id, pend[k].unit, Object.assign({}, pend[k].v, { forText: note }));
      }
      logAct("Charge edited, " + (targets.length > 1 ? targets.length + " units" : c.unit) + ": " + c.note + (note !== c.note ? " → " + note : "") + " " + peso(Number(c.amount)) + " to " + peso(a), "Finance");
      toast(targets.length > 1 ? "Updated " + targets.length + " charges." : "Charge updated.");
    }
  });
}
// "Daily expenses" on the Finance page: what was bought on one day, next to what was collected that day.
function dailyExpensesCard() {
  var day = state.finExpDay || dayKey(new Date());
  var items = newest(list("expense")).filter(function (r) { return r.v.date === day; });
  var spent = items.reduce(function (t, r) { return t + expTotal(r.v); }, 0);
  var got = vals("payment").reduce(function (t, p) { var d = parseShort(p.date); return d && dayKey(d) === day ? t + Number(p.amount || 0) : t; }, 0);
  return '<div class="card" style="display:flex;flex-direction:column;gap:8px"><h2>Daily expenses</h2><p class="hint" style="margin:0">Record what the corporation buys each day.</p>' +
    '<label class="fl">Day<input type="date" value="' + escAttr(day) + '" onchange="set({finExpDay:this.value})"></label>' +
    '<div class="kv" style="font-size:13px"><span>Collected</span><b>' + peso(got) + "</b><span>Spent</span><b>" + peso(spent) + "</b><span>Net</span><b>" + (got - spent < 0 ? "-" + peso(spent - got) : peso(got - spent)) + "</b></div>" +
    (items.map(function (r) { var e = r.v; return '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--border2);font-size:13px"><span><b>' + esc(e.item) + '</b><br><span style="color:var(--muted);font-size:12px">' + esc(e.payee || e.category || "") + "</span></span><b>" + peso(expTotal(e)) + "</b></div>"; }).join("") || '<p class="hint" style="margin:0">Nothing recorded for this day yet.</p>') +
    '<button class="btn primary" onclick="expenseForm(null,state.finExpDay||dayKey(new Date()))">+ Add expense</button><button class="btn" onclick="set({view:\'expenses\'})">All expenses &amp; monthly report</button></div>';
}
// "Day by day": who paid on a day (today and before) and which charges fall due on a day (today and after).
function dayKeyAdd(k, n) { var p = k.split("-"); return dayKey(new Date(+p[0], +p[1] - 1, +p[2] + n)); }
function dayLogShift(n) { set({ logDay: dayKeyAdd(state.logDay || dayKey(new Date()), n) }); }
function dayLogCard(dues) {
  var today = dayKey(new Date()), sel = state.logDay || today;
  var pays = vals("payment"), openDues = dues.filter(function (d) { return !d.v.paid; });
  function paidOn(k) { return pays.filter(function (p) { var d = parseShort(p.date); return d && dayKey(d) === k; }); }
  function dueOn(k) { return openDues.filter(function (d) { var x = parseShort(d.v.dueDate); return x && dayKey(x) === k; }); }
  function sum(a, f) { return a.reduce(function (t, x) { return t + Number(f(x) || 0); }, 0); }
  var strip = "";
  for (var i = -3; i <= 3; i++) {
    var k = dayKeyAdd(sel, i), p = k.split("-"), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    var future = k > today, a = future ? dueOn(k) : paidOn(k);
    var amt = sum(a, function (x) { return future ? x.v.amount : x.amount; });
    strip += '<button class="btn' + (k === sel ? " primary" : "") + '" style="flex:1;min-width:74px;flex-direction:column;gap:2px;padding:8px 4px;min-height:0;line-height:1.25" onclick="set({logDay:\'' + k + '\'})">' +
      '<span style="font-size:11px;opacity:.8">' + (k === today ? "Today" : dt.toLocaleDateString("en-US", { weekday: "short" })) + '</span><b style="font-size:14px">' + MONTHS[dt.getMonth()] + " " + dt.getDate() + '</b>' +
      '<span style="font-size:11px;font-weight:600">' + (a.length ? a.length + (future ? " due" : " paid") + " · " + peso(amt) : "—") + "</span></button>";
  }
  var paid = paidOn(sel), due = dueOn(sel), isFuture = sel > today;
  var selDate = parseShort(shortDateFromKey(sel));
  var head = (sel === today ? "Today" : selDate.toLocaleDateString("en-US", { weekday: "long" })) + ", " + shortDateFromKey(sel);
  function row(a, b, c) { return '<div class="dl-row"><span><b>' + a + "</b><small>" + b + '</small></span><b class="dl-amt">' + c + "</b></div>"; }
  var paidHtml = isFuture ? "" : '<section class="dl-sec good"><h3>Paid this day <span class="dl-sum">' + peso(sum(paid, function (x) { return x.amount; })) + "</span></h3>" +
    (paid.length ? paid.map(function (x) { return row(esc(x.unit) + " · " + esc(x.payer || ""), esc(x.forText || "") + " · " + esc(x.method || "") + (x.receiptNo ? " · Provisional receipt " + esc(x.receiptNo) : ""), peso(Number(x.amount))); }).join("") : '<p class="hint" style="margin:0">Nobody paid on this day.</p>') + "</section>";
  var dueHtml = '<section class="dl-sec warn"><h3>' + (sel < today ? "Was due this day and still unpaid" : "Due this day") + ' <span class="dl-sum">' + peso(sum(due, function (x) { return x.v.amount; })) + "</span></h3>" +
    (due.length ? due.map(function (x) { return row(esc(x.v.unit) + (x.v.name ? " · " + esc(x.v.name) : ""), esc(x.v.note || ""), peso(Number(x.v.amount))); }).join("") : '<p class="hint" style="margin:0">No charge falls due on this day.</p>') + "</section>";
  return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap"><div><h2 style="margin:0">Day by day</h2><p class="hint" style="margin:4px 0 0">See who paid on each day, and who is expected to pay on the coming days.</p></div>' +
    '<div style="display:flex;gap:6px;align-items:center"><button class="btn" style="min-height:32px;padding:0 12px" onclick="dayLogShift(-1)" aria-label="Previous day">&#8249;</button><input type="date" value="' + escAttr(sel) + '" onchange="set({logDay:this.value||dayKey(new Date())})" style="min-height:32px"><button class="btn" style="min-height:32px;padding:0 12px" onclick="dayLogShift(1)" aria-label="Next day">&#8250;</button>' +
    (sel !== today ? '<button class="btn" style="min-height:32px;padding:0 12px" onclick="set({logDay:\'\'})">Today</button>' : "") + "</div></div>" +
    '<div style="display:flex;gap:6px;margin:12px 0 4px;overflow-x:auto">' + strip + "</div>" +
    '<h3 class="dl-head">' + head + "</h3>" + paidHtml + dueHtml + "</div>";
}
// Bars for every day of a month (small labels, only days with money show an amount).
function dailyChart(days) {
  var max = Math.max.apply(null, days.map(function (d) { return d.value; })) || 1;
  function short(v) { return v >= 1000 ? (Math.round(v / 100) / 10) + "k" : String(Math.round(v)); }
  return '<div class="vbars" style="gap:3px;height:190px;overflow:hidden">' + days.map(function (d) {
    return '<div class="vbar" title="' + escAttr(d.title) + '" style="gap:6px"><div class="vb-track"><span class="vb-val" style="font-size:9.5px;min-height:12px">' + (d.value ? short(d.value) : "") + '</span><i class="' + d.tone + '" style="height:' + Math.max(3, d.value / max * 78) + '%;max-width:22px;border-radius:6px 6px 3px 3px"></i></div><span class="vb-lab" style="font-size:9.5px">' + d.label + "</span></div>";
  }).join("") + "</div>";
}
// Goes to the previous or next month of the daily summary.
function finMonthShift(n) {
  var k = (state.finMonth == null ? thisMonthKey() : state.finMonth) + n;
  if (k > thisMonthKey()) return;
  set({ finMonth: k });
}
// "Collect" on a charge: opens the payment desk for that unit with that charge ticked.
function chooseDue(id) {
  var row = id ? getRow("due", id) : null;
  state.payUnit = row ? row.value.unit : "";
  state.payDues = row ? [String(id)] : [];
  state.finTab = "pay"; // the payment desk lives on the "Record payment" tab, so go there
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (id) { var el = document.getElementById("payDesk"); if (el && window.innerWidth < 1100) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
}
// Picks the resident / unit in the payment desk; the oldest unpaid charge is ticked first.
function choosePayUnit(unit) {
  state.payUnit = unit || "";
  var first = unit ? firstOpenDue(unit) : null;
  state.payDues = first ? [String(first.id)] : [];
  render();
}
// Ticks or unticks a charge in the payment desk.
function togglePayDue(id, on) {
  var l = (state.payDues || []).filter(function (x) { return x !== String(id); });
  if (on) l.push(String(id));
  state.payDues = l;
  render();
}
// Saves a changed rate (dues or parking).
// "Parking rental" settings: the rental depends on the size of the slot, so every size has its own monthly and daily rate.
function parkRatesCard() {
  var sizes = parkSizes();
  var rows = sizes.map(function (z, i) {
    var perSqm = z.sqm > 0 && z.month > 0 ? peso(calcRound(z.month / z.sqm, 2)) : "—";
    return '<tr><td><b>' + esc(z.name) + '</b></td><td><input type="number" min="0" step="0.1" id="psSqm' + i + '" value="' + escAttr(z.sqm || "") + '" aria-label="' + escAttr(z.name) + ' slot size in sqm"></td>' +
      '<td><input type="number" min="0" id="psMonth' + i + '" value="' + escAttr(z.month || "") + '" aria-label="' + escAttr(z.name) + ' monthly rate"></td>' +
      '<td><input type="number" min="0" id="psDay' + i + '" value="' + escAttr(z.day || "") + '" aria-label="' + escAttr(z.name) + ' daily rate"></td><td style="color:var(--muted);white-space:nowrap">' + perSqm + ' / sqm / month</td></tr>';
  }).join("");
  var counts = {}; list("slot").forEach(function (r) { var k = r.v.size || "Regular"; counts[k] = (counts[k] || 0) + 1; });
  return '<div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Parking rental</h2><p class="hint" style="margin:0">The rental depends on the <b>size of the slot</b>. Give every size its own monthly and daily rate. Residents see the price of each slot on the parking map. Set the size of each slot under Parking. Leave a daily rate empty to hide the daily option for that size.</p>' +
    '<div style="overflow:auto"><table class="psz"><thead><tr><th>SLOT SIZE</th><th>SQM</th><th>₱ / MONTH</th><th>₱ / DAY</th><th></th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
    '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn primary" onclick="saveParkSizes()">Save parking rates</button><span style="font-size:13px;color:var(--muted)">Slots now: ' + (sizes.map(function (z) { return (counts[z.name] || 0) + " " + z.name.toLowerCase(); }).join(" · ")) + "</span></div></div>";
}
function saveParkSizes() {
  var cur = parkSizes(), out = [];
  for (var i = 0; i < cur.length; i++) {
    var g = function (k) { return document.getElementById(k + i); };
    var sqm = parseFloat(g("psSqm").value), m = parseFloat(g("psMonth").value), d = parseFloat(g("psDay").value);
    if (!(m > 0)) return toast("Enter a monthly rate for the " + cur[i].name + " slot.");
    out.push({ name: cur[i].name, sqm: sqm > 0 ? sqm : cur[i].sqm, month: m, day: d > 0 ? d : 0 });
  }
  act(async function () {
    await put("setting", "park_sizes", "", { list: out });
    // the Regular size also keeps the old single rates in step
    var reg = out.filter(function (z) { return z.name === "Regular"; })[0];
    if (reg) { await put("setting", "motor_rate", "", { rate: reg.month }); await put("setting", "motor_rate_daily", "", { rate: reg.day }); }
    logAct("Parking rates by slot size saved: " + out.map(function (z) { return z.name + " " + peso(z.month) + "/month"; }).join(", "), "Finance");
    toast("Parking rates saved.");
  });
}
function saveRate(id, draftKey, label) {
  var n = parseFloat(state[draftKey]);
  if (!(n > 0)) return toast("Enter an amount above zero.");
  act(async function () {
    await put("setting", id, "", { rate: n });
    logAct(label + " set to " + peso(n), "Finance");
    state[draftKey] = null;
    toast(label + " saved.");
  });
}
// Deletes a due after confirming.
function deleteDue(id) {
  confirmBox("Delete this charge?", "It will be removed for the resident too.", "Delete", async function () { await del("due", id); logAct("Charge deleted", "Finance"); }, true);
}
/* ---------- Record payment: photo of proof ---------- */
// Choose a picture of the proof (receipt, slip, screenshot) for the payment being recorded.
function payPhotoPick() {
  pickImage(1000, 0.7).then(function (img) { if (img) { state.payImage = img; render(); } });
}
function payPhotoClear() { state.payImage = ""; render(); }
// Creates a payment record with a receipt number and marks the due as paid.
async function issuePayment(unit, payer, forText, method, reference, amount, receiptNo, dateText) {
  var no = receiptNo || nextReceiptNo(), date = dateText || shortDate(new Date()), pid = nextId();
  await put("payment", pid, unit, { id: pid, receiptNo: no, unit: unit, payer: payer, forText: forText, method: method, reference: reference || "—", date: date, amount: amount });
  return { no: no, date: date };
}
// Admin records a payment received (cash, bank, GCash...) for one or more charges of a unit. The charges become paid, so the resident's dues go down.
function recordPayment() {
  if (!state.payUnit) return toast("Choose the resident or unit first.");
  var ids = (state.payDues || []).slice().sort(function (x, y) { return Number(x) - Number(y); });
  if (!ids.length) return toast("Tick the charge or charges that were paid.");
  var when = null;
  if (state.payDate) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.payDate);
    when = m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    if (!when || isNaN(when.getTime())) return toast("Enter a valid date paid.");
    if (when.getTime() > Date.now()) return toast("The date paid cannot be in the future.");
  }
  var dateText = when ? shortDate(when) : shortDate(new Date());
  var img = state.payImage || "";
  act(async function () {
    var unit = state.payUnit, done = 0, total = 0, lastNo = "", notes = [], nos = [], payer = "";
    for (var k = 0; k < ids.length; k++) {
      var row = getRow("due", ids[k]);
      if (!row || row.value.paid) continue;
      var cur = row.value;
      // a submission the resident already sent for this charge is closed with the same receipt (so "Verify" cannot settle another charge later)
      var pend = list("proof").filter(function (o) { return o.unit === cur.unit && o.v.status === "Pending" && o.v.forText === cur.note; })[0];
      var method = state.payMethod || (pend && pend.v.method) || PAY_OFFICE, ref = state.payRef || (pend && pend.v.reference !== "—" ? pend.v.reference : "");
      await put("due", ids[k], row.unit, Object.assign({}, cur, { paid: true }));
      await voidAutoLateFee(cur, when || new Date());
      var r = await issuePayment(cur.unit, cur.name || cur.unit, cur.note, method, ref, cur.amount, "", dateText);
      if (pend) await put("proof", pend.id, pend.unit, Object.assign({}, pend.v, { status: "Confirmed", method: method, reference: ref || "—", receiptNo: r.no, confirmedOn: r.date }, img && !pend.v.image ? { image: img } : {}));
      else { var qid = nextId(); await put("proof", qid, cur.unit, Object.assign({ id: qid, unit: cur.unit, payer: cur.name || cur.unit, forText: cur.note, method: method, reference: ref || "—", amount: cur.amount, date: r.date, status: "Confirmed", receiptNo: r.no, confirmedOn: r.date, direct: true }, img ? { image: img } : {})); }
      done++; total += Number(cur.amount || 0); lastNo = r.no; notes.push(cur.note); nos.push(r.no); payer = payer || cur.name || cur.unit;
    }
    if (!done) throw new Error("Those charges are already paid.");
    logAct("Payment recorded, " + unit + " (" + done + " charge" + (done === 1 ? "" : "s") + ", " + peso(total) + ")", "Finance");
    state.payUnit = ""; state.payDues = []; state.payRef = ""; state.payDate = ""; state.payImage = "";
    toast(done === 1 ? "Payment recorded. Provisional receipt " + lastNo + " issued." : done + " charges marked paid (" + peso(total) + "). Provisional receipts issued.");
  });
}
/* ---------- "Payments to verify": one clear card per payment the resident sent ---------- */
function verifyPanel(proofs) {
  var now = Date.now(), items = proofs.map(function (r) {
    var chk = proofCheck(r), sent = proofSentAt(r.v);
    return { r: r, chk: chk, sent: sent, late: now - sent > 48 * 3600000 };
  }).sort(function (a, b) { return (b.late - a.late) || (a.sent - b.sent); });
  var nLate = items.filter(function (i) { return i.late; }).length;
  var nOk = items.filter(function (i) { return i.chk.ok; }).length, nReview = items.filter(function (i) { return !i.chk.ok; }).length;
  var total = items.reduce(function (s, i) { return s + (Number(i.r.v.amount) || 0); }, 0);
  var head = '<div class="vp-head"><div><h2>Payments to verify</h2><p class="hint" style="margin:4px 0 0">Payments residents say they made. Check each one, then verify it to post the payment and issue the provisional receipt.</p></div></div>';
  var stats = '<div class="vp-stats"><div><b>' + items.length + '</b><span>Waiting</span></div><div class="good"><b>' + nOk + '</b><span>Look correct</span></div><div class="' + (nReview ? "warn" : "") + '"><b>' + nReview + '</b><span>Need your review</span></div><div><b>' + peso(total) + "</b><span>Total amount</span></div></div>";
  var lateBanner = nLate ? '<div class="vp-late"><b>' + nLate + " payment" + (nLate === 1 ? " has" : "s have") + ' been waiting more than 2 days.</b> Check ' + (nLate === 1 ? "it" : "them") + " first, then verify or reject.</div>" : "";
  var body = items.length ? items.map(function (it) {
    var p = it.r.v, u = unitRec(p.unit) || {}, chk = it.chk, due = chk.due ? chk.due.v : null, bal = balanceFor(p.unit);
    var match = chk.expected == null ? '<span class="chip">No fixed amount</span>' : Math.abs((Number(p.amount) || 0) - chk.expected) <= 0.009 ? '<span class="chip good">✓ Matches ' + peso(chk.expected) + "</span>" : '<span class="chip bad">✗ Should be ' + peso(chk.expected) + "</span>";
    var status;
    if (!chk.ok) status = '<div class="vp-status review"><div class="vp-flags">' + chk.why.map(function (w) { return '<div class="vp-flag"><span>!</span>' + esc(w) + "</div>"; }).join("") + '</div><div class="vp-note">Check it, then verify or reject.</div></div>';
    else status = '<div class="vp-status"><div class="vp-note">✓ Amount, reference and charge all match. Verify it to post the payment and issue the provisional receipt.</div></div>';
    var recip = accountOfUnit(p.unit);
    var checksHtml = '<div class="vp-checks">' + chk.checks.map(function (c) { return '<span class="chip ' + (c.ok === true ? "good" : c.ok === false ? "bad" : "") + '">' + (c.ok === true ? "✓ " : c.ok === false ? "✕ " : "• ") + esc(c.label) + "</span>"; }).join("") + "</div>";
    return '<article class="vp-item' + (chk.ok ? "" : " review") + (it.late ? " late" : "") + '"><div class="vp-top"><span class="vp-av">' + esc(String(p.unit).replace(/^Unit\s*/i, "")) + '</span><div class="vp-who"><b>' + esc(p.unit) + " · " + esc(p.payer || u.name || "") + "</b><small>Sent " + esc(p.date || "") + (it.late ? ' <span class="chip bad">Waiting over 2 days</span>' : "") + " · " + waitText(now - it.sent).replace("now", "just now") + (now - it.sent > 60000 ? " ago" : "") +
      (recip ? " · " + esc(recip.email) : "") + '</small></div><div class="vp-amt">' + peso(Number(p.amount) || 0) + "<small>amount sent</small></div></div>" +
      '<div class="vp-grid"><div><label>Paying for</label><b>' + esc(p.forText || "—") + '</b></div><div><label>Charge amount</label>' + match + '</div><div><label>Paid through</label><b>' + esc(p.method || "—") + '</b></div><div><label>Reference no.</label><b class="mono">' + esc(p.reference || "—") + '</b></div>' +
      '<div><label>Due date</label><b>' + esc(due && due.dueDate ? due.dueDate : "—") + '</b></div><div><label>Date paid</label><b>' + esc(p.paidOn || "Not given") + '</b></div><div><label>Unit balance now</label><b>' + (bal ? peso(bal) : "Settled") + "</b></div>" +
      '<div class="vp-photo"><label>Photo of payment</label>' + (p.image ? '<button type="button" class="vp-thumb" onclick="viewProofImage(\'' + escAttr(it.r.id) + '\')" title="Open the photo"><img alt="Payment photo" src="' + escAttr(p.image) + '"><span>View photo</span></button>' : '<b style="color:var(--muted);font-weight:600">None attached</b>') + "</div></div>" + checksHtml + status +
      '<div class="vp-actions"><button class="btn" onclick="openHistory(\'' + escAttr(p.unit) + '\')">Unit history</button><span style="flex:1"></span><button class="btn" onclick="rejectProof(\'' + escAttr(it.r.id) + '\')">Reject</button><button class="btn primary" onclick="confirmProof(\'' + escAttr(it.r.id) + '\')">' + "Verify" + "</button></div></article>";
  }).join("") : '<div class="vp-empty"><b>Nothing waiting.</b><span>When a resident sends payment details, they appear here for you to verify.</span></div>';
  return '<div class="card vp">' + head + stats + '<div class="vp-list">' + lateBanner + body + "</div></div>";
}
/* ---------- checking and posting resident payments ---------- */
// What is wrong (if anything) with a payment the resident sent. ok = nothing looks wrong.
function proofCheck(r) {
  var p = r.v, why = [], amount = Number(p.amount) || 0;
  var open = list("due").filter(function (d) { return d.v.unit === p.unit && !d.v.paid; }).sort(function (a, b) { return Number(a.id) - Number(b.id); });
  var named = open.filter(function (d) { return d.v.note === p.forText; })[0], expected = null, parking = isParkFor(p.forText);
  if (named) expected = Number(named.v.amount) || 0;
  else if (parking) {
    var prq = getRow("request", p.unit), slotId = p.slot || (prq && prq.value.slot) || "", mr = 0, rslot = p.renew ? getRow("slot", slotId) : null;
    if (rslot) mr = parkRenewAmount(slotId, rslot.value);
    else if (prq && prq.value.slot === slotId && Number(prq.value.amount) > 0) mr = Number(prq.value.amount);
    else mr = parkRatesFor(slotId ? slotSize(slotId) : "Regular").month;
    expected = mr || null; if (!mr) why.push("The parking rate is not set, so the amount cannot be checked.");
  }
  else if (p.forText === "Other charge") why.push("An \"other charge\" has no fixed amount. Check it yourself.");
  else if (list("due").some(function (d) { return d.v.unit === p.unit && d.v.paid && d.v.note === p.forText; })) why.push("That charge is already marked paid.");
  else why.push("No unpaid charge named “" + (p.forText || "") + "” for this unit.");
  if (expected != null && Math.abs(amount - expected) > 0.009) why.push("Amount sent " + peso(amount) + " but it should be " + peso(expected) + (amount < expected ? " (short by " + peso(expected - amount) + ")" : " (over by " + peso(amount - expected) + ")") + ".");
  var ref = String(p.reference || "").trim();
  if (ref.length < 4 || ref === "—") why.push("No reference number.");
  else {
    var dup = list("proof").filter(function (o) { return String(o.id) !== String(r.id) && o.v.status !== "Rejected" && String(o.v.reference).toLowerCase() === ref.toLowerCase() && o.v.method === p.method; })[0];
    if (dup) why.push("The same reference number was also sent by " + dup.v.unit + ".");
    else if (list("payment").some(function (o) { return String(o.v.reference).toLowerCase() === ref.toLowerCase() && o.v.method === p.method; })) why.push("This reference number already has a provisional receipt.");
  }
  var refOk = !why.some(function (w) { return /reference/i.test(w); });
  var checks = [
    { ok: expected == null ? null : Math.abs(amount - expected) <= 0.009, label: expected == null ? "No fixed amount" : "Amount matches the charge" },
    { ok: refOk, label: refOk ? "Reference number is new" : "Reference number problem" },
    { ok: named || parking ? true : (p.forText === "Other charge" ? null : false), label: named || parking ? "Charge is open" : p.forText === "Other charge" ? "Other charge" : "Charge not found" },
    { ok: p.image ? true : null, label: p.image ? "Photo attached" : "No photo" }
  ];
  var dueD = named ? parseShort(named.v.dueDate || "") : null, paidD = parseShort(p.paidOn || "");
  if (paidD) {
    var late = dueD ? Math.round((new Date(paidD.getFullYear(), paidD.getMonth(), paidD.getDate()) - new Date(dueD.getFullYear(), dueD.getMonth(), dueD.getDate())) / 86400000) : null;
    checks.push(late == null ? { ok: null, label: "Paid on " + p.paidOn } : late <= 0 ? { ok: true, label: "Paid on time (" + p.paidOn + ")" } : { ok: null, label: "Paid " + late + " day" + (late === 1 ? "" : "s") + " after the due date" });
  } else checks.push({ ok: null, label: "No payment date given" });
  return { why: why, due: named || null, expected: expected, ok: why.length === 0, checks: checks };
}
// Posts a payment: marks the charge paid, issues the receipt, closes the submission.
async function postProof(id) {
  var row = getRow("proof", id);
  if (!row || row.value.status !== "Pending") return "";
  var p = Object.assign({}, row.value);
  p.status = "Confirmed"; p.receiptNo = nextReceiptNo(); p.confirmedOn = shortDate(new Date());
  // the charge the resident named, else the oldest open charge (parking and "other" payments settle no charge)
  var open = vals("due").filter(function (d) { return d.unit === p.unit && !d.paid; }).sort(function (a, b) { return a.id - b.id; });
  var named = open.filter(function (d) { return d.note === p.forText; })[0];
  var other = isParkFor(p.forText) || p.forText === "Other charge";
  var due = named || (other ? null : open[0]);
  if (due) {
    await put("due", due.id, p.unit, Object.assign({}, due, { paid: true }));
    await voidAutoLateFee(due, parseShort(p.paidOn || ""));
    p.forText = due.note;
  } else if (!p.forText) p.forText = "Association dues";
  await put("proof", id, row.unit, p);
  await issuePayment(p.unit, p.payer, p.forText, p.method, p.reference, p.amount, p.receiptNo);
  logAct("Payment verified, " + p.unit + " (" + p.receiptNo + ")", "Finance");
  // a paid parking reservation: the chosen slot goes to the resident straight away. A paid renewal extends the rental.
  var assigned = "", renewedTo = "", smsNote = "";
  if (isParkFor(p.forText) && p.slot) {
    var sl = getRow("slot", p.slot);
    if (p.renew) {
      if (sl && sl.value.unit === p.unit) {
        var today = dayKey(new Date()), start = sl.value.until && sl.value.until >= today ? isoPlus(sl.value.until, 1) : today;
        var nv = Object.assign({}, sl.value, { until: parkUntil("month", 1, start) });
        await put("slot", p.slot, "", nv);
        if (walkinOf(p.unit, true)) await del("walkin", p.unit + "|renew");
        if (leaveNoteOf(p.unit)) await del("renewal", p.unit);
        logAct("Parking rental renewed: " + p.slot + " · " + p.unit + " until " + usageDate(nv.until), "Parking");
        renewedTo = nv.until;
        smsNote = await sendSms(p.unit, approvedSmsText(p.slot, nv, p.receiptNo, p.amount, true));
      }
    } else {
      var rq = getRow("request", p.unit);
      if (rq && !rq.value.confirmed && rq.value.slot === p.slot && sl && !sl.value.unit) {
        var nv2 = parkSlotFromRequest(p.slot, rq.value);
        await put("slot", p.slot, "", nv2);
        await put("request", p.unit, rq.unit, Object.assign({}, rq.value, { confirmed: true }));
        if (walkinOf(p.unit, false)) await del("walkin", p.unit);
        logAct("Parking slot " + p.slot + " assigned to " + p.unit + " (paid)", "Parking");
        assigned = p.slot;
        smsNote = await sendSms(p.unit, approvedSmsText(p.slot, nv2, p.receiptNo, p.amount, false));
      }
    }
  }
  return (renewedTo ? "Payment verified. " + p.slot + " is renewed until " + usageDate(renewedTo) + "." : assigned ? "Payment verified. Slot " + assigned + " is now assigned to " + p.unit + "." : "Payment verified. Provisional receipt " + p.receiptNo + " is ready for " + p.unit + ".") + (smsNote ? " " + smsNote : "");
}
// Verifies a resident's payment proof now and issues the receipt.
function confirmProof(id) {
  var row = getRow("proof", id);
  if (!row || row.value.status !== "Pending") return;
  act(async function () { toast(await postProof(id)); });
}
// Rejects a payment proof. The administrator gives a reason; it is kept with the submission and shown to the resident.
function rejectProof(id) {
  var row = getRow("proof", id);
  if (!row || row.value.status !== "Pending") return;
  openForm({
    title: "Reject payment details",
    intro: "Tell the resident what is wrong, for example a wrong reference number or amount. They can then send the correct details. The rejected submission stays in the record with your reason, does not count toward the balance and gets no provisional receipt.",
    submit: "Reject",
    fields: [{ name: "reason", label: "Reason", type: "textarea", value: "", placeholder: "e.g. Reference number not found. Please check it." }],
    onSubmit: async function (d) {
      var reason = String(d.reason || "").trim();
      if (!reason) return { error: "Enter the reason so the resident knows what to correct." };
      var cur = getRow("proof", id);
      if (!cur || cur.value.status !== "Pending") return { error: "This submission was already handled." };
      await put("proof", id, cur.unit, Object.assign({}, cur.value, { status: "Rejected", reason: reason, rejectedOn: shortDate(new Date()) }));
      logAct("Payment rejected, " + cur.value.unit + ": " + reason, "Finance");
      toast("Payment details rejected. The resident will see the reason.");
    }
  });
}
// Creates the monthly dues for the units: each unit's floor area x the rate per sqm.
function billDues() {
  var now = new Date();
  openForm({
    title: "Bill monthly dues",
    intro: "Adds one charge for every unit that has not been billed for this month yet. Each charge is worked out automatically: the unit's floor area × the rate per sqm, and it falls due on that unit's own due day, so payments come in all through the month.",
    fields: [{ name: "period", label: "Month", value: LONG_MONTHS[now.getMonth()] + " " + now.getFullYear() },
      { name: "due", label: "Due date for units without a due day (optional)", placeholder: "e.g. " + shortDate(new Date(now.getFullYear(), now.getMonth(), 15)) }],
    submit: "Bill",
    onSubmit: async function (d) {
      var rate = Number(setting("dues_rate_sqm").rate);
      if (!(rate > 0)) return { error: "Set the monthly dues per square meter first." };
      var units = sortedUnits();
      if (!units.length) return { error: "Add the units first." };
      if (!d.period) return { error: "Enter the month, e.g. October 2026." };
      var due = "";
      if (d.due) { var p = parseShort(d.due); if (!p) return { error: 'Enter the due date like "Oct 15, 2026".' }; due = shortDate(p); }
      var note = "Association dues - " + d.period, n = 0, noArea = 0, existing = vals("due");
      var pm = LONG_MONTHS.findIndex(function (m) { return d.period.toLowerCase().indexOf(m.toLowerCase()) >= 0; }), py = (/(20\d\d)/.exec(d.period) || [])[1];
      if (pm < 0) pm = now.getMonth();
      py = py ? Number(py) : now.getFullYear();
      for (var i = 0; i < units.length; i++) {
        var u = units[i], area = Number(u.v.area);
        if (existing.some(function (x) { return x.unit === u.id && x.note === note; })) continue;
        if (!(area > 0)) { noArea++; continue; }
        var id = nextId();
        var ud = Number(u.v.dueDay) >= 1 ? shortDate(new Date(py, pm, Math.min(Number(u.v.dueDay), new Date(py, pm + 1, 0).getDate()))) : due;
        await put("due", id, u.id, { id: id, unit: u.id, name: u.v.name && u.v.name !== "—" ? u.v.name : "", amount: Math.round(area * rate * 100) / 100, area: area, rate: rate, billedOn: shortDate(new Date()), note: note, dueDate: ud });
        n++;
      }
      logAct("Dues billed for " + d.period + ": " + n + " unit" + (n === 1 ? "" : "s"), "Finance");
      toast((n ? "Billed " + n + " unit" + (n === 1 ? "" : "s") + " (floor area × " + peso(rate) + " per sqm). Each resident is notified under Notifications and Dues." : "Nobody new to bill for that month.") + (noArea ? " " + noArea + " unit" + (noArea === 1 ? " has" : "s have") + " no floor area yet; add it under Units." : ""));
    }
  });
}
// Popup form to add a special charge.
var ALL_UNITS = "All units";
function chargeForm() {
  var units = unitNames();
  if (!units.length) return toast("Add a unit first.");
  openForm({
    title: "Add charge",
    intro: "Choose one unit, or <b>All units</b> to bill everyone at once, for example a special assessment.",
    fields: [{ name: "unit", label: "Unit", type: "select", options: [ALL_UNITS].concat(units) }, { name: "amount", label: "Amount (₱) for each unit", type: "number", step: "0.01" },
      { name: "note", label: "Description", placeholder: "e.g. Facility damage fee" }, { name: "due", label: "Due date (optional)", placeholder: "e.g. Oct 30, 2026" }],
    onSubmit: async function (d) {
      var a = parseFloat(d.amount);
      if (!(a > 0)) return { error: "Enter a valid amount." };
      if (!d.note) return { error: "Add a short description, e.g. Facility damage fee." };
      var due = "";
      if (d.due) { var p = parseShort(d.due); if (!p) return { error: 'Enter the due date like "Oct 15, 2026".' }; due = shortDate(p); }
      var targets = d.unit === ALL_UNITS ? sortedUnits().filter(function (r) { return r.v.status === "Occupied" || (r.v.name && r.v.name !== "—"); }).map(function (r) { return r.id; }) : [d.unit];
      if (!targets.length) return { error: "No unit has a household yet." };
      for (var i = 0; i < targets.length; i++) {
        var id = nextId(), u = unitRec(targets[i]) || {};
        await put("due", id, targets[i], { id: id, unit: targets[i], name: u.name && u.name !== "—" ? u.name : "", amount: a, note: d.note, dueDate: due, billedOn: shortDate(new Date()) });
      }
      logAct("Charge added, " + (targets.length > 1 ? "all units (" + targets.length + ")" : targets[0]) + ": " + d.note, "Finance");
      if (targets.length > 1) toast("Charge added to " + targets.length + " units.");
    }
  });
}
// Popup form to choose the allowed payment methods.
function payMethodsForm() {
  var ms = payMethods(), fields = [];
  ms.forEach(function (m, i) {
    fields.push({ name: "en" + i, label: m.name, type: "select", options: [["1", "On"], ["0", "Off"]], value: m.enabled ? "1" : "0" });
    if (m.name !== PAY_OFFICE) fields.push({ name: "d" + i, label: m.name + " — details", type: "textarea", value: m.details });
  });
  openForm({
    title: "Payment options", intro: "Residents see only the options that are On.", fields: fields,
    onSubmit: async function (d) {
      var l = ms.map(function (m, i) { return { name: m.name, details: m.name === PAY_OFFICE ? m.details : (d["d" + i] || m.details), enabled: d["en" + i] === "1" }; });
      await put("setting", "paymethods", "", { list: l });
      logAct("Payment options updated", "Finance");
    }
  });
}
// Downloads payments as CSV.
function exportPayments() {
  exportCSV("payments.csv", ["Provisional receipt no.", "Date", "Unit", "Paid by", "Payment for", "Method", "Reference no.", "Amount"],
    newest(list("payment")).map(function (r) { var p = r.v; return [p.receiptNo, p.date, p.unit, p.payer, p.forText, p.method, p.reference, p.amount]; }));
}
// Downloads dues as CSV.
function exportDues() {
  exportCSV("dues.csv", ["Unit", "For", "Due date", "Amount", "Status"], newest(list("due")).map(function (r) { return [r.v.unit, r.v.note, r.v.dueDate || "", r.v.amount, r.v.paid ? "Paid" : "Unpaid"]; }));
}

/* ==========================================================================
   Expenses
   ========================================================================== */
function expTotal(e) { return Number(e.qty || 1) * Number(e.unitPrice || 0); }
// PAGE: Expenses.
var EXP_PAGE = 10;
function goExpPage(n) { state.expPage = Math.max(0, n); render(); }
function viewExpenses() {
  var now = new Date();
  if (!state.expMonth) state.expMonth = now.getFullYear() + "-" + pad(now.getMonth() + 1);
  if (!state.expDay) state.expDay = dayKey(now);
  var all = newest(list("expense"));
  var inMonth = all.filter(function (r) { return String(r.v.date || "").slice(0, 7) === state.expMonth; })
    .sort(function (a, b) { return String(b.v.date).localeCompare(String(a.v.date)); });
  var total = inMonth.reduce(function (s, r) { return s + expTotal(r.v); }, 0);
  var dayTotal = all.filter(function (r) { return r.v.date === state.expDay; }).reduce(function (s, r) { return s + expTotal(r.v); }, 0);
  var expPages = Math.max(1, Math.ceil(inMonth.length / EXP_PAGE)), expPage = Math.min(Math.max(0, state.expPage || 0), expPages - 1);
  var rows = inMonth.slice(expPage * EXP_PAGE, (expPage + 1) * EXP_PAGE).map(function (r) {
    var e = r.v;
    return "<tr><td>" + esc(e.date) + '</td><td><b>' + esc(e.item) + '</b><div style="font-size:12px;color:var(--muted)">' + esc(e.payee || "") + (e.receiptNo ? " · OR " + esc(e.receiptNo) : "") + "</div></td><td>" + esc(e.category) + "</td><td>" + esc(e.area || "") + '</td><td style="font-weight:700">' + peso(expTotal(e)) +
      '</td><td><button class="btn" style="min-height:32px;padding:0 10px;font-size:12px" onclick="expenseForm(\'' + escAttr(r.id) + '\')">Edit</button> <button class="btn" style="min-height:32px;padding:0 10px;font-size:12px;color:#A02B1D" onclick="deleteExpense(\'' + escAttr(r.id) + '\')">Delete</button></td></tr>';
  });
  return '<div class="expense-toolbar"><label>Report month <input id="expMonth" type="month" value="' + escAttr(state.expMonth) + '" onchange="set({expMonth:this.value,expPage:0})"></label>' +
    '<button class="btn primary" onclick="expenseForm(null)">+ Add purchase</button><button class="btn" onclick="expCatsManager()">Manage categories</button><button class="btn" onclick="exportExpenses()" ' + (inMonth.length ? "" : "disabled") + ">Export month CSV</button></div>" +
    '<div class="expense-stats grid cols-3" style="margin-bottom:16px"><div class="card"><div class="stat-label">Monthly expenses</div><div class="stat-value">' + peso(total) + '</div><p class="hint" style="margin:6px 0 0">' + inMonth.length + " purchase" + (inMonth.length === 1 ? "" : "s") + " in " + esc(state.expMonth) + "</p></div>" +
    '<div class="card"><label class="stat-label" for="expDay">Daily expenses</label><input id="expDay" type="date" value="' + escAttr(state.expDay) + '" onchange="set({expDay:this.value})"><div class="stat-value">' + peso(dayTotal) + "</div></div></div>" +
    '<div class="card" style="padding:0;overflow:hidden">' + tableRows(rows, ["DATE", "ITEM", "CATEGORY", "FOR", "TOTAL", ""], "No purchases recorded for this month.") + (inMonth.length > EXP_PAGE ? pagerHtml(inMonth.length, expPage, EXP_PAGE, "goExpPage") : "") + "</div>";
}
// Popup form to add or edit an expense.
function expenseForm(id, day) {
  var e = id ? (getRow("expense", id) || {}).value || {} : {};
  var cats = expCats();
  if (e.category && cats.indexOf(e.category) < 0) cats.splice(cats.length - 1, 0, e.category); // a category that was removed later still shows, so editing never changes it by accident
  openForm({
    title: id ? "Edit purchase" : "Add purchase",
    fields: [
      { name: "item", label: "What was bought", value: e.item },
      { name: "category", label: "Category", type: "select", options: cats, value: e.category || cats[0] },
      { name: "area", label: "For", type: "select", options: EXP_AREAS, value: e.area || EXP_AREAS[0] },
      { name: "payee", label: "Store / supplier", value: e.payee },
      { name: "qty", label: "Quantity", type: "number", step: "any", value: e.qty || 1 },
      { name: "unitPrice", label: "Price of one (₱)", type: "number", step: "0.01", value: e.unitPrice },
      { name: "receiptNo", label: "Official receipt no. (optional)", value: e.receiptNo },
      { name: "date", label: "Date", type: "date", value: e.date || day || dayKey(new Date()) },
      { name: "note", label: "Note (optional)", value: e.note }
    ],
    onSubmit: async function (d) {
      if (!d.item) return { error: "Enter what was bought." };
      var qty = d.qty === "" ? 1 : parseFloat(d.qty), price = parseFloat(d.unitPrice);
      if (!(qty > 0)) return { error: "Enter a valid quantity." };
      if (!(price > 0)) return { error: "Enter the price of one." };
      if (!d.date) return { error: "Choose the date." };
      var eid = id || nextId();
      await put("expense", eid, "__admin", { id: Number(eid), item: d.item, category: d.category, area: d.area, payee: d.payee, receiptNo: d.receiptNo, note: d.note, qty: qty, unitPrice: price, date: d.date });
      logAct((id ? "Purchase updated: " : "Purchase recorded: ") + d.item, "Expenses");
    }
  });
}
/* ---------- Expense categories: add, rename, delete ----------
   "Other" is always kept (last). "Janitorial and maintenance" is locked because the Maintenance page records its repair costs under that name. */
var EXP_CAT_LOCKED = ["Janitorial and maintenance", EXP_CAT_OTHER];
function expCatCount(name) { return vals("expense").filter(function (e) { return e.category === name; }).length; }
// Saves the category list ("Other" is not stored; expCats() always adds it last).
function saveExpCats(l) { return put("setting", "expcats", "", { list: l.filter(function (c) { return c !== EXP_CAT_OTHER; }) }); }
// Moves every purchase from one category to another.
async function moveExpenses(from, to) {
  var rows = list("expense").filter(function (r) { return r.v.category === from; });
  for (var i = 0; i < rows.length; i++) await put("expense", rows[i].id, rows[i].unit, Object.assign({}, rows[i].v, { category: to }));
  return rows.length;
}
// Popup that lists the categories with Rename and Delete buttons.
function expCatsManager() {
  var cats = expCats();
  var rows = cats.map(function (c, i) {
    var n = expCatCount(c), locked = EXP_CAT_LOCKED.indexOf(c) >= 0;
    var why = c === EXP_CAT_OTHER ? "Always kept. Purchases without a category go here." : "Used by the Maintenance page, so it cannot be changed.";
    return '<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--border2)"><div style="flex:1;min-width:0"><b>' + esc(c) + '</b><div style="font-size:12px;color:var(--muted)">' +
      (locked ? esc(why) : n + " purchase" + (n === 1 ? "" : "s")) + "</div></div>" +
      (locked ? "" : '<button class="btn" style="min-height:32px;padding:0 10px;font-size:12px" onclick="expCatForm(' + i + ')">Rename</button><button class="btn" style="min-height:32px;padding:0 10px;font-size:12px;color:#A02B1D" onclick="removeExpCat(' + i + ')">Delete</button>') + "</div>";
  }).join("");
  openModal('<h2>Expense categories</h2><p>These are the choices in the Category box when you add a purchase.</p><div style="max-height:52vh;overflow:auto">' + rows + '</div>' +
    '<div class="modal-actions"><button class="btn primary" onclick="expCatForm(-1)">+ Add category</button><button class="btn" onclick="closeModal()">Done</button></div>');
}
// Popup form to add a category (index -1) or rename one.
function expCatForm(i) {
  var cats = expCats(), old = i >= 0 ? cats[i] : "";
  if (i >= 0 && (EXP_CAT_LOCKED.indexOf(old) >= 0 || !old)) return;
  openForm({
    title: i >= 0 ? "Rename category" : "Add category",
    intro: i >= 0 ? "Purchases already recorded under <b>" + esc(old) + "</b> move to the new name." : "It appears in the Category box right away.",
    fields: [{ name: "name", label: "Category name", value: old, placeholder: "e.g. Landscaping and grounds" }],
    submit: i >= 0 ? "Save name" : "Add category",
    onSubmit: async function (d) {
      var nn = String(d.name || "").replace(/\s+/g, " ").trim();
      if (!nn) return { error: "Enter the category name." };
      if (nn.length > 50) return { error: "Keep the name under 50 letters." };
      if (cats.some(function (c) { return c.toLowerCase() === nn.toLowerCase() && c !== old; })) return { error: nn + " already exists." };
      if (i >= 0 && nn === old) return;
      var l = cats.filter(function (c) { return c !== EXP_CAT_OTHER; });
      if (i >= 0) l[l.indexOf(old)] = nn; else l.push(nn);
      await saveExpCats(l);
      var moved = i >= 0 ? await moveExpenses(old, nn) : 0;
      logAct(i >= 0 ? "Expense category renamed: " + old + " to " + nn : "Expense category added: " + nn, "Expenses");
      if (moved) toast(moved + " purchase" + (moved === 1 ? "" : "s") + " moved to " + nn + ".");
      setTimeout(expCatsManager, 0);
    }
  });
}
// Deletes a category. Its purchases are kept and moved to "Other".
function removeExpCat(i) {
  var cats = expCats(), c = cats[i];
  if (!c || EXP_CAT_LOCKED.indexOf(c) >= 0) return;
  var n = expCatCount(c);
  confirmBox("Delete " + c + "?", n ? n + " purchase" + (n === 1 ? " is" : "s are") + " recorded under it. They are kept and moved to Other." : "No purchase uses it.", "Delete", async function () {
    await saveExpCats(cats.filter(function (x) { return x !== c && x !== EXP_CAT_OTHER; }));
    if (n) await moveExpenses(c, EXP_CAT_OTHER);
    logAct("Expense category deleted: " + c, "Expenses");
    setTimeout(expCatsManager, 0);
  }, true);
}
// Deletes an expense.
function deleteExpense(id) {
  confirmBox("Delete this purchase?", "This cannot be undone.", "Delete", async function () { await del("expense", id); logAct("Purchase deleted", "Expenses"); }, true);
}
// Downloads expenses as CSV.
function exportExpenses() {
  var rows = newest(list("expense")).filter(function (r) { return String(r.v.date || "").slice(0, 7) === state.expMonth; });
  exportCSV("expenses-" + state.expMonth + ".csv", ["Date", "Item", "Category", "For", "Store", "OR no.", "Qty", "Price of one", "Total"],
    rows.map(function (r) { var e = r.v; return [e.date, e.item, e.category, e.area || "", e.payee || "", e.receiptNo || "", e.qty || 1, e.unitPrice, expTotal(e)]; }));
}

/* ==========================================================================
   Reports
   ========================================================================== */
function reportData() {
  var units = list("unit"), open = list("due").filter(function (r) { return !r.v.paid; });
  var unpaidUnits = {}; open.forEach(function (r) { unpaidUnits[r.v.unit] = 1; });
  var nUnpaid = Object.keys(unpaidUnits).length;
  var gr = [0, 1, 2].map(function (k) { return vals("grievance").filter(function (g) { return Math.min(2, Number(g.stage) || 0) === k; }).length; });
  var now = new Date(), months = [];
  for (var k = 5; k >= 0; k--) {
    var d = new Date(now.getFullYear(), now.getMonth() - k, 1), key = d.getFullYear() * 12 + d.getMonth();
    months.push({ label: MONTHS[d.getMonth()], value: Math.round(vals("payment").filter(function (p) { return monthOf(p.date) === key; }).reduce(function (s, p) { return s + Number(p.amount || 0); }, 0)), tone: k === 0 ? "pink" : "yellow" });
  }
  var age = [0, 0, 0, 0];
  open.forEach(function (r) {
    var due = parseShort(r.v.dueDate), m = due ? Math.floor((Date.now() - due.getTime()) / (30 * 86400000)) : 0;
    age[m <= 0 ? 0 : m === 1 ? 1 : m === 2 ? 2 : 3]++;
  });
  var mk = thisMonthKey();
  var fac = facilities().map(function (f, i) {
    return { label: f.name, value: vals("booking").filter(function (b) { var dd = b.day && parseShort(shortDateFromKey(b.day)); return b.status === "Approved" && b.place === f.name && dd && dd.getFullYear() * 12 + dd.getMonth() === mk; }).length, tone: ["blue", "yellow", "green", "pink"][i % 4] };
  });
  return { units: units, nUnpaid: nUnpaid, gr: gr, months: months, age: age, fac: fac };
}
// '2026-10-16' -> 'Oct 16, 2026'.
function shortDateFromKey(k) { var p = String(k).split("-"); return p.length === 3 ? MONTHS[+p[1] - 1] + " " + (+p[2]) + ", " + p[0] : ""; }
// PAGE: Reports. Six sections: Overview, Money, Facilities, Requests and upkeep, Residents, Export.
function repTab() { return ["overview", "money", "facilities", "upkeep", "residents", "export"].indexOf(state.repTab) >= 0 ? state.repTab : "overview"; }
// One action card (same look as the Finance and Maintenance attention lists).
function repCard(tone, ico, title, text, acts) {
  return '<div class="fx-card ' + tone + '"><span class="fx-ico">' + icon(ico) + '</span><div class="fx-main"><b>' + title + "</b><small>" + text + '</small></div><div class="fx-act">' + (acts || "") + "</div></div>";
}
function repRow(label, value, js) {
  return (js ? '<button type="button" class="am-row am-link" onclick="' + js + '">' : '<div class="am-row">') + "<div><b>" + label + '</b></div><span class="rep-val">' + value + "</span>" + (js ? "</button>" : "</div>");
}
// '2026-11-03' -> a month key (year * 12 + month), or null.
function isoMonthKey(s) { var p = String(s || "").split("-"); return p.length >= 2 && +p[0] ? +p[0] * 12 + (+p[1] - 1) : null; }
function viewReports() {
  var r = reportData(), total = r.units.length, tab = repTab(), mk = thisMonthKey();
  var up = window.upkeepStats ? upkeepStats() : null;
  var plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };
  var empty = '<p class="empty">Nothing to show yet.</p>';
  var sumPaid = function (m) { return Math.round(vals("payment").filter(function (p) { return monthOf(p.date) === m; }).reduce(function (s, p) { return s + Number(p.amount || 0); }, 0)); };
  var spentIn = function (m) { return Math.round(vals("expense").filter(function (e) { return isoMonthKey(e.date) === m; }).reduce(function (s, e) { return s + expTotal(e); }, 0)); };
  var collected = sumPaid(mk), lastCollected = sumPaid(mk - 1), spent = spentIn(mk);
  var open = list("due").filter(function (d) { return !d.v.paid; });
  var outstanding = open.reduce(function (s, d) { return s + Number(d.v.amount || 0); }, 0);
  var overdue = open.filter(function (d) { return isOverdue(d.v); }), overdueSum = overdue.reduce(function (s, d) { return s + Number(d.v.amount || 0); }, 0);
  var occ = r.units.filter(function (u) { return u.v.status !== "Vacant"; }).length, vacant = total - occ;
  var occPct = total ? Math.round(occ / total * 100) : 0, paidPct = total ? Math.round((total - r.nUnpaid) / total * 100) : 0;
  var openGr = r.gr[0] + r.gr[1];
  var bookings = vals("booking"), pendingBk = bookings.filter(function (b) { return b.status === "Pending"; }).length;
  var approvedBk = r.fac.reduce(function (s, f) { return s + f.value; }, 0);
  var slots = list("slot"), slotsUsed = slots.filter(function (s) { return s.v.unit; }).length;
  var renew = typeof parkRenewalItems === "function" ? parkRenewalItems().length : 0;
  var openPolls = pollsAll().filter(function (p) { return p.open; }), closedPolls = pollsAll().filter(function (p) { return !p.open; });
  var turnout = function (p) { return list("vote").filter(function (x) { return Number(x.v.poll) === p.id; }).length; };
  var go = function (v) { return "set({view:'" + v + "'})"; };
  var tiles = function (arr) { return '<div class="stat-row">' + arr.join("") + "</div>"; };
  var cardOf = function (title, hint, inner) { return '<div class="card"><h2>' + title + '</h2><p class="hint" style="margin:4px 0 12px">' + hint + "</p>" + inner + "</div>"; };
  var usage = Object.keys(USAGE_NAMES).map(function (k, i) { return { label: USAGE_NAMES[k], value: r.units.filter(function (u) { return (u.v.usage || "owner") === k; }).length, tone: ["green", "blue", "yellow", "pink", "ink", "blue"][i] }; }).filter(function (p) { return p.value > 0; });
  var grd = ["Open", "In progress", "Resolved"].map(function (n, k) { return { label: n, value: r.gr[k], tone: ["pink", "yellow", "green"][k] }; });
  var months6 = function (fn) {
    var now = new Date(), out = [];
    for (var k = 5; k >= 0; k--) { var d = new Date(now.getFullYear(), now.getMonth() - k, 1); out.push({ label: MONTHS[d.getMonth()], value: fn(d.getFullYear() * 12 + d.getMonth()), tone: k === 0 ? "pink" : "yellow" }); }
    return out;
  };

  /* --- Overview --- */
  var attn = [];
  if (overdue.length) attn.push(repCard("bad", "fin", plural(overdue.length, "overdue charge") + " · " + peso(overdueSum), "Unpaid and past the due date. Open Finance to send reminders or record a payment.", '<button class="btn primary" onclick="set({view:\'fin\',finTab:\'charges\',finFilter:\'unpaid\',finPage:0})">Open Finance</button>'));
  if (pendingBk) attn.push(repCard("warn", "fac", plural(pendingBk, "booking request") + " waiting", "Residents asked to book a facility. Approve or decline them.", '<button class="btn primary" onclick="set({view:\'fac\',facTab:\'requests\'})">Open Facility</button>'));
  if (openGr) attn.push(repCard("warn", "req", plural(openGr, "open complaint") + (up && up.unassigned ? " · " + up.unassigned + " not assigned" : ""), "Residents reported these. Assign someone to fix them and move them forward.", '<button class="btn primary" onclick="' + go("req") + '">Open Complaints</button>'));
  if (up && (up.overdue || up.equipBad)) attn.push(repCard("warn", "maint", (up.overdue ? plural(up.overdue, "overdue maintenance task") : "") + (up.overdue && up.equipBad ? " · " : "") + (up.equipBad ? up.equipBad + " equipment not working" : ""), "Scheduled upkeep that is late, or equipment that needs repair.", '<button class="btn primary" onclick="' + go("maint") + '">Open Maintenance</button>'));
  if (renew) attn.push(repCard("warn", "parking", plural(renew, "parking rental") + " to renew", "Rentals that are ending or already ended.", '<button class="btn primary" onclick="' + go("parking") + '">Open Parking</button>'));
  if (!attn.length) attn.push(repCard("good", "reports", "All clear", "No overdue charges, waiting requests or late upkeep.", ""));
  var glance = repRow("Parking slots in use", slotsUsed + " of " + slots.length, go("parking")) + repRow("Approved bookings this month", String(approvedBk), "set({repTab:'facilities'})") +
    (up && up.equip ? repRow("Equipment working", (up.equip - up.equipBad) + " of " + up.equip, "set({repTab:'upkeep'})") : "") +
    (up && up.avg != null ? repRow("Average repair time", up.avg < 1 ? "Under a day" : up.avg.toFixed(1) + " days", "set({repTab:'upkeep'})") : "") +
    repRow("Open polls", openPolls.length ? openPolls.length + " · " + Math.round(openPolls.reduce(function (s, p) { return s + turnout(p); }, 0) / (total * openPolls.length || 1) * 100) + "% average turnout" : "None", "set({repTab:'residents'})");
  var overview = tiles([
    statBtn(peso(collected), "Collected this month" + (lastCollected ? " · last month " + peso(lastCollected) : ""), "good", false, "set({repTab:'money'})"),
    statBtn(total ? paidPct + "%" : "—", "Units paid up · " + r.nUnpaid + " with unpaid dues", r.nUnpaid ? "warn" : "good", false, "set({repTab:'money'})"),
    statBtn(total ? occPct + "%" : "—", "Occupied · " + vacant + " vacant", "", false, "set({repTab:'residents'})"),
    statBtn(String(openGr), "Open requests", openGr ? "warn" : "", false, "set({repTab:'upkeep'})")]) +
    '<div class="fx-group"><div class="fx-head"><h2>Needs your attention</h2></div>' + attn.join("") + "</div>" +
    '<div class="fin-two">' + cardOf("Collections, last 6 months", "Money received, in pesos.", barChart(months6(sumPaid), "₱")) + cardOf("At a glance", "Tap a line to see more.", glance) + "</div>";

  /* --- Money --- */
  var ageDefs = [["Not yet due", "#14A38B"], ["1–30 days late", "#E5C13A"], ["31–60 days late", "#E8914A"], ["Over 60 days late", "#D8584A"]], age = ageDefs.map(function () { return { n: 0, sum: 0 }; });
  open.forEach(function (d) { var dl = daysLate(d.v), k = dl == null || dl < 1 ? 0 : dl <= 30 ? 1 : dl <= 60 ? 2 : 3; age[k].n++; age[k].sum += Number(d.v.amount || 0); });
  var ageHtml = open.length ? ageDefs.map(function (a, i) {
    return '<div class="fin-age-row"><span>' + a[0] + '</span><div class="fin-age-bar"><i style="width:' + (outstanding ? Math.round(age[i].sum / outstanding * 100) : 0) + "%;background:" + a[1] + '"></i></div><b>' + peso(age[i].sum) + "</b><small>" + plural(age[i].n, "charge") + "</small></div>";
  }).join("") : '<p class="hint" style="margin:0">No unpaid charges.</p>';
  var net = collected - spent;
  var money = tiles([
    statBtn(peso(collected), "Collected this month", "good", false, go("fin")),
    statBtn(peso(spent), "Spent this month", "", false, go("expenses")),
    statBtn((net < 0 ? "−" : "") + peso(Math.abs(net)), net < 0 ? "Short this month" : "Left this month", net < 0 ? "warn" : "good", false, ""),
    statBtn(peso(outstanding), "Unpaid · " + plural(overdue.length, "charge") + " overdue", overdue.length ? "warn" : "", false, "set({view:'fin',finTab:'charges',finFilter:'unpaid',finPage:0})")]) +
    '<div class="fin-two">' + cardOf("Collected, last 6 months", "Money received from residents, in pesos.", barChart(months6(sumPaid), "₱")) + cardOf("Spent, last 6 months", "Everything recorded under Expenses, in pesos.", barChart(months6(spentIn), "₱")) + "</div>" +
    '<div style="margin-top:16px">' + cardOf("Unpaid charges by age", "How long unpaid charges have been past their due date.", ageHtml) + "</div>";

  /* --- Facilities --- */
  var bkStatus = ["Approved", "Pending"].map(function (s, i) { return { label: s, value: bookings.filter(function (b) { return b.status === s; }).length, tone: ["green", "yellow"][i] }; });
  var bkOther = bookings.length - bkStatus[0].value - bkStatus[1].value; if (bkOther > 0) bkStatus.push({ label: "Declined or cancelled", value: bkOther, tone: "pink" });
  var closed = list("mclosure").length;
  var facilities_ = tiles([
    statBtn(String(approvedBk), "Approved bookings this month", "good", false, "set({view:'fac',facTab:'slots'})"),
    statBtn(String(pendingBk), "Requests waiting", pendingBk ? "warn" : "", false, "set({view:'fac',facTab:'requests'})"),
    statBtn(slotsUsed + " / " + slots.length, "Parking slots in use", "", false, go("parking")),
    statBtn(String(closed), "Closed for maintenance", closed ? "warn" : "", false, go("maint"))]) +
    '<div class="fin-two">' + cardOf("Facility use this month", "Approved bookings for each facility.", r.fac.some(function (f) { return f.value; }) ? barChart(r.fac) : empty) +
    cardOf("Bookings by status", "All booking requests on record.", bookings.length ? donutChart(bkStatus, String(bookings.length), "bookings") : empty) + "</div>" +
    '<div style="margin-top:16px">' + cardOf("Parking", "Slots with a resident, out of every slot in the building.", slots.length ? progressBar("Slots in use", slotsUsed, slots.length, "blue") + (renew ? '<p class="hint" style="margin:10px 0 0">' + plural(renew, "rental") + " to renew.</p>" : "") : empty) + "</div>";

  /* --- Requests and upkeep --- */
  var upkeepTiles = [
    statBtn(String(openGr), "Open complaints" + (up ? " · " + up.unassigned + " not assigned" : ""), openGr ? "warn" : "", false, go("req")),
    statBtn(String(r.gr[2]), "Resolved", "good", false, go("req"))];
  if (up) upkeepTiles.push(statBtn(up.avg == null ? "—" : up.avg < 1 ? "<1 day" : up.avg.toFixed(1) + " days", "Average repair time", "", false, ""), statBtn(peso(up.spendMonth), "Repair spend this month", "", false, go("maint")));
  var cond = up && up.equip ? ["Working", "Needs repair", "Under maintenance"].map(function (s, i) { return { label: s, value: up.equipCounts[s] || 0, tone: ["green", "pink", "yellow"][i] }; }) : null;
  var upkeep = tiles(upkeepTiles) + '<div class="fin-two">' + cardOf("Complaints by status", "Updates as you move requests forward.", r.gr.some(Boolean) ? donutChart(grd, String(r.gr[0] + r.gr[1] + r.gr[2]), "requests") : empty) +
    (cond ? cardOf("Equipment condition", "From the equipment list under Maintenance.", donutChart(cond, String(up.equip), "equipment")) : cardOf("Maintenance", "Scheduled upkeep, equipment and repair costs.", '<button class="btn primary" onclick="' + go("maint") + '">Open Maintenance</button>')) + "</div>" +
    (up && up.tasks ? '<div style="margin-top:16px">' + cardOf("Scheduled upkeep", "Tasks on the maintenance schedule.", progressBar("On schedule", up.tasks - up.overdue, up.tasks, "green") + '<p class="hint" style="margin:10px 0 0">' + plural(up.overdue, "task") + " overdue · " + plural(up.soon, "task") + " due in the next 7 days.</p>") + "</div>" : "");

  /* --- Residents --- */
  var pollRows = openPolls.concat(closedPolls.slice(0, 4)).map(function (p) { return progressBar((p.open ? "" : "Closed · ") + esc(p.q), turnout(p), total, p.open ? "blue" : "green"); }).join("");
  var residents = tiles([
    statBtn(String(total), "Units on record", "", false, go("units")),
    statBtn(total ? occPct + "%" : "—", "Occupied · " + vacant + " vacant", "", false, go("rentals")),
    statBtn(String(r.nUnpaid), "Units with unpaid dues", r.nUnpaid ? "warn" : "good", false, "set({view:'fin',finTab:'charges',finFilter:'unpaid',finPage:0})"),
    statBtn(String(openPolls.length), "Open polls", "", false, go("polls"))]) +
    '<div class="fin-two">' + cardOf("Unit usage", "From the " + total + " units on record.", usage.length ? donutChart(usage, String(total), "units") : empty) +
    cardOf("Poll turnout", "Units that answered each poll.", pollRows || '<p class="empty">No polls yet.</p>') + "</div>";

  /* --- Export --- */
  var exportTab = '<div class="fin-two"><div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>All data (Excel)</h2><p class="hint" style="margin:0">One .xlsx file: a dashboard sheet with key figures and charts, then a neatly formatted sheet for every part of the system (units, accounts, dues, payments, expenses, bookings, parking, complaints and repairs, announcements, events, polls, maintenance, equipment, staff and the activity log). You choose where to save it.</p><div><button class="btn primary" onclick="exportAllData()">Download all data (.xlsx)</button></div></div>' +
    '<div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Summary report (CSV)</h2><p class="hint" style="margin:0">A short list of the main figures: units, earnings this month, units with unpaid dues, open complaints, pending booking requests and parking use.</p><div><button class="btn" onclick="downloadReport()">Download summary (.csv)</button></div></div></div>';

  var tabLabels = [["overview", "Overview", attn.length && !attn[0].match(/fx-card good/) ? attn.length : "", true], ["money", "Money"], ["facilities", "Facilities", pendingBk || "", true], ["upkeep", "Requests & upkeep", openGr || "", true], ["residents", "Residents"], ["export", "Export"]];
  var body = tab === "money" ? money : tab === "facilities" ? facilities_ : tab === "upkeep" ? upkeep : tab === "residents" ? residents : tab === "export" ? exportTab : overview;
  return '<div class="fin-nav">' + subNav(tabLabels, tab, "repTab", tab === "overview" ? '<button class="btn" onclick="downloadReport()">Download report (.csv)</button>' : "") + "</div>" + body;
}
// Downloads the summary report as a CSV file.
function downloadReport() {
  var r = reportData(), c = counts(), total = r.units.length;
  exportCSV("city-residences-report.csv", ["Metric", "Value"], [
    ["Units on record", total], ["Earnings this month", monthEarnings()], ["Units with unpaid dues", r.nUnpaid],
    ["Units paid up", total ? Math.round((total - r.nUnpaid) / total * 100) + "%" : "—"], ["Open grievances", c.grievances],
    ["Pending booking requests", c.bookings], ["Parking slots used", list("slot").filter(function (s) { return s.v.unit; }).length + " of " + list("slot").length]]);
  logAct("Report downloaded", "Reports");
}

/* ==========================================================================
   Complaints and documents
   ========================================================================== */
function viewReq() {
  var grs = newest(list("grievance")), names = ["Open", "In progress", "Resolved"];
  var docs = newest(list("doc"));
  return (grs.length ? '<div class="grid cols-3">' + grs.map(function (r) {
    var g = r.v, s = Math.min(2, Math.max(0, Number(g.stage) || 0));
    var steps = names.map(function (n, k) { return '<span class="chip ' + (k === s ? (k === 2 ? "good" : k === 1 ? "warn" : "bad") : "info") + '" style="' + (k === s ? "" : "background:#F1E9D8;color:#6F6753") + '">' + n + "</span>"; }).join(" ");
    return '<div class="card"><div><div style="font:700 17px \'Bricolage Grotesque\',\'Source Sans 3\',sans-serif">' + esc(g.title) + '</div><div style="font-size:12px;color:var(--muted);margin-top:2px">Reported by ' + esc(g.by || r.unit) + '</div><p style="font-size:13px;color:var(--muted);margin:8px 0 0">' + esc(g.body) + "</p></div>" +
      '<div style="display:flex;gap:6px;margin:10px 0">' + steps + "</div>" + (s < 2 ? '<button class="btn primary" style="width:100%" onclick="advanceGr(\'' + escAttr(r.id) + '\')">' + (s === 0 ? "Start working on it" : "Mark resolved") + "</button>" : "") + "</div>";
  }).join("") + "</div>" : emptyCard("No complaints from residents yet.")) +
    '<div class="card" style="padding:0;overflow:hidden;margin-top:16px"><div class="doc-head"><h2>Community documents</h2><div class="doc-ctl">' +
    '<select id="docCat" aria-label="Category">' + DOC_CATS.map(function (c) { return "<option>" + c + "</option>"; }).join("") + '</select><select id="docAud" aria-label="Who can see it"><option value="all">Everyone</option><option value="admin">Admin only</option></select>' +
    '<input type="file" id="docFileInput" style="display:none" onchange="uploadDoc(this)"><button class="btn primary" onclick="document.getElementById(\'docFileInput\').click()">+ Upload file</button></div></div>' +
    (docs.map(function (r) {
      var d = r.v;
      return '<div class="doc-row"><div class="doc-main"><b>' + esc(d.name) + '</b><div class="doc-meta"><span>' + esc(d.cat || "Other") + '</span><span>' + esc(d.date) + "</span>" + (d.audience === "admin" ? '<span class="chip warn">Admin only</span>' : "") + "</div></div>" +
        '<div class="doc-act"><button class="btn" onclick="openDoc(\'' + escAttr(r.id) + '\')">View</button><button class="btn danger" onclick="removeDoc(\'' + escAttr(r.id) + '\')">Delete</button></div></div>';
    }).join("") || '<div style="padding:18px;border-top:1px solid var(--border2);color:var(--muted)">No documents yet. Upload a file (up to 2 MB).</div>') + "</div>";
}
// Moves a complaint to its next stage.
function advanceGr(id) {
  var row = getRow("grievance", id); if (!row) return;
  act(async function () {
    var st = Math.min(2, (Number(row.value.stage) || 0) + 1);
    await put("grievance", id, row.unit, Object.assign({}, row.value, { stage: st }));
    logAct("Complaint " + (st === 2 ? "resolved" : "in progress") + ": " + row.value.title, "Requests");
  });
}
// Uploads a document for residents.
function uploadDoc(input) {
  var file = input.files && input.files[0]; if (!file) return;
  if (file.size > 2 * 1024 * 1024) { input.value = ""; return toast("That file is bigger than 2 MB. Choose a smaller file."); }
  var cat = document.getElementById("docCat").value, aud = document.getElementById("docAud").value;
  var rd = new FileReader();
  rd.onload = function () {
    act(async function () {
      var b64 = String(rd.result).split(",")[1] || "";
      var m = /^(.*)\.([A-Za-z0-9]+)$/.exec(file.name), name = m ? m[1] : file.name, ext = m ? m[2].toLowerCase() : "";
      var id = String(nextId());
      await put("doc", id, aud === "admin" ? "__admin" : "", { id: id, name: name, cat: cat, date: shortDate(new Date()), audience: aud, ext: ext, raw: b64 });
      logAct("Document uploaded: " + file.name, "Documents");
      toast("Document uploaded.");
    });
    input.value = "";
  };
  rd.readAsDataURL(file);
}
// Deletes a document.
function removeDoc(id) {
  confirmBox("Delete this document?", "Residents will no longer see it.", "Delete", async function () { await del("doc", id); logAct("Document deleted", "Documents"); }, true);
}

/* ==========================================================================
   Parking
   ========================================================================== */
function sortedSlots() { return list("slot").sort(function (a, b) { return naturalCompare(a.id, b.id); }); }
// PAGE: Parking (slots, requests, rentals).
function parkTab() { return ["requests", "slots", "rentals"].indexOf(state.parkTab) >= 0 ? state.parkTab : "requests"; }
function viewParking() {
  var slots = sortedSlots(), used = slots.filter(function (s) { return s.v.unit; }).length, sizes = parkSizes();
  var monthlyIncome = slots.filter(function (s) { return s.v.unit && s.v.plan !== "day" && !parkExpired(s.v); }).reduce(function (t, s) { return t + (Number(s.v.amount) || parkRatesFor(s.v.size || "Regular").month); }, 0);
  var reqs = list("request").filter(function (r) { return !r.v.confirmed; }).sort(function (a, b) { return (a.v.at || 0) - (b.v.at || 0); });
  if (!slots.length) {
    return '<div class="card" style="display:flex;flex-direction:column;gap:10px;max-width:520px"><h2>Set up parking rental</h2><p class="hint" style="margin:0">There are no slots yet. Tell the system how many parking slots the building has. They are named M-01, M-02, and so on.</p>' +
      '<button class="btn primary" onclick="addSlotsForm()">Add slots</button></div>' + (reqs.length ? '<p class="hint" style="margin-top:12px">' + reqs.length + " resident request(s) are waiting for slots.</p>" : "");
  }
  var tab = parkTab(), active = slots.filter(function (s) { return s.v.unit && !parkExpired(s.v); }).length, nRenew = parkRenewalItems().length;
  var tools = tab === "slots" ? '<button class="btn primary" onclick="addSlotsForm()">+ Add slots</button>' : "";
  return '<div class="grid cols-3">' + statCard("Slots in use", used + " of " + slots.length) + statCard("Monthly rentals income", peso(monthlyIncome)) + statCard("Requests waiting", String(reqs.length + nRenew)) + "</div>" +
    '<div style="height:16px"></div>' + subNav([["requests", "Requests", (reqs.length + nRenew) || "", true], ["slots", "Slots", slots.length], ["rentals", "Current rentals", active]], tab, "parkTab", tools) +
    (tab === "slots" ? parkSlotsPage(slots, sizes) : tab === "rentals" ? rentalsCard(slots) : parkRequestsPage(reqs));
}
// Slots tab: the map of every slot.
function parkSlotsPage(slots, sizes) {
  return '<div class="card"><h2>Parking slots</h2>' +
    '<p class="hint">Tap a slot to assign it, edit the rental, remove the resident, rename it or delete it. The price depends on the slot size: ' + sizes.map(function (z) { return "<b>" + esc(z.name) + "</b> " + (z.month ? peso(z.month) + "/month" : "not set") + (z.day ? " · " + peso(z.day) + "/day" : ""); }).join(" · ") + ". Change the rates under Finance &gt; Settings.</p>" +
    '<div class="slotgrid">' + slots.map(function (s) { var h = heldSlots()[s.id]; return '<button class="pslot ' + (s.v.unit ? "used" : h ? "held" : "free") + '" onclick="openSlot(\'' + escAttr(s.id) + '\')"><b>' + esc(s.id) + "</b><small>" + esc(s.v.unit || (h ? "Held · " + h : "Free")) + '</small><small class="psz-tag">' + esc(s.v.size || "Regular") + "</small></button>"; }).join("") + "</div></div>";
}
// The payment a resident sent for parking (method, reference, amount, date, screenshot) and the checks the office looks at.
function parkPayBox(pr, expected) {
  var p = pr.v, pst = p.status, chk = proofCheck(pr), match = Math.abs((Number(p.amount) || 0) - Number(expected)) <= 0.009;
  return '<div class="park-pay"><div class="park-pay-h"><b>Payment sent by the resident</b>' + (pst === "Confirmed" ? '<span class="chip good">Verified</span>' : match ? '<span class="chip good">✓ Amount matches</span>' : '<span class="chip bad">✗ Should be ' + peso(Number(expected)) + "</span>") + "</div>" +
    '<div class="vp-grid"><div><label>Paid through</label><b>' + esc(p.method || "—") + '</b></div><div><label>Reference no.</label><b class="mono">' + esc(p.reference || "—") + '</b></div><div><label>Amount sent</label><b>' + peso(Number(p.amount) || 0) + '</b></div><div><label>Date paid</label><b>' + esc(p.paidOn || "Not given") + '</b></div><div><label>Sent</label><b>' + esc(clockText(proofSentAt(p))) + "</b></div>" +
    '<div class="vp-photo"><label>Screenshot of payment</label>' + (p.image ? '<button type="button" class="vp-thumb" onclick="viewProofImage(\'' + escAttr(pr.id) + '\')" title="Open the screenshot"><img alt="Payment screenshot" src="' + escAttr(p.image) + '"><span>View screenshot</span></button>' : '<b style="color:var(--muted);font-weight:600">None attached</b>') + "</div></div>" +
    (pst !== "Confirmed" && chk.checks ? '<div class="vp-checks">' + chk.checks.map(function (c) { return '<span class="chip ' + (c.ok === true ? "good" : c.ok === false ? "bad" : "") + '">' + (c.ok === true ? "✓ " : c.ok === false ? "✕ " : "• ") + esc(c.label) + "</span>"; }).join("") + "</div>" : "") + "</div>";
}
// Renewals: rentals whose resident sent a renewal payment, announced a walk-in, or said they will not renew.
function parkRenewalCards() {
  var items = parkRenewalItems();
  if (!items.length) return "";
  return '<h3 class="park-h">Renewals</h3><div class="park-reqs">' + items.map(function (x) {
    var s = x.slot, v = s.v, amt = parkRenewAmount(s.id, v), sid = escAttr(s.id), d = x.info;
    var chip = x.leave ? '<span class="chip info">Will not renew</span>' : x.proof ? '<span class="chip warn">Renewal payment sent</span>' : '<span class="chip warn">Walk-in · ' + (x.walkin.value.day === dayKey(new Date()) ? "coming today" : "expected " + esc(usageDate(x.walkin.value.day))) + "</span>";
    var facts = '<div class="vp-grid"><div><label>Slot</label><b>' + esc(s.id) + " · " + esc(v.size || "Regular") + '</b></div><div><label>Rental runs until</label><b>' + esc(usageDate(v.until || "")) + '</b></div><div><label>Next payment due</label><b>' + (d ? esc(usageDate(d.nextDue)) + " (" + esc(parkDaysText(d.days)) + ")" : "—") + '</b></div><div><label>Renewal amount</label><b>' + peso(amt) + "</b></div></div>";
    var body = "", btns = "";
    if (x.leave) body = '<div class="park-pay wait"><b>The resident told the office they will not renew.</b>' + (x.leave.value.note ? " “" + esc(x.leave.value.note) + "”" : "") + " The slot stays theirs until " + esc(usageDate(v.until || "")) + ". After that, remove them from Current rentals to free it.</div>";
    else if (x.proof) {
      body = parkPayBox(x.proof, amt);
      btns = '<button class="btn primary" onclick="confirmProof(\'' + escAttr(x.proof.id) + '\')">Verify and renew ' + esc(s.id) + '</button><button class="btn" onclick="rejectProof(\'' + escAttr(x.proof.id) + '\')">Reject payment</button>';
    } else {
      body = '<div class="park-pay wait"><b>Walk-in.</b> ' + esc(walkinText(x.walkin.value, v.unit)) + " They pay at the counter. Record it when they do (cash, check, card or e-wallet).</div>";
      btns = '<button class="btn primary" onclick="parkRenewPay(\'' + sid + '\')">Record walk-in payment</button>';
    }
    return '<article class="card park-req"><div class="park-req-h"><span class="vp-av">' + esc(String(v.unit).replace(/^Unit\s*/i, "")) + '</span><div class="vp-who"><b>' + esc(v.unit) + "</b><small>Renewal of " + esc(s.id) + "</small></div>" + chip + "</div>" + facts + body + (btns ? '<div class="vp-actions">' + btns + "</div>" : "") + "</article>";
  }).join("") + "</div>";
}
// Requests tab: renewals first, then one card for each resident request, with the payment they sent (reference, date, screenshot).
function parkRequestsPage(reqs) {
  var renewals = parkRenewalCards();
  if (!reqs.length) return renewals + '<div class="card"><p class="empty" style="margin:0">No new requests waiting. When a resident reserves a slot it shows up here.</p></div>';
  return renewals + (renewals ? '<h3 class="park-h">New requests</h3>' : "") + '<p class="hint" style="margin:0 0 12px">A reserved slot is assigned only after its payment is verified. Check the reference number and the screenshot, then verify. A resident who chose Walk-in shows here too; record the payment when they come to the office.</p><div class="park-reqs">' + reqs.map(function (r) {
    var v = r.v, id = escAttr(r.id), pr = v.slot ? parkProof(r.id, v.slot) : null, pst = pr ? pr.v.status : "", priced = !!(v.slot && v.amount), w = walkinOf(r.id, false);
    var wchip = '<span class="chip warn">Walk-in · ' + (w && w.value.day === dayKey(new Date()) ? "coming today" : w ? "expected " + esc(usageDate(w.value.day)) : "") + "</span>";
    var chip = !priced ? (v.slot ? '<span class="chip info">Chose ' + esc(v.slot) + "</span>" : '<span class="chip info">Asked for a slot</span>') : pr ? (pst === "Confirmed" ? '<span class="chip good">Payment verified</span>' : '<span class="chip warn">Payment sent</span>') : w ? wchip : '<span class="chip info">Waiting for payment</span>';
    var facts = '<div class="vp-grid">' + (v.slot ? '<div><label>Slot</label><b>' + esc(v.slot) + " · " + esc(slotSize(v.slot)) + "</b></div>" : "") + (v.plan ? '<div><label>Rental</label><b>' + esc(parkPlanText(v.plan, v.days)) + "</b></div>" : "") + (v.amount ? '<div><label>Amount to pay</label><b>' + peso(Number(v.amount)) + "</b></div>" : "") + '<div><label>Requested</label><b>' + esc(v.when || "") + "</b></div></div>";
    var pay = "", btns = "";
    if (priced && pr) {
      pay = parkPayBox(pr, v.amount);
      btns = pst === "Confirmed" ? '<button class="btn primary" onclick="approveParking(\'' + id + '\')">Assign ' + esc(v.slot) + "</button>" : '<button class="btn primary" onclick="confirmProof(\'' + escAttr(pr.id) + '\')">Verify and assign ' + esc(v.slot) + '</button><button class="btn" onclick="rejectProof(\'' + escAttr(pr.id) + '\')">Reject payment</button>';
    } else if (priced && w) {
      pay = '<div class="park-pay wait"><b>Walk-in.</b> ' + esc(walkinText(w.value, v.who || v.unit)) + " They pay at the counter. Record it when they do (cash, check, card or e-wallet).</div>";
      btns = '<button class="btn primary" onclick="parkOfficePay(\'' + id + '\')">Record walk-in payment</button>';
    } else if (priced) {
      pay = '<div class="park-pay wait"><b>No payment yet.</b> The slot can only be assigned after the payment is verified. The resident sends the reference number and a screenshot from their Parking page, or taps Walk-in to pay at the office.</div>';
      btns = '<button class="btn primary" onclick="parkOfficePay(\'' + id + '\')">Record walk-in payment</button>';
    } else {
      btns = '<button class="btn primary" onclick="approveParking(\'' + id + '\')">Assign' + (v.slot ? " " + esc(v.slot) : "") + "</button>";
    }
    return '<article class="card park-req"><div class="park-req-h"><span class="vp-av">' + esc(String(v.unit).replace(/^Unit\s*/i, "")) + '</span><div class="vp-who"><b>' + esc(v.unit) + "</b><small>" + esc(v.who || "") + "</small></div>" + chip + "</div>" + facts + pay +
      '<div class="vp-actions">' + btns + '<span style="flex:1"></span><button class="btn" onclick="editParkReq(\'' + id + '\')">Edit</button><button class="btn" style="color:#A02B1D" onclick="declineParking(\'' + id + '\')">Decline</button></div></article>';
  }).join("") + "</div>";
}
/* who has a slot: one row each, with how long the rental runs and a Remove button */
function rentalsCard(slots) {
  var rows = slots.filter(function (s) { return s.v.unit; }).sort(function (a, b) { return naturalCompare(a.v.unit, b.v.unit); });
  return '<div class="card" style="padding:0;overflow:hidden;margin-top:16px"><div style="padding:14px 18px"><h2 style="margin:0">Current rentals</h2><p class="hint" style="margin:4px 0 0">Everyone who has a slot, and whether it is rented for a month or by the day. Remove ends the rental and frees the slot.</p></div>' +
    tableRows(rows.map(function (s) {
      var v = s.v, exp = parkExpired(v);
      var di = parkDueInfo(v), leaveN = leaveNoteOf(v.unit);
      return '<tr><td style="font-weight:700">' + esc(v.unit) + "</td><td>" + esc(s.id) + '<div class="cell-sub">' + esc(v.size || "Regular") + ' · ' + (v.amount ? peso(Number(v.amount)) : "") + '</div></td><td>' + (v.plan === "day" ? "Daily" : "Monthly") + '</td><td style="color:var(--muted)">' + (v.until ? esc(usageDate(v.from)) + " – " + esc(usageDate(v.until)) : "No end date") + (di ? '<div class="cell-sub">Next payment due ' + esc(usageDate(di.nextDue)) + " (" + esc(parkDaysText(di.days)) + ")</div>" : "") + "</td><td>" +
        (exp ? '<span class="chip bad">Ended</span>' : di && di.soon ? '<span class="chip warn">Renewal due soon</span>' : '<span class="chip good">Active</span>') + (leaveN ? ' <span class="chip info">Will not renew</span>' : "") + ' ' + (v.plan === "day" ? "" : '<button class="btn primary" style="min-height:32px;padding:0 10px;font-size:12px" onclick="parkRenewPay(\'' + escAttr(s.id) + '\')">Renew</button> ') + '<button class="btn" style="min-height:32px;padding:0 10px;font-size:12px" onclick="editRental(\'' + escAttr(s.id) + '\')">Edit</button> <button class="btn" style="min-height:32px;padding:0 10px;font-size:12px;color:#A02B1D" onclick="removeRental(\'' + escAttr(s.id) + '\')">Remove</button></td></tr>';
    }), ["UNIT", "SLOT", "PLAN", "RENTAL PERIOD", "STATUS"], "No slot is rented yet.") + "</div>";
}
/* the next n slot names (M-01, M-02, ...) that no slot uses yet, so adding never overwrites a slot */
function freshSlotIds(n) {
  var used = {}, top = 0;
  list("slot").forEach(function (r) { used[r.id] = true; var m = /^M-(\d+)$/.exec(r.id); if (m) top = Math.max(top, Number(m[1])); });
  var out = [], i = top;
  while (out.length < n) { i++; var id = "M-" + pad(i); if (!used[id]) out.push(id); }
  return out;
}
// Popup form to add parking slots.
function addSlotsForm() {
  openForm({
    title: "Add parking slots", intro: "How many slots should be added? Existing slots stay as they are.",
    fields: [{ name: "n", label: "Number of slots to add", type: "number", value: sortedSlots().length ? "" : "24" }, { name: "size", label: "Slot size", type: "select", options: parkSizes().map(function (z) { return z.name + (z.sqm ? " (" + z.sqm + " sqm)" : ""); }), value: "Regular" + (parkRatesFor("Regular").sqm ? " (" + parkRatesFor("Regular").sqm + " sqm)" : "") }], submit: "Add",
    onSubmit: async function (d) {
      var n = parseInt(d.n, 10);
      if (!(n >= 1 && n <= 200)) return { error: "Enter a number from 1 to 200." };
      var ids = freshSlotIds(n);
      var size = String(d.size || "Regular").replace(/ \(.*$/, "");
      for (var i = 0; i < ids.length; i++) await put("slot", ids[i], "", { id: ids[i], size: size });
      logAct(n + " " + size.toLowerCase() + " parking slot" + (n === 1 ? "" : "s") + " added", "Parking");
    }
  });
}
// Click on a slot: shows who has it, or (if free) the form to assign it to a unit.
function openSlot(id) {
  var s = getRow("slot", id); if (!s) return;
  if (s.value.unit) {
    openModal("<h2>" + esc(id) + "</h2><p>Assigned to <b>" + esc(s.value.unit) + '</b>.</p><p class="hint" style="margin:0">' + esc(parkRentalLine(s.value) || "Monthly") + (parkExpired(s.value) ? " (ended)" : "") + (s.value.amount ? " · " + peso(Number(s.value.amount)) : "") + '</p><div class="modal-actions"><button class="btn primary" onclick="editRental(\'' + escAttr(id) + '\')">Edit rental</button><button class="btn" onclick="removeRental(\'' + escAttr(id) + '\')">Remove resident</button><button class="btn" onclick="slotSizeForm(\'' + escAttr(id) + '\')">Size: ' + esc(s.value.size || "Regular") + '</button><button class="btn" onclick="renameSlotForm(\'' + escAttr(id) + '\')">Rename</button><button class="btn" style="color:#A02B1D" onclick="removeSlot(\'' + escAttr(id) + '\')">Delete</button><button class="btn" onclick="closeModal()">Keep</button></div>');
  } else {
    var taken = vals("slot").map(function (x) { return x.unit; });
    var choices = unitNames().filter(function (u) { return taken.indexOf(u) < 0; });
    var pick = choices.length ? '<label class="fl">Unit<select id="pkUnit">' + choices.map(function (u) { return "<option>" + esc(u) + "</option>"; }).join("") + '</select></label>' : '<p class="hint">Every unit already has a slot, or there are no units yet.</p>';
    var plan = '<label class="fl">Rental<select id="pkPlan"><option value="month">Monthly (1 month)</option><option value="day">Daily (by the day)</option></select></label><label class="fl">Number of days (daily only)<input id="pkDays" type="number" min="1" max="365" value="1"></label>';
    openModal("<h2>" + esc(id) + '</h2><p>This is a <b>' + esc(s.value.size || "Regular") + "</b> slot (" + peso(parkRatesFor(s.value.size || "Regular").month) + "/month" + (parkRatesFor(s.value.size || "Regular").day ? ", " + peso(parkRatesFor(s.value.size || "Regular").day) + "/day" : "") + '). It is free. Choose a unit and how long it rents it, or change the size, rename or delete the slot.</p>' + pick + (choices.length ? plan : "") + '<div class="modal-actions">' + (choices.length ? '<button class="btn primary" onclick="assignSlot(\'' + escAttr(id) + '\')">Assign slot</button>' : "") + '<button class="btn" onclick="slotSizeForm(\'' + escAttr(id) + '\')">Size: ' + esc(s.value.size || "Regular") + '</button><button class="btn" onclick="renameSlotForm(\'' + escAttr(id) + '\')">Rename</button><button class="btn" style="color:#A02B1D" onclick="removeSlot(\'' + escAttr(id) + '\')">Delete</button><button class="btn" onclick="closeModal()">Cancel</button></div>');
  }
}
// Assigns a slot to a unit.
function assignSlot(id) {
  var unit = document.getElementById("pkUnit").value, plan = document.getElementById("pkPlan").value, days = parseInt(document.getElementById("pkDays").value, 10) || 1;
  closeModal();
  act(async function () {
    var q = parkQuote(plan, days, slotSize(id));
    var sv = parkSlotValue(id, unit, q.plan, q.days, q.amount); sv.size = slotSize(id);
    await put("slot", id, "", sv);
    var rq = getRow("request", unit);
    if (rq) await put("request", unit, rq.unit, Object.assign({}, rq.value, { confirmed: true }));
    logAct("Parking slot " + id + " assigned to " + unit + " (" + parkPlanText(q.plan, q.days) + ")", "Parking");
    toast(id + " assigned to " + unit + ".");
  });
}
/* the admin takes a resident off a slot: the rental ends and the slot is free again */
function removeRental(id) {
  var s = getRow("slot", id); closeModal(); if (!s || !s.value.unit) return;
  var unit = s.value.unit;
  confirmBox("Remove " + unit + " from " + id + "?", "The " + (s.value.plan === "day" ? "daily" : "monthly") + " rental ends now and " + id + " becomes free for other residents. Nothing is refunded automatically.", "Remove", async function () {
    await put("slot", id, "", { id: id });
    if (getRow("request", unit)) await del("request", unit);
    if (walkinOf(unit, true)) await del("walkin", unit + "|renew");
    if (leaveNoteOf(unit)) await del("renewal", unit);
    logAct("Parking rental ended: " + unit + " removed from " + id, "Parking");
    toast(unit + " removed. " + id + " is free.");
  }, true);
}
// Popup form to change the size of a slot. The size decides the rental price for the next resident.
function slotSizeForm(id) {
  var s = getRow("slot", id); closeModal(); if (!s) return;
  var names = parkSizes().map(function (z) { return z.name; });
  openForm({
    title: "Size of " + id, intro: "The rental price follows the size. " + (s.value.unit ? "The current resident keeps the amount they already pay." : "The next resident pays the rate of this size."),
    fields: [{ name: "size", label: "Slot size", type: "select", options: parkSizes().map(function (z) { return [z.name, z.name + (z.sqm ? " · " + z.sqm + " sqm" : "") + " · " + peso(z.month) + "/month"]; }), value: s.value.size || "Regular" }],
    submit: "Save",
    onSubmit: async function (d) {
      var size = names.indexOf(d.size) >= 0 ? d.size : "Regular";
      await put("slot", id, "", Object.assign({}, s.value, { size: size }));
      logAct("Parking slot " + id + " set to " + size, "Parking");
    }
  });
}
// Popup form to rename a slot.
function renameSlotForm(id) {
  var s = getRow("slot", id); closeModal(); if (!s) return;
  openForm({
    title: "Rename " + id, intro: "Use the name painted on the parking space, e.g. B1-05. The resident keeps the slot.",
    fields: [{ name: "name", label: "Slot name", value: id }], submit: "Save",
    onSubmit: async function (d) {
      var name = String(d.name || "").trim();
      if (!name) return { error: "Enter a name for the slot." };
      if (name === id) return;
      if (list("slot").some(function (r) { return r.id.toLowerCase() === name.toLowerCase(); })) return { error: name + " already exists." };
      await put("slot", name, "", Object.assign({}, s.value, { id: name }));
      await del("slot", id);
      logAct("Parking slot " + id + " renamed to " + name, "Parking");
    }
  });
}
// Deletes a parking slot.
function removeSlot(id) {
  var s = getRow("slot", id); closeModal(); if (!s) return;
  var unit = s.value.unit;
  confirmBox("Delete " + id + "?", unit ? id + " is assigned to " + unit + ". Deleting it takes the slot away from them and removes it from the parking area." : "The slot is removed from the parking area. Nobody is using it.", "Delete", async function () {
    await del("slot", id);
    if (unit && getRow("request", unit)) await del("request", unit);
    logAct("Parking slot " + id + " deleted" + (unit ? " (was " + unit + ")" : ""), "Parking");
  }, true);
}
// Approves a parking request and gives the unit its chosen slot (or the first free one).
function approveParking(unit) {
  var rq = getRow("request", unit); if (!rq) return;
  var chosen = rq.value.slot ? getRow("slot", rq.value.slot) : null;
  var target = chosen ? chosen.id : (sortedSlots().filter(function (s) { return !s.v.unit && !heldSlots()[s.id]; })[0] || {}).id;
  if (!target) return toast("There are no free slots right now.");
  if (chosen && chosen.value.unit) return toast(chosen.id + " is already taken. Decline this request or ask the resident to pick another slot.");
  act(async function () {
    await put("slot", target, "", parkSlotFromRequest(target, rq.value));
    await put("request", unit, rq.unit, Object.assign({}, rq.value, { confirmed: true }));
    logAct("Parking slot " + target + " assigned to " + unit + " (" + parkPlanText(rq.value.plan, rq.value.days) + ")", "Parking");
    toast(target + " assigned to " + unit + ".");
  });
}
/* walk-in: the resident pays at the counter. The form asks how (cash, check, card, e-wallet) and how much. */
function officePayFields(amount) {
  return [
    { name: "via", label: "Paid at the counter by", type: "select", options: WALKIN_VIA.map(function (x) { return x[0]; }), value: WALKIN_VIA[0][0] },
    { name: "amount", label: "Amount received (₱)", type: "number", value: String(amount || "") },
    { name: "ref", label: "Receipt or reference no. (optional)", placeholder: "e.g. OR-1042, or the card or e-wallet reference" }
  ];
}
// A walk-in payment for a reserved slot: record it (receipt), assign the slot, text the resident.
function parkOfficePay(unit) {
  var rq = getRow("request", unit); if (!rq || !rq.value.slot) return;
  openForm({
    title: "Walk-in payment",
    intro: esc(unit) + " paid for " + esc(rq.value.slot) + " at the office. Recording it issues a provisional receipt and assigns the slot.",
    fields: officePayFields(rq.value.amount),
    submit: "Record payment and assign",
    onSubmit: async function (d) {
      var amt = Number(d.amount); if (!(amt > 0)) return { error: "Enter the amount received." };
      var cur = getRow("request", unit); if (!cur || cur.value.confirmed) return { error: "This request was already handled." };
      var sl = getRow("slot", cur.value.slot); if (!sl || sl.value.unit) return { error: cur.value.slot + " is already taken." };
      var id = nextId(), today = shortDate(new Date());
      await put("proof", id, unit, { id: id, unit: unit, payer: cur.value.who || whoOf(unit), forText: PARK_FOR, method: walkinMethod(d.via), via: d.via, reference: String(d.ref || "").trim() || "OFFICE-" + id, amount: amt, date: today, at: Date.now(), status: "Pending", paidOn: today, slot: cur.value.slot });
      toast(await postProof(id));
    }
  });
}
// A walk-in payment to renew a monthly rental.
function parkRenewPay(slotId) {
  var sl = getRow("slot", slotId); if (!sl || !sl.value.unit) return;
  var unit = sl.value.unit, d0 = parkDueInfo(sl.value);
  openForm({
    title: "Renew " + slotId + " · " + unit,
    intro: esc(unit) + " pays to renew " + esc(slotId) + (d0 ? ". The rental now runs until " + esc(usageDate(d0.until)) + "; one more month is added" : "") + ". Recording it issues a provisional receipt and extends the rental.",
    fields: officePayFields(parkRenewAmount(slotId, sl.value)),
    submit: "Record payment and renew",
    onSubmit: async function (d) {
      var amt = Number(d.amount); if (!(amt > 0)) return { error: "Enter the amount received." };
      var cur = getRow("slot", slotId); if (!cur || cur.value.unit !== unit) return { error: "This rental changed. Close this and try again." };
      var id = nextId(), today = shortDate(new Date());
      await put("proof", id, unit, { id: id, unit: unit, payer: whoOf(unit), forText: PARK_FOR, method: walkinMethod(d.via), via: d.via, reference: String(d.ref || "").trim() || "OFFICE-" + id, amount: amt, date: today, at: Date.now(), status: "Pending", paidOn: today, slot: slotId, renew: true });
      toast(await postProof(id));
    }
  });
}
// Change a resident's request: the slot, the rental and the amount.
function editParkReq(unit) {
  var rq = getRow("request", unit); if (!rq) return;
  var v = rq.value, held = heldSlots();
  var free = sortedSlots().filter(function (s) { return !s.v.unit && (!held[s.id] || held[s.id] === unit); });
  var opts = free.map(function (s) { var r = parkRatesFor(s.v.size || "Regular"); return [s.id, s.id + " · " + (s.v.size || "Regular") + (r.month ? " · " + peso(r.month) + "/month" : "")]; });
  if (v.slot && !opts.some(function (o) { return o[0] === v.slot; })) opts.unshift([v.slot, v.slot]);
  openForm({
    title: "Edit request · " + unit,
    intro: "Change the slot or the rental. The amount follows the slot size and rental unless you type a different one. If the resident already sent a payment, it moves to the new slot.",
    fields: [{ name: "slot", label: "Slot", type: "select", options: opts.length ? opts : [["", "No free slot"]], value: v.slot || "" },
      { name: "plan", label: "Rental", type: "select", options: [["month", "Monthly (1 month)"], ["day", "Daily (by the day)"]], value: v.plan === "day" ? "day" : "month" },
      { name: "days", label: "Number of days (daily only)", type: "number", value: String(v.days || 1) },
      { name: "amount", label: "Amount (₱)", type: "number", value: String(v.amount || "") }],
    submit: "Save changes",
    onSubmit: async function (d) {
      var cur = getRow("request", unit); if (!cur || cur.value.confirmed) return { error: "This request was already handled." };
      var o = cur.value, slot = d.slot || o.slot, plan = d.plan === "day" ? "day" : "month", days = parseInt(d.days, 10) || 1;
      if (plan === "day" && !(days >= 1 && days <= 365)) return { error: "Enter 1 to 365 days." };
      if (slot && slot !== o.slot) { var sl = getRow("slot", slot); if (!sl || sl.value.unit || (heldSlots()[slot] && heldSlots()[slot] !== unit)) return { error: slot + " is not free." }; }
      var q = parkQuote(plan, days, slot ? slotSize(slot) : "Regular"), typed = Number(d.amount);
      var changed = slot !== o.slot || plan !== (o.plan || "month") || (plan === "day" && days !== (o.days || 1));
      var amount = typed > 0 && typed !== Number(o.amount) ? typed : changed ? q.amount : Number(o.amount) || q.amount;
      await put("request", unit, cur.unit, Object.assign({}, o, { slot: slot, plan: q.plan, days: q.days, amount: amount }));
      if (slot !== o.slot) {
        var pr = o.slot ? parkProof(unit, o.slot) : null;
        if (pr && pr.v.status === "Pending") await put("proof", pr.id, pr.unit, Object.assign({}, pr.v, { slot: slot }));
      }
      logAct("Parking request edited, " + unit + " (" + (slot || "no slot") + ", " + parkPlanText(q.plan, q.days) + ", " + peso(amount) + ")", "Parking");
      toast("Request updated.");
    }
  });
}
// Change a current rental: who has the slot, monthly or daily, the dates and the amount.
function editRental(id) {
  var s = getRow("slot", id); closeModal(); if (!s || !s.value.unit) return;
  var v = s.value, taken = {};
  vals("slot").forEach(function (x) { if (x.unit && x.id !== id) taken[x.unit] = 1; });
  var units = unitNames().filter(function (u) { return !taken[u] || u === v.unit; });
  openForm({
    title: "Edit rental · " + id,
    intro: "Change who rents " + esc(id) + ", whether it is monthly or daily, the dates and the amount. The change applies right away.",
    fields: [{ name: "unit", label: "Unit", type: "select", options: units, value: v.unit },
      { name: "plan", label: "Rental", type: "select", options: [["month", "Monthly"], ["day", "Daily"]], value: v.plan === "day" ? "day" : "month" },
      { name: "from", label: "Starts", type: "date", value: v.from || dayKey(new Date()) },
      { name: "until", label: "Ends", type: "date", value: v.until || "" },
      { name: "amount", label: "Amount (₱)", type: "number", value: String(v.amount || "") }],
    submit: "Save changes",
    onSubmit: async function (d) {
      if (!d.from) return { error: "Choose the start date." };
      if (d.until && d.until < d.from) return { error: "The end date must be on or after the start date." };
      var amt = Number(d.amount); if (d.amount !== "" && !(amt >= 0)) return { error: "Enter a valid amount." };
      await put("slot", id, "", Object.assign({}, v, { unit: d.unit, plan: d.plan === "day" ? "day" : "month", from: d.from, until: d.until || parkUntil(d.plan === "day" ? "day" : "month", 1, d.from), amount: amt || 0 }));
      logAct("Parking rental edited: " + id + " · " + d.unit + " (" + (d.plan === "day" ? "daily" : "monthly") + ", " + usageDate(d.from) + " to " + usageDate(d.until || "") + ")", "Parking");
      toast("Rental updated.");
    }
  });
}
// Declines a parking request.
function declineParking(unit) {
  act(async function () { await del("request", unit); logAct("Parking request declined, " + unit, "Parking"); });
}

/* ==========================================================================
   Rentals and unit usage
   ========================================================================== */
function rentalCards(list) {
  return list.map(function (r) {
      var u = r.v, chip = u.usageStatus === "approved" ? '<span class="chip good">Approved</span>' : u.usageStatus === "rejected" ? '<span class="chip bad">Rejected</span>' : '<span class="chip warn">Pending review</span>';
      return '<div class="card rental-card' + (u.usageStatus === "pending" ? " pending" : "") + '" style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><div><span style="font-weight:700;font-size:16px">' + esc(r.id) + '</span><span style="color:var(--muted);font-size:13px"> · ' + esc(u.name || "—") + '</span></div><span style="display:flex;gap:8px;align-items:center">' + chip + '<span class="chip ' + usageChipClass(u.usage) + '">' + esc(usageLabel(u.usage)) + "</span></span></div>" +
        (usageInfoRows(u).length ? '<div class="kv detail-kv">' + usageInfoRows(u).map(function (x) { return "<span>" + esc(x[0]) + "</span><b>" + esc(x[1]) + "</b>"; }).join("") + "</div>" : '<div style="font-size:13px;color:var(--muted)">' + esc(u.statusNote || "No additional details provided.") + "</div>") + (u.usageRemark ? '<div style="font-size:12px;color:#A02B1D">Your note to the resident: “' + esc(u.usageRemark) + "”</div>" : "") +
        (u.usageStatus === "pending" || !u.usageStatus ? '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;border-top:1px solid var(--border2);padding-top:10px"><div class="field" style="flex-grow:1;min-width:200px"><label style="font-size:12px;font-weight:700;color:var(--muted)">Note (optional, shown to resident if rejected)</label><input id="rentalNote-' + escAttr(r.id.replace(/\s+/g, "")) + '" placeholder="e.g. Please submit your barangay business permit"></div><button class="btn primary" onclick="rentalAct(\'' + escAttr(r.id) + '\',\'approved\')">Approve</button><button class="btn" onclick="rentalAct(\'' + escAttr(r.id) + '\',\'rejected\')">Reject</button></div>' : "") + "</div>";
  }).join("");
}
function viewRentals() {
  var units = sortedUnits(), flagged = units.filter(function (r) { return needsApproval(r.v); });
  // pending reviews first, then the rest in unit order
  var waiting = flagged.filter(function (r) { return r.v.usageStatus === "pending"; }), decided = flagged.filter(function (r) { return r.v.usageStatus !== "pending"; });
  var pending = flagged.filter(function (r) { return r.v.usageStatus === "pending"; }).length;
  var approved = flagged.filter(function (r) { return r.v.usageStatus === "approved"; }).length;
  var rejected = flagged.filter(function (r) { return r.v.usageStatus === "rejected"; }).length;
  return '<div class="grid cols-3">' + statCard("Awaiting review", String(pending)) + statCard("Approved", String(approved)) + statCard("Rejected", String(rejected)) + "</div>" +
    '<div class="card" style="margin-top:16px;font-size:13px;color:var(--muted)">Residents declare this themselves under their portal\'s <b>Unit Status</b> page. Short-term rentals (e.g. Airbnb) and home-based businesses need your review here before they are marked Approved — owner-occupied units and long-term tenant leases do not need approval.</div>' +
    (waiting.length === 0 ? '<div class="card" style="margin-top:16px;color:var(--muted)">Nothing is waiting for your review right now.' + (flagged.length ? '' : ' No unit has declared a short-term rental or business yet.') + '</div>' : '<div class="rental-grid">' + rentalCards(pageSlice(waiting, 6, "rentWaitPage")) + "</div>" + pagerPN(waiting.length, 6, "rentWaitPage")) +
    (decided.length ? '<details class="card" style="margin-top:16px"' + (state.rentDecPage ? " open" : "") + '><summary style="cursor:pointer;font-weight:700">Already decided: ' + approved + " approved, " + rejected + ' rejected</summary><div class="rental-grid" style="margin-top:14px">' + rentalCards(pageSlice(decided, 6, "rentDecPage")) + "</div>" + pagerPN(decided.length, 6, "rentDecPage") + "</details>" : "") +
    '<div class="card" style="padding:0;overflow:hidden;margin-top:16px"><div style="display:flex;align-items:center;padding:14px 18px"><h2 style="font-size:19px;flex-grow:1">All units by usage</h2><button class="btn" onclick="exportUnits()">Export .csv</button></div>' +
    tableRows(pageSlice(units, 10, "rentAllPage").map(function (r) {
      return '<tr><td style="font-weight:700">' + esc(r.id) + "</td><td>" + esc(r.v.name || "—") + "</td><td>" + usageCellHtml(r.v) + '</td><td style="color:var(--muted)">' + esc(r.v.statusNote || "") + '</td><td><button class="btn" style="min-height:32px;padding:0 10px;font-size:12px" onclick="setUsageForm(\'' + escAttr(r.id) + '\')">Change</button></td></tr>';
    }), ["UNIT", "RESIDENT", "USAGE", "NOTE", ""], "No units yet.") + pagerPN(units.length, 10, "rentAllPage") + "</div>";
}
// Approves or rejects a unit's rental/business usage request.
function rentalAct(unit, decision) {
  var u = unitRec(unit); if (!u) return;
  var el = document.getElementById("rentalNote-" + unit.replace(/\s+/g, "")), note = el ? el.value.trim() : "";
  act(async function () {
    await put("unit", unit, unit, Object.assign({}, u, { usageStatus: decision, usageRemark: decision === "rejected" ? (note || "Not approved at this time. Please contact the office.") : "" }));
    logAct((decision === "approved" ? "Approved" : "Rejected") + " unit usage declaration for " + unit, "Units");
  });
}
// Popup form for the admin to set a unit's usage.
function setUsageForm(unit) {
  var u = unitRec(unit) || {};
  openForm({
    title: "Unit usage — " + unit,
    fields: [{ name: "usage", label: "How is the unit used?", type: "select", options: Object.keys(USAGE_NAMES).map(function (k) { return [k, USAGE_NAMES[k]]; }), value: u.usage || "owner" },
      { name: "note", label: "Note (tenant name, platform, business type...)", type: "textarea", value: u.statusNote }],
    onSubmit: async function (d) {
      var date = shortDate(new Date());
      var next = Object.assign({}, u, { usage: d.usage, usageStatus: (d.usage === "shortterm" || d.usage === "business") ? "approved" : "", usageRemark: "", statusNote: d.note, statusDate: date, status: d.usage === "vacant" ? "Vacant" : "Occupied" });
      if (d.usage !== u.usage) delete next.usageInfo;
      await put("unit", unit, unit, next);
      var sid = nextId();
      await put("statusUpdate", sid, unit, { id: sid, unit: unit, key: d.usage, note: d.note, date: date, by: "Admin" });
      logAct(unit + " status set to " + usageLabel(d.usage).toLowerCase(), "Units");
    }
  });
}

/* ==========================================================================
   Activity log
   ========================================================================== */
var LOG_PAGE = 10;
/* page buttons: « ‹ 1 2 [3] 4 5 › » and a "Showing 31–45 of 120" line */
function pagerHtml(total, page, size, fn) {
  var pages = Math.max(1, Math.ceil(total / size)), from = total ? page * size + 1 : 0, to = Math.min(total, (page + 1) * size);
  var lo = Math.max(0, Math.min(page - 2, pages - 5)), hi = Math.min(pages - 1, lo + 4), nums = [];
  for (var i = lo; i <= hi; i++) nums.push('<button class="pg-btn ' + (i === page ? "on" : "") + '" ' + (i === page ? 'aria-current="page"' : "") + ' onclick="' + fn + "(" + i + ')">' + (i + 1) + "</button>");
  return '<div class="pager"><span class="pager-info">Showing ' + from + "–" + to + " of " + total + '</span><div class="pager-btns">' +
    '<button class="pg-btn" ' + (page === 0 ? "disabled" : "") + ' onclick="' + fn + '(0)" aria-label="First page">«</button>' +
    '<button class="pg-btn" ' + (page === 0 ? "disabled" : "") + ' onclick="' + fn + "(" + (page - 1) + ')" aria-label="Previous page">‹ Prev</button>' + nums.join("") +
    '<button class="pg-btn" ' + (page >= pages - 1 ? "disabled" : "") + ' onclick="' + fn + "(" + (page + 1) + ')" aria-label="Next page">Next ›</button>' +
    '<button class="pg-btn" ' + (page >= pages - 1 ? "disabled" : "") + ' onclick="' + fn + "(" + (pages - 1) + ')" aria-label="Last page">»</button></div></div>';
}
// Goes to another page of the activity log.
function goLogPage(n) { state.logPage = Math.max(0, n); render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
// A field name such as "dueDate" shown as "due date".
function logField(k) { return String(k).replace(/([A-Z])/g, " $1").replace(/_/g, " ").toLowerCase(); }
// The entries of the activity log that pass the filters on the page.
function logRows() {
  var all = newest(list("activity")), q = (state.logQ || "").trim().toLowerCase(), now = Date.now(), d0 = new Date(); d0.setHours(0, 0, 0, 0);
  var from = state.logRange === "today" ? d0.getTime() : state.logRange === "7" ? now - 7 * 86400000 : state.logRange === "30" ? now - 30 * 86400000 : 0, to = 0;
  /* a date picked by hand (From / To) replaces the quick "Last 7 days" style range */
  var pf = state.logFrom ? new Date(state.logFrom + "T00:00:00").getTime() : 0, pt = state.logTo ? new Date(state.logTo + "T23:59:59.999").getTime() : 0;
  if (pf || pt) { from = pf; to = pt; }
  var srt = state.logSort || "new", cmp = { old: function (x, y) { return Number(x.v.at) - Number(y.v.at); }, area: function (x, y) { return String(x.v.area || "").localeCompare(String(y.v.area || "")) || Number(y.v.at) - Number(x.v.at); }, who: function (x, y) { return String(x.v.by || "").localeCompare(String(y.v.by || "")) || Number(y.v.at) - Number(x.v.at); } }[srt];
  return { all: all, rows: (cmp ? all.slice().sort(cmp) : all).filter(function (r) {
    var v = r.v;
    if (from && Number(v.at) < from) return false;
    if (to && Number(v.at) > to) return false;
    if (state.logArea && state.logArea !== "all" && (v.area || "") !== state.logArea) return false;
    if (state.logWho && state.logWho !== "all" && (v.role || "admin") !== state.logWho) return false;   // entries from before roles were recorded are administrator actions
    if (!q) return true;
    return (v.title + " " + (v.area || "") + " " + (v.by || "") + " " + (v.unit || "") + " " + logRecs(v).map(function (x) { return x.l + " " + x.ch.map(function (c) { return c.join(" "); }).join(" "); }).join(" ")).toLowerCase().indexOf(q) >= 0;
  }) };
}
// How many days an entry stays "recent". Older entries are kept as plain data (when, who, what) without the field-by-field detail.
var LOG_RECENT_DAYS = 7;
// The changes of one entry that a person made (system-filled fields are left out; so is an "Added" line that has no detail of its own).
function logRecs(v) {
  return (v.recs || []).map(function (x) {
    return { a: x.a, k: x.k, l: x.l, ch: (x.ch || []).filter(function (c) { return auditKeep(c[0]); }) };
  }).filter(function (x) { return x.a !== "update" || x.ch.length; });
}
// The "what changed" part of one entry. Only recent entries get it, and only when there is a real field change to show.
function logChanges(v) {
  if (Date.now() - Number(v.at) > LOG_RECENT_DAYS * 86400000) return "";
  var recs = logRecs(v).filter(function (x) { return x.ch.length; }); if (!recs.length) return "";
  var lines = recs.map(function (x) {
    var verb = x.a === "create" ? "Added" : x.a === "delete" ? "Removed" : "Changed", nm = AUDIT_KIND[x.k] || x.k;
    return '<li><b>' + verb + " " + esc(nm) + ":</b> " + esc(x.l) + "<ul>" + x.ch.map(function (c) { return "<li>" + esc(logField(c[0])) + ': <s>' + esc(c[1]) + "</s> <i>→</i> <b>" + esc(c[2]) + "</b></li>"; }).join("") + "</ul></li>";
  }).join("");
  var nc = recs.reduce(function (t, x) { return t + x.ch.length; }, 0);
  return '<details class="aud-d"><summary>' + nc + " change" + (nc === 1 ? "" : "s") + ' · details</summary><ul class="aud-l">' + lines + "</ul></details>";
}
// PAGE: Activity log. Who did what and what changed, newest first. Entries are only ever added; this page cannot edit or delete them.
function viewLog() {
  var d = logRows(), all = d.all, rows = d.rows, pages = Math.max(1, Math.ceil(rows.length / LOG_PAGE));
  var page = Math.min(Math.max(0, state.logPage || 0), pages - 1), now = Date.now(), d0 = new Date(); d0.setHours(0, 0, 0, 0);
  var cnt = function (ms) { return all.filter(function (r) { return Number(r.v.at) >= ms; }).length; };
  var rg = state.logRange || "7", go = function (k) { return "set({logRange:'" + k + "',logFrom:'',logTo:'',logPage:0})"; }, picked = !!(state.logFrom || state.logTo);
  var tiles = '<div class="stat-row">' + statBtn(cnt(d0.getTime()), "Today", "", rg === "today" && !picked, go("today")) + statBtn(cnt(now - 7 * 86400000), "Last 7 days", "", rg === "7" && !picked, go("7")) + statBtn(cnt(now - 30 * 86400000), "Last 30 days", "", rg === "30" && !picked, go("30")) + statBtn(all.length, "All entries", "", rg === "all" && !picked, go("all")) + "</div>";
  var areas = [];
  all.forEach(function (r) { var a = r.v.area || ""; if (a && areas.indexOf(a) < 0) areas.push(a); });
  areas.sort();
  var sel = function (key, label, val, opts) { return '<select class="fin-kind" aria-label="' + label + '" onchange="set({' + key + ':this.value,logPage:0})"><option value="all">' + label + '</option>' + opts.map(function (o) { return '<option value="' + escAttr(o) + '"' + (val === o ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>"; };
  var active = (state.logQ || "").trim() || (state.logArea && state.logArea !== "all") || (state.logWho && state.logWho !== "all") || picked || rg !== "7" || (state.logSort && state.logSort !== "new");
  var bar = '<div class="filters aud-bar"><input type="search" id="logSearchInput" class="fin-search" value="' + escAttr(state.logQ || "") + '" oninput="set({logQ:this.value,logPage:0})" placeholder="Search who, what or which record..." autocomplete="off" style="margin-left:0">' +
    sel("logArea", "All areas", state.logArea, areas) + '<select class="fin-kind" aria-label="All roles" onchange="set({logWho:this.value,logPage:0})"><option value="all">All roles</option><option value="admin"' + (state.logWho === "admin" ? " selected" : "") + '>Administrator</option><option value="resident"' + (state.logWho === "resident" ? " selected" : "") + ">Resident</option></select>" +
    '<label class="aud-date">From <input type="date" value="' + escAttr(state.logFrom || "") + '" max="' + escAttr(state.logTo || "") + '" onchange="set({logFrom:this.value,logPage:0})"></label>' +
    '<label class="aud-date">To <input type="date" value="' + escAttr(state.logTo || "") + '" min="' + escAttr(state.logFrom || "") + '" onchange="set({logTo:this.value,logPage:0})"></label>' +
    '<select class="fin-kind" aria-label="Sort by" onchange="set({logSort:this.value,logPage:0})">' + [["new", "Sort by date: newest first"], ["old", "Sort by date: oldest first"], ["area", "Sort by area"], ["who", "Sort by person"]].map(function (o) { return '<option value="' + o[0] + '"' + ((state.logSort || "new") === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" +
    (active ? '<button class="btn" onclick="set({logQ:\'\',logArea:\'all\',logWho:\'all\',logRange:\'7\',logFrom:\'\',logTo:\'\',logSort:\'new\',logPage:0})">Clear filters</button>' : "") +
    '<span class="hint" style="margin:0 0 0 auto">' + rows.length + " of " + all.length + ' entries</span><button class="btn" onclick="exportLog()">Export to Excel (.csv)</button></div>';
  var body = rows.slice(page * LOG_PAGE, (page + 1) * LOG_PAGE).map(function (r) {
    var v = r.v, dt = new Date(Number(v.at)), by = v.by;
    var who = by ? '<span class="st-person"><span class="st-av sm">' + esc(String(by).trim().charAt(0).toUpperCase()) + '</span><span><b>' + esc(by) + '</b><div class="cell-sub">' + (v.role === "resident" ? "Resident" + (v.unit ? " · " + esc(v.unit) : "") : "Administrator") + "</div></span></span>" : '<span class="cell-sub">Not recorded</span>';
    return '<tr><td class="nw"><b>' + esc(dt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })) + '</b><div class="cell-sub">' + esc(dt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })) + "</div></td><td>" + who + "</td><td>" + esc(v.title) + logChanges(v) + '</td><td class="nw"><span class="chip">' + esc(v.area || "—") + "</span></td></tr>";
  });
  return tiles + '<div class="card" style="padding:0;overflow:hidden">' + bar + tableRows(body, ["WHEN", "WHO", "WHAT HAPPENED", "AREA"], all.length ? "No entry matches the filters." : "Nothing has been recorded yet.") + (rows.length > LOG_PAGE ? pagerHtml(rows.length, page, LOG_PAGE, "goLogPage") : "") +
    '<div class="aud-foot">Every change to the data is recorded here automatically, with who made it. Entries can only be added, never edited or deleted from the system. Showing the last 7 days by default; older entries stay on record (pick \"Last 30 days\" or \"All entries\", or export to Excel).</div></div>';
}
// Downloads the activity log as CSV (with the current filters).
function exportLog() {
  exportCSV("activity-log.csv", ["When", "Who", "Role", "Unit", "Area", "What happened", "Changes"], logRows().rows.map(function (r) {
    var v = r.v;
    return [new Date(Number(v.at)).toLocaleString(), v.by || "Not recorded", v.role || "", v.unit || "", v.area || "", v.title, logRecs(v).map(function (x) { return (x.a || "") + " " + (AUDIT_KIND[x.k] || x.k) + " " + x.l + (x.ch.length ? ": " + x.ch.map(function (c) { return logField(c[0]) + " " + c[1] + " -> " + c[2]; }).join("; ") : ""); }).join(" | ")];
  }));
}

/* ==========================================================================
   Access (accounts)
   ========================================================================== */
function viewManage() {
  tempPwClean();
  var m = state.manage, q = state.manageSearch.trim().toLowerCase();
  var accs = DB.accounts.filter(function (a) { return !q || (a.name + " " + a.email + " " + (a.unit || "") + " " + a.role).toLowerCase().indexOf(q) >= 0; });
  var units = unitNames();
  return '<div class="card st-card"><div class="st-card-h">' + stIco("manage", "b") + '<div><h2>Create a resident account</h2><p class="hint">This is the sign-up. There is no public sign-up form; every resident account is added by hand. A temporary password is shown once. The resident must choose their own password, then confirm their account with a code sent to their email.</p></div></div>' +
    (units.length ? '<div class="manage-row" style="flex-wrap:wrap"><div class="field"><label>Full name</label><input id="mName" value="' + escAttr(m.name) + '" oninput="state.manage.name=this.value" placeholder="e.g. Ana Reyes"></div>' +
      '<div class="field"><label>Email address</label><input id="mEmail" value="' + escAttr(m.email) + '" oninput="state.manage.email=this.value" placeholder="e.g. ana@email.com"></div>' +
      '<div class="field"><label>Mobile number (optional)</label><input id="mPhone" value="' + escAttr(m.phone) + '" oninput="state.manage.phone=this.value" placeholder="e.g. 0917 555 0000"></div>' +
      '<div class="field" style="flex-grow:0;min-width:210px"><label>Unit</label><div class="combo"><input id="mUnit" autocomplete="off" value="' + escAttr(m.unit) + '" oninput="unitSuggest(this)" onfocus="unitSuggest(this)" onblur="unitMenuHide()" onkeydown="unitKey(event)" placeholder="e.g. Unit 12A"><div class="combo-menu" id="mUnitMenu" hidden></div></div></div>' +
      '<button class="btn primary" onclick="createAccount()">+ Create account</button></div>' : '<p class="hint" style="margin:0"><b>Add a unit first.</b> Every resident account belongs to a unit. <a href="#" onclick="set({view:\'units\'});return false">Go to Units</a></p>') +
    (state.manageErr ? '<div style="font-size:13px;color:#A02B1D;font-weight:600">' + esc(state.manageErr) + "</div>" : "") + "</div>" +
    '<div class="card" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:16px"><div style="flex:1;min-width:220px"><b>Looking for a resident\'s details?</b><div class="hint" style="margin:2px 0 0">This list only controls who can sign in. Household details, contacts, vehicles and the full record of each unit are kept separately under Resident profiles.</div></div><button class="btn primary" onclick="set({view:\'history\'})">Open Resident profiles</button></div>' +
    '<div class="card st-access" style="padding:0;overflow:hidden;margin-top:16px"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 18px"><h2 style="font-size:19px;margin:0">People with access</h2>' +
    '<input id="manageSearchInput" value="' + escAttr(state.manageSearch) + '" oninput="set({manageSearch:this.value})" placeholder="Search name, email, unit or role..." style="height:38px;border:1px solid #CFC3A9;border-radius:999px;padding:0 14px;font-size:13px;min-width:220px">' +
    '<span style="font-size:13px;color:var(--muted);margin-left:auto">' + accs.length + " of " + DB.accounts.length + ' accounts</span><button class="btn" onclick="exportAccounts()">Export to Excel (.csv)</button></div>' +
    tableRows(accs.map(function (a) {
      var self = a.id === DB.user.id, adm = a.role === "admin";
      var status = a.suspended ? '<span class="chip bad">Suspended</span>' : (!adm && !a.contact_verified_at) ? '<span class="chip warn">Not verified yet</span>' : (!adm && a.must_change_password) ? '<span class="chip warn">Not signed in yet</span>' : '<span class="chip good">Active</span>';
      return "<tr" + (a.suspended ? ' style="opacity:.55"' : "") + '><td style="font-weight:700"><span class="st-person"><span class="st-av sm">' + esc(String(a.name || "?").trim().charAt(0).toUpperCase()) + "</span>" + esc(a.name) + '</span></td><td style="color:var(--muted)">' + esc(a.email) + '</td><td style="color:var(--muted)">' + esc(a.phone || "—") + '</td><td style="color:var(--muted)">' + esc(a.unit || "—") + '</td><td><span class="chip ' + (adm ? "info" : "good") + '">' + (adm ? "Administrator" : "Resident") + "</span></td><td>" + status + "</td><td>" + pwCell(a, adm) + '</td><td style="display:flex;gap:6px;flex-wrap:wrap">' +
        (adm ? (self ? '<span style="color:var(--muted);font-size:12px">You</span>' : "") : (a.unit ? '<button class="btn" style="min-height:32px;padding:0 10px;font-size:12px" onclick="openHistory(\'' + escAttr(a.unit) + '\')">Profile</button>' : "") + '<button class="btn" style="min-height:32px;padding:0 10px;font-size:12px" onclick="resetAccount(\'' + escAttr(a.id) + '\')">Reset password</button><button class="btn" style="min-height:32px;padding:0 10px;font-size:12px" onclick="suspendAccount(\'' + escAttr(a.id) + '\')">' + (a.suspended ? "Reactivate" : "Suspend") + '</button><button class="btn" style="min-height:32px;padding:0 10px;font-size:12px;color:#A02B1D" onclick="deleteAccount(\'' + escAttr(a.id) + '\')">Revoke</button>') + "</td></tr>";
    }), ["NAME", "EMAIL", "MOBILE", "UNIT", "ROLE", "STATUS", "PASSWORD", "ACTION"], "No accounts match.") +
    '<div style="padding:10px 18px;font-size:12px;color:var(--muted);border-top:1px solid var(--border2)">Suspend keeps the account on file but blocks sign-in; Revoke permanently removes it and asks for confirmation first.</div></div>';
}
/* Temporary passwords: the one the office gave when it made or reset an account is kept in the office-only records ("tempcred"),
   so the administrator can see it again until the resident chooses their own password. After that it is deleted, and the
   password the resident chose is never shown (the system keeps only a scrambled form of it, which cannot be read back). */
function tempPwOf(id) { var r = getRow("tempcred", id); return r && r.value.pw ? r.value.pw : ""; }
async function tempPwSave(id, name, email, unit, pw) {
  if (!id || !pw) return;
  try { await put("tempcred", id, "__admin", { id: id, pw: pw, name: name, email: email, unit: unit || "", at: Date.now() }); } catch (e) { /* the account itself was made */ }
}
// Deletes the kept passwords of accounts whose resident has chosen their own password (or that no longer exist).
var _tpClean = 0;
function tempPwClean() {
  if (Date.now() - _tpClean < 30000) return;
  _tpClean = Date.now();
  list("tempcred").forEach(function (r) {
    var a = accById(r.id);
    if (!a || !a.must_change_password) { del("tempcred", r.id).catch(function () { /* try again next time */ }); }
  });
}
// The Password cell of the people list.
function pwCell(a, adm) {
  if (adm) return '<span style="color:var(--muted)">—</span>';
  var pw = a.must_change_password ? tempPwOf(a.id) : "";
  if (pw) return '<code style="font:700 13px monospace;letter-spacing:.04em;user-select:all">' + esc(pw) + '</code><div style="font-size:11.5px;color:var(--muted)">temporary · until they choose their own</div>';
  return '<span style="font-size:12px;color:var(--muted)">' + (a.must_change_password ? "Reset it to see a new one" : "Chosen by the resident (private)") + "</span>";
}
// Finds an account by its id.
function accById(id) { return DB.accounts.filter(function (a) { return a.id === id; })[0]; }
// Shows a temporary password once, right after creating or resetting an account.
function showPassword(name, email, pw) {
  openInfo("Temporary password", '<p>Give this to <b>' + esc(name) + "</b> (" + esc(email) + '). It stays visible in the Access list until they choose their own. They must choose their own password when they sign in, then enter a code sent to their email.</p><p style="font:700 22px monospace;letter-spacing:.06em;background:var(--beige);padding:12px;border-radius:12px;text-align:center;user-select:all">' + esc(pw) + "</p>");
}
/* Unit box on "Create a resident account": type to search, or pick from the list (styled, not the browser's own list) */
function unitNorm(t) { return String(t || "").toLowerCase().replace(/unit/g, "").replace(/[^a-z0-9]/g, ""); }
// Shows the unit suggestions under the Unit box while typing.
function unitSuggest(inp) {
  state.manage.unit = inp.value;
  var menu = document.getElementById("mUnitMenu"); if (!menu) return;
  var q = unitNorm(inp.value), raw = inp.value.trim().toLowerCase();
  var list = unitNames().filter(function (u) { return !q || unitNorm(u).indexOf(q) >= 0 || u.toLowerCase().indexOf(raw) >= 0; });
  menu.innerHTML = list.length
    ? list.map(function (u, i) { return '<button type="button" class="combo-opt' + (i === 0 && q ? " on" : "") + '" onmousedown="event.preventDefault();unitPick(\'' + escAttr(u) + '\')">' + esc(u) + "</button>"; }).join("")
    : '<div class="combo-none">No unit like that. Add it under Units first.</div>';
  menu.hidden = false;
}
// Puts the clicked suggestion in the Unit box.
function unitPick(u) {
  state.manage.unit = u;
  var i = document.getElementById("mUnit"); if (i) i.value = u;
  unitMenuHide();
}
// Hides the unit suggestions.
function unitMenuHide() { var m = document.getElementById("mUnitMenu"); if (m) m.hidden = true; }
// Keyboard support (arrows, Enter, Esc) in the unit suggestions.
function unitKey(e) {
  var menu = document.getElementById("mUnitMenu"); if (!menu || menu.hidden) return;
  var opts = Array.prototype.slice.call(menu.querySelectorAll(".combo-opt")), cur = opts.findIndex(function (o) { return o.classList.contains("on"); });
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault(); if (!opts.length) return;
    var n = e.key === "ArrowDown" ? (cur + 1) % opts.length : (cur <= 0 ? opts.length - 1 : cur - 1);
    opts.forEach(function (o, k) { o.classList.toggle("on", k === n); });
    opts[n].scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter" && cur >= 0) { e.preventDefault(); opts[cur].dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })); }
  else if (e.key === "Escape") unitMenuHide();
}
// Creates a resident account (calls the manage-users Edge Function).
function createAccount() {
  var m = state.manage, units = unitNames();
  /* the unit is typed (or picked from the list); "12a" and "Unit 12A" both match the unit on record */
  var typed = unitNorm(m.unit), unit = typed ? units.filter(function (u) { return unitNorm(u) === typed; })[0] : "";
  if (!m.name.trim() || !m.email.trim()) return set({ manageErr: "Full name and email are required." });
  if (!/^\S+@\S+\.\S+$/.test(m.email.trim())) return set({ manageErr: "Enter a valid email address." });
  if (m.phone.trim() && !/^(\+?63|0)?9\d{9}$/.test(m.phone.replace(/[\s-]/g, ""))) return set({ manageErr: "Enter a valid Philippine mobile number, e.g. 0917 555 0112." });
  if (!typed) return set({ manageErr: "Type or pick the resident's unit." });
  if (!unit) return set({ manageErr: "That unit is not on record yet. Add it under Units first, then create the account." });
  state.manageErr = "";
  act(async function () {
    var r = await callUsers({ action: "create", name: m.name.trim(), email: m.email.trim(), phone: m.phone.trim(), unit: unit });
    await loadAccounts();
    var made = DB.accounts.filter(function (x) { return String(x.email || "").toLowerCase() === String(r.email || m.email).trim().toLowerCase(); })[0];
    if (made) await tempPwSave(made.id, m.name.trim(), made.email, unit, r.password);
    logAct("Account created: " + unit, "Access");
    var nm = m.name.trim();
    state.manage = { name: "", email: "", phone: "", unit: "" };
    showPassword(nm, r.email, r.password);
  });
}
// Gives the resident a new temporary password.
function resetAccount(id) {
  var a = accById(id); if (!a) return;
  confirmBox("Reset password?", "A new temporary password will be made for " + a.name + ".", "Reset", async function () {
    var r = await callUsers({ action: "reset-password", userId: a.id });
    await tempPwSave(a.id, a.name, a.email, a.unit, r.password);
    try { await loadAccounts(); } catch (e) { /* the list refreshes on the next visit */ }
    logAct("Password reset: " + a.unit, "Access");
    showPassword(a.name, a.email, r.password);
    return { keepOpen: true };
  });
}
// Suspends or restores an account.
function suspendAccount(id) {
  var a = accById(id); if (!a) return;
  confirmBox((a.suspended ? "Reactivate " : "Suspend ") + a.name + "?", a.suspended ? "They will be able to sign in again." : "They will not be able to sign in.", a.suspended ? "Reactivate" : "Suspend", async function () {
    await callUsers({ action: "set-suspended", userId: a.id, suspended: !a.suspended });
    await loadAccounts(); logAct((a.suspended ? "Account reactivated: " : "Account suspended: ") + a.unit, "Access");
  });
}
// Deletes an account.
function deleteAccount(id) {
  var a = accById(id); if (!a) return;
  confirmBox("Permanently revoke access for " + a.name + "?", "This removes their account and cannot be undone.", "Revoke", async function () {
    await callUsers({ action: "delete", userId: a.id });
    try { await del("tempcred", a.id); } catch (e) { /* nothing was kept */ }
    await loadAccounts(); logAct("Account deleted: " + a.unit, "Access");
  }, true);
}
// Downloads accounts as CSV.
function exportAccounts() {
  exportCSV("residepulse-accounts.csv", ["Name", "Email", "Mobile", "Unit", "Role", "Status"], DB.accounts.map(function (a) { return [a.name, a.email, a.phone || "", a.unit || "", a.role, a.suspended ? "Suspended" : "Active"]; }));
}

/* ==========================================================================
   Settings and profile
   ========================================================================== */
function directory() { var d = setting("directory"); return { contacts: d.contacts || [], rules: d.rules || [] }; }
// PAGE: Settings, in six sections (same sub-tabs as Finance, Reports and Maintenance):
// Overview, Building (directory, house rules and complaint limit),
// Payments (payment options, rates and reminders), Access (who can sign in) and My account.
var SET_TABS = ["overview", "building", "payments", "access", "account"];
// Old links used "general" and "residents" (now Building) and "reminders" (now inside Payments).
function setTabId() {
  var t = state.setTab;
  if (t === "general" || !t) return "overview";
  if (t === "reminders") return "payments";
  if (t === "residents") return "building";
  return SET_TABS.indexOf(t) >= 0 ? t : "overview";
}
function viewSettings() {
  var tab = setTabId();
  var items = [["overview", "Overview"], ["building", "Building"], ["payments", "Payments"], ["access", "Access", DB.accounts.length], ["account", L("My account", "Aking account")]];
  var body = tab === "building" ? setBuilding() : tab === "payments" ? paymentSettings() : tab === "access" ? viewManage() : tab === "account" ? acctView() : setOverview();
  return subNav(items, tab, "setTab") + body;
}
function setCard(title, hint, inner) { return '<div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>' + title + "</h2>" + (hint ? '<p class="hint" style="margin:0">' + hint + "</p>" : "") + inner + "</div>"; }
// Small round icon used on the Settings cards. tone: p (purple), t (teal), a (amber), b (blue), r (red).
function stIco(name, tone) { return '<span class="st-ico ' + (tone || "p") + '">' + icon(name) + "</span>"; }
var ST_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>';
var ST_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
var ST_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
var ST_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
var ST_ALERT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>';
// Settings > Overview: a setup header with progress, key numbers, what needs attention, and a card for each area.
function setOverview() {
  var d = directory(), pm = payMethods().filter(function (m) { return m.enabled; }), rem = remCfg();
  var remOff = Object.keys(rem).filter(function (k) { return rem[k].on === "no"; }).length, remAll = Object.keys(rem).length;
  var susp = DB.accounts.filter(function (a) { return a.suspended; }).length;
  var rate = setting("dues_rate_sqm").rate, lim = grLimit();
  var go = function (t) { return "set({setTab:'" + t + "'})"; };
  var finGo = "set({view:'fin',finTab:'settings'})";
  var checks = [["Dues rate", !!rate, finGo], ["Payment option", pm.length > 0, go("payments")], ["Reminders on", remOff === 0, go("payments")], ["Complaint limit", lim <= 3, go("building")]];
  var done = checks.filter(function (c) { return c[1]; }).length, pct = Math.round(done / checks.length * 100);
  var hero = '<div class="st-hero"><div class="st-hero-top"><span class="st-hero-ico">' + icon("units") + '</span><div class="st-hero-t"><small>Building setup</small><h2>City Residences Condominium</h2><p>' + (done === checks.length ? "Everything is set up. Residents can pay, get reminders and send complaints." : done + " of " + checks.length + " setup steps done. Finish the rest so residents can use every feature.") + '</p></div><div class="st-pct"><b>' + pct + '%</b><small>ready</small></div></div>' +
    '<div class="st-bar"><i style="width:' + pct + '%"></i></div><div class="st-checks">' + checks.map(function (c) { return '<button type="button" class="st-check ' + (c[1] ? "ok" : "todo") + '" onclick="' + c[2] + '"><span>' + (c[1] ? ST_CHECK : ST_ALERT) + "</span>" + c[0] + "</button>"; }).join("") + "</div></div>";
  var stat = function (ico, tone, val, label, js) { return '<button type="button" class="st-stat" onclick="' + js + '">' + stIco(ico, tone) + "<b>" + val + "</b><small>" + label + "</small></button>"; };
  var tiles = '<div class="st-stats">' + stat("fin", rate ? "p" : "a", rate ? peso(rate) : "Not set", "Dues per sqm", finGo) + stat("gr", lim > 3 ? "a" : "b", lim, "Open complaints per unit", go("building")) + stat("directory", "t", d.contacts.length, "Directory contacts", go("building")) + stat("dues", pm.length ? "t" : "a", pm.length, "Payment options on", go("payments")) + "</div>";
  var cards = [];
  if (!rate) cards.push(repCard("warn", "fin", "Monthly dues rate is not set", "Set the rate per square meter so “Bill monthly dues” can work out each unit's amount.", '<button class="btn primary" onclick="' + finGo + '">Set the rate</button>'));
  if (!pm.length) cards.push(repCard("bad", "fin", "No payment option is switched on", "Residents cannot choose how they paid. Switch on at least one (cash at the office, bank, GCash or Maya).", '<button class="btn primary" onclick="' + go("payments") + '">Open Payments</button>'));
  if (remOff) cards.push(repCard("warn", "settings", remOff + (remOff === 1 ? " reminder is" : " reminders are") + " switched off", "Residents are not reminded before those charges are due.", '<button class="btn" onclick="' + go("payments") + '">Open Reminders</button>'));
  if (lim > 3) cards.push(repCard("warn", "req", "Complaint limit is high (" + lim + " per unit)", "A high limit lets one unit fill the list with spam and hide the real problems.", '<button class="btn" onclick="' + go("building") + '">Change limit</button>'));
  if (susp) cards.push(repCard("warn", "units", susp + (susp === 1 ? " account is" : " accounts are") + " suspended", "These people cannot sign in.", '<button class="btn" onclick="' + go("access") + '">Open Access</button>'));
  var attn = cards.length ? '<div style="display:flex;flex-direction:column;gap:10px;margin:0 0 18px">' + cards.join("") + "</div>" : "";
  var area = function (ico, tone, title, text, js) { return '<button type="button" class="st-area" onclick="' + js + '">' + stIco(ico, tone) + '<span class="st-area-t"><b>' + title + "</b><small>" + text + "</small></span><i>" + ST_ARROW + "</i></button>"; };
  var areas = '<h3 class="st-h">Settings areas</h3><div class="st-areas">' +
    area("units", "p", "Building", d.contacts.length + " contacts · " + d.rules.length + " house rules · complaint limit " + lim, go("building")) +
    area("fin", "t", "Payments and reminders", pm.length + " payment option" + (pm.length === 1 ? "" : "s") + " on · " + (remAll - remOff) + " of " + remAll + " reminders on", go("payments")) +
    area("manage", "b", "Access", DB.accounts.length + " accounts" + (susp ? " · " + susp + " suspended" : ""), go("access")) +
    area("history", "a", "My account", "Profile, password, devices, language", go("account")) + "</div>";
  var quick = '<h3 class="st-h">Quick actions</h3><div class="st-quick">' +
    '<button type="button" class="st-qa" onclick="toggleDarkMode()">' + stIco(state.darkMode ? "sun" : "moon", "p") + '<span><b>' + (state.darkMode ? "Light mode" : "Dark mode") + '</b><small>Change how the dashboard looks</small></span><i class="st-switch' + (state.darkMode ? " on" : "") + '"></i></button>' +
    '<button type="button" class="st-qa" onclick="changePasswordForm()">' + stIco("manage", "b") + '<span><b>Change password</b><small>Use a new password to sign in</small></span><i class="st-go">' + ST_ARROW + "</i></button>" +
    '<button type="button" class="st-qa danger" onclick="signOut(true)">' + stIco("logout", "r") + '<span><b>Log out on all devices</b><small>Use this if you lost a phone</small></span><i class="st-go">' + ST_ARROW + "</i></button></div>";
  return hero + tiles + attn + areas + quick;
}
// Settings > Payments: payment options, the rates they pay, and the reminders residents get.
function paymentSettings() {
  var pm = payMethods(), rate = setting("dues_rate_sqm").rate, park = setting("motor_rate").rate;
  var tones = { "Cash or check at the office": "a", "Bank transfer": "b", "GCash": "b", "Maya": "t" };
  var opts = pm.map(function (m) { return '<div class="st-pm' + (m.enabled ? "" : " off") + '">' + stIco(/cash|office/i.test(m.name) ? "fin" : "dues", tones[m.name] || "p") + '<div class="st-pm-t"><b>' + esc(m.name) + "</b><small>" + esc(m.details || "") + '</small></div><span class="st-pill ' + (m.enabled ? "on" : "") + '"><i></i>' + (m.enabled ? "On" : "Off") + "</span></div>"; }).join("");
  var rates = '<div class="st-rates"><div class="st-rate"><small>Monthly dues</small><b>' + (rate ? peso(rate) : "Not set") + '</b><span>per sqm</span></div><div class="st-rate"><small>Parking rental</small><b>' + (park ? peso(park) : "—") + '</b><span>per month</span></div></div>';
  return '<div class="fin-two st-two">' +
    '<div class="card st-card"><div class="st-card-h">' + stIco("fin", "t") + '<div><h2>Payment options</h2><p class="hint">Where residents can pay. You check every payment before the provisional receipt is issued.</p></div></div><div class="st-list">' + opts + '</div><div><button class="btn primary" onclick="payMethodsForm()">Edit payment options</button></div></div>' +
    '<div class="card st-card"><div class="st-card-h">' + stIco("dues", "p") + '<div><h2>Dues and parking rates</h2><p class="hint">Rates and the late charge are changed in Finance.</p></div></div>' + rates + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" onclick="set({view:\'fin\',finTab:\'settings\'})">Dues and late charge</button><button class="btn" onclick="set({view:\'fin\',finTab:\'parking\'})">Parking rates</button></div></div>' +
    '</div><h3 class="st-h" style="margin-top:26px">Reminders</h3><p class="hint" style="margin:0 0 12px">What residents are told before a charge is due.</p>' + remSettingsHtml();
}
// Settings > Building: how many open complaints one unit may have at once. Changing it asks first, because a high number invites spam.
function grLimitCardHtml() {
  return '<div class="card st-card st-limit"><div class="st-card-h">' + stIco("gr", "a") + '<div><h2>Complaint limit</h2><p class="hint">How many open complaints one unit may have at the same time. A resident can send another one only after you resolve one of theirs. The usual limit is <b>1</b>.</p></div></div>' +
    '<div class="st-limit-ctl"><div class="st-step"><button type="button" aria-label="Fewer" onclick="stStep(-1)">&minus;</button><input id="grLimitIn" type="number" min="1" max="10" step="1" value="' + grLimit() + '" aria-label="Open complaints allowed per unit"><button type="button" aria-label="More" onclick="stStep(1)">+</button></div><small>open complaints per unit</small><button class="btn primary" onclick="saveGrLimit()">Save limit</button></div>' +
    '<div class="gr-warn"><span>⚠</span><div><b>Be careful with this number</b>A higher limit lets one unit send many complaints at once. That can fill your list with spam and hide the real problems.</div></div></div>';
}
function stStep(n) { var i = document.getElementById("grLimitIn"); if (!i) return; i.value = Math.min(10, Math.max(1, (parseInt(i.value, 10) || 1) + n)); }
function saveGrLimit() {
  var n = parseInt((document.getElementById("grLimitIn") || {}).value, 10);
  if (!(n >= 1 && n <= 10)) return toast("Enter a whole number from 1 to 10.");
  if (n === grLimit()) return toast("The limit is already " + n + ".");
  confirmBox("Change the complaint limit?", "Each unit will be allowed " + n + " open complaint" + (n === 1 ? "" : "s") + " at a time (now " + grLimit() + "). " + (n > grLimit() ? "A higher limit can invite spam. " : "") + "Complaints that are already open stay as they are.", "Yes, change it", async function () {
    await put("setting", "complaint_limit", "", { n: n });
    logAct("Complaint limit set to " + n + " open per unit", "Settings");
    toast("Saved. Each unit can have " + n + " open complaint" + (n === 1 ? "" : "s") + ".");
  }, n > grLimit());
}
function setBuilding() {
  var d = directory();
  var contacts = d.contacts.map(function (c, i) {
    return '<div class="st-row"><span class="st-av">' + esc(String(c.name || "?").trim().charAt(0).toUpperCase()) + '</span><div class="st-row-t"><b>' + esc(c.name) + "</b><small>" + esc(c.note || "") + '</small><span class="st-tel">' + ST_PHONE + esc(c.tel || "") + '</span></div><button type="button" class="st-x" aria-label="Remove ' + escAttr(c.name) + '" title="Remove" onclick="removeDirItem(\'contacts\',' + i + ')">' + ST_X + "</button></div>";
  }).join("") || '<p class="empty">No contacts yet. Add the numbers residents may need.</p>';
  var rules = d.rules.map(function (r, i) {
    return '<div class="st-row"><span class="st-num">' + (i + 1) + '</span><div class="st-row-t"><b>' + esc(r[0]) + "</b><small>" + esc(r[1]) + '</small></div><button type="button" class="st-x" aria-label="Remove ' + escAttr(r[0]) + '" title="Remove" onclick="removeDirItem(\'rules\',' + i + ')">' + ST_X + "</button></div>";
  }).join("") || '<p class="empty">No rules yet. Add the house rules residents should follow.</p>';
  return '<div class="fin-two st-two">' +
    '<div class="card st-card"><div class="st-card-h">' + stIco("directory", "p") + '<div><h2>Directory <span class="chip">' + d.contacts.length + '</span></h2><p class="hint">Who residents can call. They see this under Directory.</p></div><div class="st-card-act"><button class="btn" type="button" onclick="rhImport(\'directory\')">Import</button><button class="btn primary" onclick="contactForm()">+ Add</button></div></div><div class="st-list">' + contacts + "</div></div>" +
    '<div class="card st-card"><div class="st-card-h">' + stIco("docs", "t") + '<div><h2>House rules <span class="chip">' + d.rules.length + '</span></h2><p class="hint">What residents agree to follow. They see these under Directory.</p></div><div class="st-card-act"><button class="btn primary" onclick="ruleForm()">+ Add</button></div></div><div class="st-list">' + rules + "</div></div></div>" +
    '<div style="margin-top:16px">' + grLimitCardHtml() + "</div>";
}
// Saves the contacts and house rules.
function saveDirectory(d) { return put("setting", "directory", "", { contacts: d.contacts, rules: d.rules }); }
// Popup form to add an emergency contact.
function contactForm() {
  openForm({ title: "Add contact", fields: [{ name: "name", label: "Name", placeholder: "e.g. Security desk" }, { name: "note", label: "Note", placeholder: "e.g. Open 24 hours" }, { name: "tel", label: "Number", placeholder: "e.g. Local 101" }],
    onSubmit: async function (f) { if (!f.name || !f.tel) return { error: "Enter a name and a number." }; var d = directory(); d.contacts.push({ name: f.name, note: f.note, tel: f.tel }); await saveDirectory(d); logAct("Directory updated", "Settings"); } });
}
// Popup form to add a house rule.
function ruleForm() {
  openForm({ title: "Add house rule", fields: [{ name: "t", label: "Title", placeholder: "e.g. Quiet hours" }, { name: "x", label: "Rule", type: "textarea" }],
    onSubmit: async function (f) { if (!f.t || !f.x) return { error: "Enter a title and the rule." }; var d = directory(); d.rules.push([f.t, f.x]); await saveDirectory(d); logAct("House rules updated", "Settings"); } });
}
// Removes a contact or a rule.
function removeDirItem(kind, i) {
  act(async function () { var d = directory(); d[kind].splice(i, 1); await saveDirectory(d); logAct("Directory updated", "Settings"); });
}
// Popup form to change your own password.
function changePasswordForm() {
  openForm({
    title: "Change password",
    fields: [{ name: "cur", label: "Current password", type: "password" }, { name: "pw", label: "New password", type: "password", rules: true }, { name: "pw2", label: "Confirm new password", type: "password" }],
    onSubmit: async function (d) {
      var bad = pwProblem(d.pw); if (bad) return { error: bad };
      if (d.pw !== d.pw2) return { error: "New password and confirmation don't match." };
      var chk = await sb.auth.signInWithPassword({ email: DB.profile.email, password: d.cur });
      if (chk.error) return { error: "Your current password is not correct." };
      var u = await sb.auth.updateUser({ password: d.pw });
      if (u.error) return { error: u.error.message };
      acctMarkPw(); toast("Password changed.");
    }
  });
}
// PAGE: My profile.
function viewProfile() {
  var p = DB.profile, mine = newest(list("activity")).slice(0, 5);
  return '<div class="profile-grid"><div class="profile-col"><div class="card"><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><span class="avatar big">' + avatarInner(myPhoto(), adminName()) + "</span><div><h2>" + esc(adminName()) + '</h2><p style="margin:2px 0 8px;color:var(--muted)">Administrator · City Residences Condominium Corporation</p><span class="chip good">Verified admin</span></div></div></div>' +
    '<div class="card"><h2>Personal information</h2><div class="kv" style="margin-top:10px"><span>Full name</span><b>' + esc(p.name || "—") + "</b><span>Role</span><b>Administrator</b><span>Email</span><b>" + esc(p.email) + "</b><span>Phone</span><b>" + esc(p.phone || "Not added yet") + '</b></div><div style="margin-top:12px"><button class="btn" onclick="changePasswordForm()">Change password</button> <button class="btn" onclick="set({view:\'settings\',setTab:\'account\',acctTab:\'devices\'})">Manage devices</button></div></div>' +
    '<div class="card"><div class="card-head" style="display:flex;justify-content:space-between;align-items:center"><h2>Recent activity</h2><button class="btn" onclick="set({view:\'log\'})">Full log</button></div><div class="tl-list">' +
    (mine.map(function (a) { return '<div class="tl-row"><span class="tl-dot"></span><div><b>' + esc(a.v.title) + "</b><small>" + new Date(Number(a.v.at)).toLocaleString() + "</small></div></div>"; }).join("") || '<p class="empty">Nothing yet.</p>') + "</div></div></div>" +
    '<aside class="profile-col"><div class="card" style="display:flex;flex-direction:column;gap:8px"><h2>Quick links</h2><button class="btn" onclick="set({view:\'ann\'})">Announcements</button><button class="btn" onclick="set({view:\'req\'})">Complaints &amp; files</button><button class="btn" onclick="set({view:\'fin\'})">Finance</button><button class="btn" onclick="set({view:\'settings\'})">Settings</button></div></aside></div>';
}

/* ==========================================================================
   Search and notifications
   ========================================================================== */
function searchIndex() {
  var pages = [["Finance", "fin"], ["Reports", "reports"], ["Parking", "parking"], ["Polls", "polls"], ["Facility booking", "fac"], ["Announcements", "ann"], ["Complaints", "req"], ["Unit status", "rentals"], ["Expenses", "expenses"], ["Activity log", "log"], ["Manage access", "manage"], ["Settings", "settings"], ["My profile", "profile"]];
  return [].concat(
    sortedUnits().map(function (r) { return { t: esc(r.id + " · " + (r.v.name || "—")), s: esc((r.v.type || "") + " · " + (r.v.contact || "")), tag: "Unit", v: "units" }; }),
    list("announcement").map(function (r) { return { t: esc(r.v.title), s: esc(r.v.body || ""), tag: "Announcement", v: "ann" }; }),
    list("event").map(function (r) { return { t: esc(r.v.title), s: esc((r.v.date || "") + " · " + (r.v.place || "")), tag: "Event", v: "ann" }; }),
    pollsAll().map(function (p) { return { t: esc(p.q), s: p.open ? "Open poll" : "Closed poll", tag: "Poll", v: "polls" }; }),
    list("grievance").map(function (r) { return { t: esc(r.v.title), s: esc("Reported by " + (r.v.by || r.unit)), tag: "Complaint", v: "req" }; }),
    list("doc").map(function (r) { return { t: esc(r.v.name), s: esc((r.v.cat || "") + " · " + (r.v.date || "")), tag: "Document", v: "req" }; }),
    DB.accounts.map(function (a) { return { t: esc(a.name), s: esc(a.role + " · " + a.email), tag: "Account", v: "manage" }; }),
    pages.map(function (p) { return { t: p[0], s: "Open this page", tag: "Page", v: p[1] }; }));
}
// The items in the notification bell (what needs the admin's attention).
function bellItems() {
  var c = counts(), l = [];
  if (c.bookings) l.push({ t: c.bookings + " booking request" + (c.bookings > 1 ? "s" : "") + " to review", s: "Facility", v: "fac" });
  if (c.proofs) l.push({ t: c.proofs + " payment" + (c.proofs > 1 ? "s" : "") + " to verify", s: "Finance", v: "fin" });
  var pcn = typeof payCheckList === "function" ? payCheckList().length : 0;
  if (pcn) l.push({ t: pcn + " charge" + (pcn > 1 ? "s" : "") + " to check: payment not confirmed", s: "Finance", v: "fin" });
  if (c.unpaid) l.push({ t: c.unpaid + " unpaid charge" + (c.unpaid > 1 ? "s" : ""), s: "Finance", v: "fin" });
  if (c.grievances) l.push({ t: c.grievances + " open complaint" + (c.grievances > 1 ? "s" : ""), s: "Complaints", v: "req" });
  if (c.rentals) l.push({ t: c.rentals + " unit status to review", s: "Unit status", v: "rentals" });
  var edited = list("unit").filter(function (r) { return Number(r.v.selfUpdated) && Date.now() - Number(r.v.selfUpdated) < 7 * 86400000; });
  if (edited.length) l.push({ t: edited.length === 1 ? edited[0].id + " updated their household record" : edited.length + " units updated their household record", s: "Resident profiles", v: "history" });
  if (c.parking) l.push({ t: c.parking + " parking request" + (c.parking > 1 ? "s" : ""), s: "Parking", v: "parking" });
  return l;
}

/* ---------- button press ripple (as before) ---------- */
(function () {
  document.addEventListener("pointerdown", function (e) { var b = e.target.closest(".btn"); if (b) b.classList.add("is-pressed"); });
  ["pointerup", "pointerleave"].forEach(function (ev) { document.addEventListener(ev, function (e) { var b = e.target.closest && e.target.closest(".btn"); if (b) b.classList.remove("is-pressed"); }); });
})();

rhInit();
