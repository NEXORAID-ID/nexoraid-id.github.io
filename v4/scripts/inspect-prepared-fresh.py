"""Read-only preflight of the existing prepared D1, never provision or switch it."""
import importlib.util,json,os,pathlib,sys,tempfile
from urllib.request import Request,build_opener
ROOT=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("gate",ROOT/"v4/scripts/fresh-start-cutover-gate.py")
gate=importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
target=gate.target
bundle=gate.bundle
backup=gate.backup
TARGET="nexoraid-v4-fresh-20261205-47385363389"

def inspect(source_q,dest_q,migrations):
    expected=set(bundle.CONFIG)|bundle.ORDERS|bundle.REVIEW|bundle.TRANSIENT
    if target.names(dest_q)!=expected or [r["name"] for r in dest_q("SELECT name FROM d1_migrations ORDER BY name")]!=migrations:
        raise ValueError("Target schema mismatch")
    counts=target.counts(dest_q,expected)
    if any(counts[t] for t in expected-set(bundle.CONFIG)):
        raise ValueError("Target not clean")
    if target.row_digest(source_q,bundle.CONFIG)!=target.row_digest(dest_q,bundle.CONFIG):
        raise ValueError("Configuration parity failed")
    if dest_q("PRAGMA foreign_key_check") or dest_q("PRAGMA quick_check")!=[{"quick_check":"ok"}]:
        raise ValueError("Target integrity failed")
    history=[r["name"] for r in source_q("SELECT name FROM d1_migrations ORDER BY name")]
    if history!=migrations[:len(history)] or len(history)<24:
        raise ValueError("Source history mismatch")
    # Do not report readiness if a durable table is outside the classified archive
    # inventory. Source migrations may legitimately lag the prepared target.
    missing={t for n,t in [("0025_direct_checkout.sql","checkout_fee_charges"),("0026_customer_cart_drafts.sql","customer_cart_drafts"),("0027_worker_handoffs.sql","order_worker_handoffs")] if n not in history}
    if target.names(source_q)!=expected-missing:
        raise ValueError("Unclassified source schema")
    target.schema_guard.verify_replay(source_q,history)
    target.schema_guard.verify_replay(dest_q,migrations)
    obligations=bundle.archive.readiness(source_q)
    return {"read_only":True,"target":TARGET,"schema":len(migrations),"configuration_parity":True,"structural_parity":True,"target_operational_records":0,"source_schema":len(history),"obligations":obligations,"reconciliation_clear":not any(obligations.values()),"cutover_authorized":False}

def main():
    try:
        source_id=os.environ["D1_DATABASE_ID"].lower()
        source_name=os.environ.get("D1_DATABASE_NAME","nexoraid-v4")
        account=os.environ["CLOUDFLARE_ACCOUNT_ID"]
        token=os.environ["CLOUDFLARE_API_TOKEN"]
        if not target.UUID.fullmatch(source_id) or not gate.re.fullmatch(r"[0-9a-fA-F]{32}",account) or not token or os.environ.get("MAINTENANCE_MODE")!="true" or gate.live_binding()!=source_id:
            raise ValueError("Live identity mismatch")
        backup.verify_live_freeze()
        opener=build_opener(gate.NoRedirect())
        def api(endpoint,sql=None):
            url=f"https://api.cloudflare.com/client/v4/accounts/{account}/d1/database{endpoint}"
            body=None if sql is None else json.dumps({"sql":sql}).encode()
            request=Request(url,data=body,headers={"Authorization":"Bearer "+token,"Content-Type":"application/json","Accept":"application/json"})
            with opener.open(request,timeout=30) as response:
                if response.status!=200 or response.geturl()!=url:
                    raise ValueError("Provider response invalid")
                raw=response.read(8388609)
            if len(raw)>8388608:
                raise ValueError("Provider response oversized")
            result=json.loads(raw)
            if result.get("success") is not True:
                raise ValueError("Provider rejected request")
            return result["result"]
        # Exact name lookup; validate the provider identity before querying either database.
        from urllib.parse import urlencode
        source=api("/"+source_id)
        matches=api("?"+urlencode({"name":TARGET,"per_page":100}))
        if not isinstance(matches,list):
            raise ValueError("Provider inventory invalid")
        matches=[d for d in matches if d.get("name")==TARGET]
        if len(matches)!=1 or source.get("name")!=source_name:
            raise ValueError("Existing target unavailable")
        ident=matches[0].get("uuid") or matches[0].get("id")
        target.verify_target_identity(source_id,ident,TARGET,[source,matches[0]])
        def query(db_id,sql):
            if not sql.lstrip().upper().startswith(("SELECT ","PRAGMA FOREIGN_KEY_CHECK","PRAGMA QUICK_CHECK")):
                raise ValueError("Read-only queries only")
            result=api("/"+db_id+"/query",sql)
            if not isinstance(result,list) or len(result)!=1 or result[0].get("success") is not True or not isinstance(result[0].get("results"),list):
                raise ValueError("Query failed")
            return result[0]["results"]
        migrations=sorted(p.name for p in (ROOT/"v4/migrations").glob("*.sql"))
        result=inspect(lambda q:query(source_id,q),lambda q:query(ident,q),migrations)
        backup.verify_live_freeze()
        if gate.live_binding()!=source_id:
            raise ValueError("Live binding changed")
        print(json.dumps(result))
    except Exception:
        print("Prepared target preflight unavailable; no writes attempted.",file=sys.stderr)
        return 1
    return 0

if __name__=="__main__":
    sys.exit(main())
