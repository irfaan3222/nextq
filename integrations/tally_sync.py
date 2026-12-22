#!/usr/bin/env python3
"""Send TallyPrime sales and credit notes to the shop software.

Run on the PC where TallyPrime is open, with its HTTP server on port 9000
(F1 > Settings > Advanced Configuration). Needs Python 3.9+, nothing else.

    set UT_URL=https://your-shop-site
    set UT_API_KEY=ut_...
    python tally_sync.py --from 2026-12-22 [--company "My Shop"] [--once]

Name each Tally stock item as SKU-SIZE (e.g. UT-SH01-L) or "Product name - L".
Anything else appears under Billing sync > Items waiting to be matched.
"""
import argparse, datetime as dt, json, os, re, sys, time, urllib.request
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

REQUEST = """<ENVELOPE>
<HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>UTVouchers</ID></HEADER>
<BODY><DESC>
<STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>{company}
<SVFROMDATE TYPE="Date">{start}</SVFROMDATE><SVTODATE TYPE="Date">{end}</SVTODATE></STATICVARIABLES>
<TDL><TDLMESSAGE>
<COLLECTION NAME="UTVouchers" ISMODIFY="No"><TYPE>Voucher</TYPE>
<FETCH>Date,VoucherNumber,VoucherTypeName,GUID,IsCancelled,AllInventoryEntries</FETCH>
<FILTER>UTSalesOrReturn</FILTER></COLLECTION>
<SYSTEM TYPE="Formulae" NAME="UTSalesOrReturn">$$IsSales:$VoucherTypeName OR $$IsCreditNote:$VoucherTypeName</SYSTEM>
</TDLMESSAGE></TDL>
</DESC></BODY></ENVELOPE>"""


def number(text):
    """'  2 Pcs' -> 2.0, '1,899.00/Pcs' -> 1899.0"""
    m = re.search(r"-?\d[\d,]*(\.\d+)?", text or "")
    return abs(float(m.group().replace(",", ""))) if m else 0.0


def parse(xml_text, start):
    """Turn Tally's XML into the shop's sale format. `start` is YYYYMMDD."""
    # Tally can emit control-character references that are not legal XML.
    xml_text = re.sub(r"&#(?:[0-8]|1[12]|1[4-9]|2\d|3[01]|x0?[0-8bBcCeEfF]|x1[0-9a-fA-F]);", "", xml_text)
    xml_text = re.sub(r"<(/?)\w+:", r"<\1", xml_text)  # drop undeclared UDF: prefixes
    out = []
    for v in ET.fromstring(xml_text).iter("VOUCHER"):
        get = lambda tag: (v.findtext(tag) or "").strip()
        day, guid = get("DATE"), get("GUID") or v.get("REMOTEID", "")
        if len(day) != 8 or day < start or not guid:
            continue
        is_return = "credit" in (get("VOUCHERTYPENAME") or v.get("VCHTYPE", "")).lower()
        items = []
        for e in list(v.findall("ALLINVENTORYENTRIES.LIST")) or list(v.findall("INVENTORYENTRIES.LIST")):
            name = (e.findtext("STOCKITEMNAME") or "").strip()
            qty = number(e.findtext("BILLEDQTY") or e.findtext("ACTUALQTY"))
            amount = number(e.findtext("AMOUNT"))
            if not name or qty < 1 or qty != int(qty):
                continue
            # amount / qty includes any line discount
            items.append({"sku": name, "qty": int(qty), "price": round(amount / qty, 2)})
        sale = {
            "source": "tally", "invoice_no": guid,
            "date": f"{day[:4]}-{day[4:6]}-{day[6:]}",
            "type": "return" if is_return else "sale",
            "price_includes_tax": False,  # Tally item amounts exclude GST ledgers
            "items": items,
        }
        if get("ISCANCELLED").lower() == "yes":
            sale["status"] = "cancelled"
            sale["items"] = []
        elif not items:
            continue
        out.append(sale)
    return out


def post(url, data, headers):
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=60) as res:
        raw = res.read()
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return raw.decode("utf-16")
    return raw.decode("utf-8", "replace")


def sync(args):
    company = f"<SVCURRENTCOMPANY>{escape(args.company)}</SVCURRENTCOMPANY>" if args.company else ""
    start = max(args.start, dt.date.today() - dt.timedelta(days=args.days))
    body = REQUEST.format(company=company, start=start.strftime("%Y%m%d"), end=dt.date.today().strftime("%Y%m%d"))
    xml = post(args.tally, body.encode("utf-8"), {"Content-Type": "text/xml; charset=utf-8"})
    counts = {}
    for sale in parse(xml, start.strftime("%Y%m%d")):
        headers = {"Content-Type": "application/json", "X-API-Key": args.key, "User-Agent": "ut-tally-sync"}
        result = json.loads(post(args.url.rstrip("/") + "/api/integrations/sales", json.dumps(sale).encode(), headers))
        counts[result["status"]] = counts.get(result["status"], 0) + 1
        for s in result.get("short", []):
            print(f"  check stock: {s['product']} {s['size']} sold {s['sold']}, software had {s['had']}")
    print(time.strftime("%H:%M:%S"), counts or "no vouchers")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--from", dest="start", type=dt.date.fromisoformat, required=True,
                   help="ignore bills before this date (the day your stock count was correct)")
    p.add_argument("--days", type=int, default=7, help="re-check this many days for edits and cancellations")
    p.add_argument("--tally", default="http://localhost:9000")
    p.add_argument("--company", default="")
    p.add_argument("--url", default=os.environ.get("UT_URL"))
    p.add_argument("--key", default=os.environ.get("UT_API_KEY"))
    p.add_argument("--every", type=int, default=60)
    p.add_argument("--once", action="store_true")
    args = p.parse_args()
    if not args.url or not args.key:
        sys.exit("Set UT_URL and UT_API_KEY.")
    while True:
        try:
            sync(args)
        except Exception as e:  # keep running: Tally or the internet may be briefly unavailable
            print(time.strftime("%H:%M:%S"), "sync failed:", e)
        if args.once:
            break
        time.sleep(args.every)


if __name__ == "__main__":
    main()
