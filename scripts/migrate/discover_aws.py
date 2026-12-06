#!/usr/bin/env python3
"""Read-only AWS discovery script for Gurmat Sidhant Phase 0.

Collects redacted inventory and usage metrics across S3, DynamoDB, Cognito
(user/group counts ONLY — never emails or PII), Route 53, Amplify, and Cost Explorer.

STRICTLY READ-ONLY: never performs any AWS write or DNS change.
Redacts 12-digit AWS account IDs before emitting JSON output.
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from typing import Any

ACCOUNT_ID_RE = re.compile(r"\b\d{12}\b")


def redact(value: Any) -> Any:
    if isinstance(value, str):
        return ACCOUNT_ID_RE.sub("<REDACTED_ACCOUNT_ID>", value)
    if isinstance(value, list):
        return [redact(v) for v in value]
    if isinstance(value, dict):
        return {k: redact(v) for k, v in value.items()}
    return value


def aws_json(args: list[str], profile: str, region: str | None = None) -> dict[str, Any]:
    cmd = ["aws", *args, "--profile", profile, "--output", "json"]
    if region:
        cmd.extend(["--region", region])
    res = subprocess.run(cmd, check=True, capture_output=True, text=True)
    return json.loads(res.stdout)


def summarize_s3(bucket: str, profile: str, region: str) -> dict[str, Any]:
    objs: list[dict[str, Any]] = []
    token: str | None = None
    while True:
        args = ["s3api", "list-objects-v2", "--bucket", bucket]
        if token:
            args.extend(["--continuation-token", token])
        page = aws_json(args, profile, region)
        objs.extend(page.get("Contents", []))
        token = page.get("NextContinuationToken")
        if not token:
            break

    total_bytes = sum(int(o["Size"]) for o in objs)
    by_prefix: dict[str, dict[str, int]] = defaultdict(lambda: {"count": 0, "bytes": 0})
    by_ext: dict[str, dict[str, int]] = defaultdict(lambda: {"count": 0, "bytes": 0})
    for o in objs:
        key = o["Key"]
        sz = int(o["Size"])
        parts = key.split("/")
        if len(parts) == 1:
            pref = "(root)"
        elif parts[0] == "public" and len(parts) > 2:
            pref = "/".join(parts[:2]) + "/"
        else:
            pref = parts[0] + "/"
        by_prefix[pref]["count"] += 1
        by_prefix[pref]["bytes"] += sz
        ext = os.path.splitext(key)[1].lower() or "(no ext)"
        by_ext[ext]["count"] += 1
        by_ext[ext]["bytes"] += sz

    largest = [
        {"key": o["Key"], "bytes": int(o["Size"])}
        for o in sorted(objs, key=lambda x: -int(x["Size"]))[:15]
    ]
    return {
        "bucket": bucket,
        "objectCount": len(objs),
        "totalBytes": total_bytes,
        "totalGiB": round(total_bytes / (1024**3), 3),
        "byPrefix": dict(by_prefix),
        "byExtension": dict(by_ext),
        "topLargest": largest,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only AWS discovery (redacted JSON output)")
    parser.add_argument("--profile", default=os.environ.get("AWS_PROFILE", "kirtan-readonly"))
    parser.add_argument("--region", default=os.environ.get("AWS_REGION", "ap-south-1"))
    parser.add_argument("--bucket", default=os.environ.get("AWS_MEDIA_BUCKET"), required=not os.environ.get("AWS_MEDIA_BUCKET"), help="Legacy S3 media bucket (or set AWS_MEDIA_BUCKET)")
    parser.add_argument("--amplify-app-id", default=os.environ.get("AWS_AMPLIFY_APP_ID"), required=not os.environ.get("AWS_AMPLIFY_APP_ID"), help="Amplify App ID (or set AWS_AMPLIFY_APP_ID)")
    parser.add_argument("--hosted-zone-id", default=os.environ.get("AWS_HOSTED_ZONE_ID"), required=not os.environ.get("AWS_HOSTED_ZONE_ID"), help="Route 53 Hosted Zone ID (or set AWS_HOSTED_ZONE_ID)")
    parser.add_argument("--months", type=int, default=6)
    args = parser.parse_args()

    today = datetime.date.today()
    start = (today.replace(day=1) - datetime.timedelta(days=30 * args.months)).replace(day=1)

    report: dict[str, Any] = {
        "generatedAtUtc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "region": args.region,
        "s3": summarize_s3(args.bucket, args.profile, args.region),
        "dynamodb": [],
        "cognito": [],
        "route53": {},
        "amplify": {},
        "costExplorer": {},
    }

    tables = aws_json(["dynamodb", "list-tables"], args.profile, args.region).get("TableNames", [])
    for tbl in tables:
        desc = aws_json(["dynamodb", "describe-table", "--table-name", tbl], args.profile, args.region)["Table"]
        report["dynamodb"].append(
            {
                "tableName": tbl,
                "itemCount": desc.get("ItemCount"),
                "tableSizeBytes": desc.get("TableSizeBytes"),
                "billingMode": (desc.get("BillingModeSummary") or {}).get("BillingMode", "PROVISIONED"),
                "gsis": [g["IndexName"] for g in desc.get("GlobalSecondaryIndexes", [])],
            }
        )

    pools = aws_json(["cognito-idp", "list-user-pools", "--max-results", "60"], args.profile, args.region).get("UserPools", [])
    for pool in pools:
        pid = pool["Id"]
        users = aws_json(["cognito-idp", "list-users", "--user-pool-id", pid], args.profile, args.region).get("Users", [])
        groups = aws_json(["cognito-idp", "list-groups", "--user-pool-id", pid], args.profile, args.region).get("Groups", [])
        group_counts = {}
        for g in groups:
            gname = g["GroupName"]
            gusers = aws_json(
                ["cognito-idp", "list-users-in-group", "--user-pool-id", pid, "--group-name", gname],
                args.profile,
                args.region,
            ).get("Users", [])
            group_counts[gname] = len(gusers)
        report["cognito"].append(
            {
                "name": pool["Name"],
                "userCount": len(users),
                "groupCounts": group_counts,
            }
        )

    rrsets = aws_json(
        ["route53", "list-resource-record-sets", "--hosted-zone-id", args.hosted_zone_id],
        args.profile,
    ).get("ResourceRecordSets", [])
    domains = aws_json(["route53domains", "list-domains"], args.profile, "us-east-1").get("Domains", [])
    report["route53"] = {
        "recordTypes": sorted({r["Type"] for r in rrsets}),
        "hasCAA": any(r["Type"] == "CAA" for r in rrsets),
        "recordCount": len(rrsets),
        "domains": domains,
    }

    amp_domains = aws_json(
        ["amplify", "list-domain-associations", "--app-id", args.amplify_app_id],
        args.profile,
        args.region,
    ).get("domainAssociations", [])
    report["amplify"] = {
        "appId": args.amplify_app_id,
        "domains": [
            {
                "domainName": d.get("domainName"),
                "status": d.get("domainStatus"),
                "certificateType": (d.get("certificate") or {}).get("type"),
                "subDomains": [s.get("subDomainSetting") for s in d.get("subDomains", [])],
            }
            for d in amp_domains
        ],
    }

    report["costExplorer"] = aws_json(
        [
            "ce",
            "get-cost-and-usage",
            "--time-period",
            f"Start={start.isoformat()},End={today.isoformat()}",
            "--granularity",
            "MONTHLY",
            "--metrics",
            "UnblendedCost",
            "UsageQuantity",
            "--group-by",
            "Type=DIMENSION,Key=SERVICE",
        ],
        args.profile,
        "us-east-1",
    )

    print(json.dumps(redact(report), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
