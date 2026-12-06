"""Read-only, fail-closed archive reconciliation for owner-authorized Fresh Start."""
import hashlib
import json
import re
import time
import importlib.util
import pathlib
import sys

CHECKS={
    "active_orders":"SELECT COUNT(*) AS n FROM orders WHERE status NOT IN ('completed','cancelled')",
    "payment_claims":"SELECT COUNT(*) AS n FROM payment_claims",
    "cancelled_funds":"SELECT COUNT(*) AS n FROM orders o JOIN order_payment_totals p ON p.order_id=o.id WHERE o.status='cancelled' AND p.received<>p.partial_returned+p.excess_returned+COALESCE((SELECT SUM(amount) FROM order_refunds WHERE order_id=o.id),0)+COALESCE((SELECT SUM(amount) FROM completed_refunds WHERE order_id=o.id),0)",
    "excess_due":"SELECT COUNT(*) AS n FROM order_payment_totals WHERE received>invoice_amount+excess_returned",
    "completed_without_settlement":"SELECT COUNT(*) AS n FROM orders o LEFT JOIN order_finance f ON f.order_id=o.id LEFT JOIN all_order_settlements s ON s.order_id=o.id WHERE o.status='completed' AND (f.state IS NOT 'paid' OR s.order_id IS NULL OR s.gross<>f.amount)",
    "unpaid_worker_balances":"SELECT COUNT(*) AS n FROM (SELECT worker_id FROM all_order_settlements UNION SELECT worker_id FROM payout_requests) w WHERE COALESCE((SELECT SUM(worker_share) FROM all_order_settlements WHERE worker_id=w.worker_id),0)<>COALESCE((SELECT SUM(amount) FROM payout_requests WHERE worker_id=w.worker_id AND state='paid'),0)",
    "pending_payouts":"SELECT COUNT(*) AS n FROM payout_requests WHERE state='pending'",
    "supplier_balances":"SELECT COUNT(*) AS n FROM (SELECT supplier_id FROM supplier_movements GROUP BY supplier_id HAVING SUM(CASE WHEN kind='deposit' THEN amount ELSE -amount END)<>0)",
    "investor_principal":"SELECT COUNT(*) AS n FROM investor_capital c WHERE amount<>COALESCE((SELECT SUM(principal_return) FROM investor_distributions WHERE capital_id=c.id),0)",
    "continuing_investor_policy":"SELECT COUNT(*) AS n FROM investor_post_policies WHERE investor_percent>0",
    "open_support":"SELECT COUNT(*) AS n FROM support_cases WHERE state='open'",
    "pending_closures":"SELECT COUNT(*) AS n FROM ticket_closure_fences WHERE closed_at IS NULL",
    "invalid_cash_references":"SELECT COUNT(*) AS n FROM cash_movements WHERE reference IS NULL OR length(trim(reference))<4",
    "duplicate_cash_references":"SELECT COUNT(*) AS n FROM (SELECT trim(reference) FROM cash_movements WHERE reference IS NOT NULL GROUP BY trim(reference) HAVING COUNT(*)>1)",
}
def scalar(query,sql):
    rows=query(sql)
    if len(rows)!=1 or set(rows[0])!={"n"} or type(rows[0]["n"]) is not int or rows[0]["n"]<0:
        raise ValueError("Invalid reconciliation result")
    return rows[0]["n"]

def reconciliation_time(now):
    at=int(time.time()) if now is None else now
    if type(at) is not int or at<0:
        raise ValueError("Invalid reconciliation time")
    return at

def quiescence(query,now=None):
    """Detect active or unresolved ticket work even when all orders are terminal.
    Expired unclaimed dashboard requests cannot execute; a claimed request without
    a terminal receipt remains unresolved regardless of its age.
    """
    at=reconciliation_time(now)
    pending_commands=f"""SELECT COUNT(*) AS n FROM audit_events a
      WHERE a.action LIKE 'ticket:owner-command:request:%'
      AND NOT EXISTS(SELECT 1 FROM audit_events z
        WHERE z.target_id=CAST(a.id AS TEXT)
        AND z.action IN ('ticket:owner-command:done','ticket:owner-command:failed','ticket:owner-command:uncertain'))
      AND (a.created_at>{at}-300 OR EXISTS(SELECT 1 FROM audit_events z
        WHERE z.target_id=CAST(a.id AS TEXT) AND z.action='ticket:owner-command:claimed'))"""
    return {
        "active_delivery_leases":scalar(query,f"SELECT COUNT(*) AS n FROM web_ticket_outbox WHERE lease_token IS NOT NULL AND lease_until>{at}"),
        "pending_owner_commands":scalar(query,pending_commands),
        "pending_closures":scalar(query,CHECKS["pending_closures"]),
    }

def require_quiescent(query,now=None):
    report=quiescence(query,now)
    if any(report.values()):
        raise ValueError("Ticket work remains in flight")
    return report

def readiness(query,now=None):
    at=reconciliation_time(now)
    report={name:scalar(query,sql) for name,sql in CHECKS.items() if name!="pending_closures"}
    report.update(quiescence(query,at))
    report["active_rentals"]=scalar(query,f"SELECT COUNT(*) AS n FROM rental_reservations WHERE release_at IS NULL OR release_at>{at}")
    return report

