#!/usr/bin/env python3
"""
Compacts Ekora-Catalogue-Map.json (2.58 MB) into src/lib/data/catalogue-audit-map.json (~180 KB)
so storefronts, search filters, navbar discovery, sitemap parity, and admin review queues
have O(1) lookup by product ID without runtime bloat.
"""

import json
from collections import Counter
from pathlib import Path

MAP_PATH = Path(r"C:\Users\prabh\Downloads\Ekora-Catalogue-Map.json")
OUT_PATH = Path(__file__).resolve().parent.parent / "src" / "lib" / "data" / "catalogue-audit-map.json"


def main():
    raw = json.loads(MAP_PATH.read_text(encoding="utf-8"))
    products = raw.get("products", [])

    domains: list[str] = []
    subdomains: list[str] = []
    cues: list[str] = []
    reviews: list[str] = []

    dom_idx = {}
    sub_idx = {}
    cue_idx = {}
    rev_idx = {}

    def idx_of(lst, mp, val):
        if val not in mp:
            mp[val] = len(lst)
            lst.append(val)
        return mp[val]

    by_id: dict[str, list] = {}
    dom_counts = Counter()
    rev_counts = Counter()
    cue_counts = Counter()
    identity_ids = []
    pet_ids = []

    for p in products:
        pid = str(p["id"])
        dom = str(p.get("domain") or "")
        sub = str(p.get("subdomain") or "")
        p_cues = [str(c) for c in (p.get("discovery_cues") or []) if c]
        p_revs = [str(r) for r in (p.get("review") or []) if r]

        di = idx_of(domains, dom_idx, dom)
        si = idx_of(subdomains, sub_idx, sub)
        ci = [idx_of(cues, cue_idx, c) for c in p_cues]
        ri = [idx_of(reviews, rev_idx, r) for r in p_revs]

        by_id[pid] = [di, si, ci, ri]
        dom_counts[dom] += 1
        for c in p_cues:
            cue_counts[c] += 1
        for r in p_revs:
            rev_counts[r] += 1

        if dom == "Identity review":
            identity_ids.append(pid)
        elif dom == "Pet grooming":
            pet_ids.append(pid)

    payload = {
        "snapshot": raw.get("snapshot", "2026-12-27 IST"),
        "totalAudited": len(products),
        "domains": domains,
        "subdomains": subdomains,
        "cues": cues,
        "reviews": reviews,
        "domainCounts": dict(dom_counts),
        "cueCounts": dict(cue_counts),
        "reviewCounts": dict(rev_counts),
        "identityReviewIds": identity_ids,
        "petGroomingIds": pet_ids,
        "sitemapOnlyIds": [str(x) for x in (raw.get("sitemap_only") or [])],
        "byId": by_id,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024.0
    print(
        f"[OK] Wrote {OUT_PATH} ({size_kb:.1f} KB): products={len(by_id)}, "
        f"domains={len(domains)}, subdomains={len(subdomains)}, cues={len(cues)}, "
        f"identityReview={len(identity_ids)}, sitemapOnly={len(payload['sitemapOnlyIds'])}"
    )


if __name__ == "__main__":
    main()
