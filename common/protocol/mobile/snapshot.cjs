// Only this projection leaves the desktop. No free-form value/error strings or provider config.
function tpProjectQuotas(rows, now, fromCache=false) {
  if (!Array.isArray(rows)) return null;
  const clean = x => typeof x === "string" && /^[\p{L}\p{N} .%+_-]{1,32}$/u.test(x);
  const out = [];
  for (const row of rows.slice(0,48)) {
    if (!clean(row?.label)) continue;
    const meters = [];
    for (const m of (Array.isArray(row.meters) ? row.meters.slice(0,8) : [])) {
      if (!clean(m?.name) || !["credits","USD","%"].includes(m.unit) ||
          !Number.isFinite(m.cap) || m.cap<=0 || !Number.isFinite(m.left) ||
          m.left<0 || m.left>m.cap || (m.unit==="%" && m.cap!==100)) continue;
      meters.push({name:m.name,unit:m.unit,left:m.left,cap:m.cap});
    }
    const at = Number.isSafeInteger(row.at) && row.at>0 && row.at<=now+60 ? row.at : 0;
    const status = fromCache ? (["login","missing","pending"].includes(row.status) ? row.status : "unknown") :
      row.value === "未登录" ? "login" : row.value === "未安装" ? "missing" :
      row.value === "查询中" ? "pending" : "unknown";
    out.push({label:row.label, meters, at, stale:!!row.stale || (!at && !!meters.length), status});
  }
  const value = JSON.stringify({at:now,rows:out});
  return Buffer.byteLength(value) <= 32768 ? value : null;
}