STALE_TABLES=("orders","payment_claims","order_finance","order_receipts","receipt_refunds","order_refunds","completed_refunds","order_settlements","seller_settlements","order_worker_handoffs","order_ticket_links","web_ticket_outbox")

def stale_status_manifest(query,now=None):
    """Only stale order/claim labels may be attested; other obligations block."""
    report=readiness(query,now)
    if any(v for k,v in report.items() if k not in ("active_orders","payment_claims")):
        raise ValueError("Non-status obligations remain")
    if not report["active_orders"] and not report["payment_claims"]:
        raise ValueError("No stale statuses to reconcile")
    counts={t:scalar(query,f'SELECT COUNT(*) AS n FROM "{t}"') for t in STALE_TABLES}
    return {"active_orders":report["active_orders"],"payment_claims":report["payment_claims"],
            "records_sha256":fingerprint(query,counts)}

def validate_stale_status(value):
    if not isinstance(value,dict) or set(value)!={"active_orders","payment_claims","records_sha256","confirmed_external_resolution"} or value.get("confirmed_external_resolution") is not True:
        raise ValueError("Explicit external resolution required")
    if any(type(value[k]) is not int or value[k]<0 for k in ("active_orders","payment_claims")) or not (value["active_orders"] or value["payment_claims"]) or not re.fullmatch(r"[0-9a-f]{64}",value.get("records_sha256","")):
        raise ValueError("Invalid stale-status manifest")

def require_ready(query,now=None,*,stale_status=None):
    report=readiness(query,now)
    if stale_status is None:
        if any(report.values()):
            raise ValueError("Historical obligations remain")
    else:
        validate_stale_status(stale_status)
        actual=stale_status_manifest(query,now)
        if actual!={k:v for k,v in stale_status.items() if k!="confirmed_external_resolution"}:
            raise ValueError("Stale-status records changed")
    return report

def approval(value,backup_sha=None):
    if not isinstance(value,dict) or not re.fullmatch(r"[0-9a-f]{64}",value.get("backup_sha256","")) or (backup_sha is not None and value["backup_sha256"]!=backup_sha):
        raise ValueError("Archive approval must bind exact verified ciphertext")
    if any(value.get(k) is not True for k in ("confirmed_reconciled","confirmed_historical_support","confirmed_ticket_archive","confirmed_archive_access")):
        raise ValueError("Explicit real-transaction reconciliation and archive custody required")
    if "stale_status" in value:
        validate_stale_status(value["stale_status"])
    amount=value.get("opening_amount")
    ref=value.get("opening_reference")
    if type(amount) is not int or not 0<=amount<=999999999999 or not isinstance(ref,str) or not 4<=len(ref.strip())<=80 or ref!=ref.strip():
        raise ValueError("Owner-verified opening cash amount and reference required")
    return amount,ref

def fingerprint(query,counts):
    payload={}
    for name,n in sorted(counts.items()):
        if not re.fullmatch(r"[a-z_]+",name) or type(n) is not int or n<0:
            raise ValueError("Invalid durable inventory")
        if name=="order_attachments":
            rows=query("SELECT id,order_id,actor_id,kind,mime,created_at,length(bytes) AS byte_count FROM order_attachments")
            for row in rows:
                size=row.get("byte_count")
                ident=row.get("id")
                if type(size) is not int or not 16<=size<=524288 or not isinstance(ident,str):
                    raise ValueError("Invalid attachment inventory")
                literal="'"+ident.replace("'","''")+"'"
                digest=hashlib.sha256()
                for offset in range(1,size+1,65536):
                    part=query(f"SELECT hex(substr(bytes,{offset},65536)) AS data FROM order_attachments WHERE id="+literal)
                    if len(part)!=1:
                        raise ValueError("Attachment disappeared")
                    raw=bytes.fromhex(part[0]["data"])
                    if len(raw)!=min(65536,size-offset+1):
                        raise ValueError("Attachment changed")
                    digest.update(raw)
                row["sha256"]=digest.hexdigest()
        else:
            rows=query(f'SELECT * FROM "{name}"')
        if len(rows)!=n:
            raise ValueError("Durable row inventory changed or response truncated")
        payload[name]=sorted(json.dumps(row,sort_keys=True,ensure_ascii=True,separators=(",",":")) for row in rows)
    return hashlib.sha256(json.dumps(payload,sort_keys=True,separators=(",",":")).encode()).hexdigest()

def main():
    root=pathlib.Path(__file__).resolve().parent
    try:
        spec=importlib.util.spec_from_file_location("gate",root/"fresh-start-cutover-gate.py")
        gate=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(gate)
        config=json.loads(gate.backup.CONFIG.read_text())
        if gate.decision(config,gate.live_binding(),None):
            raise ValueError("Binding mismatch")
        gate.backup.verify_live_freeze()
        report=readiness(gate.backup.query)
        print(json.dumps({"read_only":True,"source_retained":True,"obligations":report,"ready_for_owner_reconciliation_review":not any(report.values())}))
        return 0 if not any(report.values()) else 2
    except Exception:
        print("Reconciliation unavailable; no writes attempted.",file=sys.stderr)
        return 1
if __name__=="__main__":
    sys.exit(main())
