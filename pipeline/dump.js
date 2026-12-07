/* Excel Dump, shared by both sign-in modes (auth.js email sign-in, sso.js Google sign-in). Needs the page's DATA. */
// Full lead-level dump (admin / full only), like Hero's "Excel Dump": one row per lead from DATA.rows, as a CSV that
// opens in Excel. No contact details exist in the page: "Customer ID" is the build's anonymised per-mobile number.
// Row layout (build.py): [lm, model, src, lt, dealer, statuscat, qual, currstatus, isRetail, mob, date, retailModel, perfMonth, retailSource]
window.jawaExcelDump = function () {
  var D = DATA, M = D.dealerMeta || [], out = [];
  var q = function (v) { v = v == null ? '' : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  out.push(['Lead Month', 'Lead Date', 'Model', 'Dealer Code', 'Dealer Name', 'Dealer City', 'Dealer State', 'City Tier', 'Dealer Category',
    'Status Category', 'Qualification Status', 'Current Status', 'Retailed', 'Retail Model', 'Performance Month', 'Retail Source', 'Customer ID'].join(','));
  for (var i = 0; i < D.rows.length; i++) {
    var r = D.rows[i], m = M[r[4]] || [], ret = r[8] === 1;
    out.push([D.months[r[0]], D.dates[r[10]], D.models[r[1]], D.dealers[r[4]], m[0], m[1], m[2], m[3], m[4],
      D.statuscats[r[5]], D.qualstatus[r[6]], D.currstatus[r[7]], ret ? 'Yes' : 'No',
      ret && r[11] >= 0 ? D.retailModels[r[11]] : '', ret && r[12] >= 0 ? D.months[r[12]] : '',
      ret ? D.retailSources[r[13]] : '', r[9]].map(q).join(','));
  }
  var blob = new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'Jawa_Full_Dump_' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
};
