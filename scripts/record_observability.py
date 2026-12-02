#!/usr/bin/env python3
import hashlib, json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
now = datetime.now(timezone.utc)
catalog = ROOT / "camping-atlas" / "public" / "explore" / "data" / "campgrounds.json"
quality = ROOT / "data" / "quality" / "latest.json"
collect_stats_p = ROOT / "camping-atlas" / "public" / "data" / "collect-stats.json"
collection_status_p = ROOT / "pipeline" / "registry" / "collection-status.json"
yt_facts_p = ROOT / "pipeline" / "registry" / "youtube-facts.json"

items = json.loads(catalog.read_text(encoding="utf-8"))
quality_data = json.loads(quality.read_text(encoding="utf-8")) if quality.exists() else {}
collect_stats = json.loads(collect_stats_p.read_text(encoding="utf-8")) if collect_stats_p.exists() else {}
collection_status = json.loads(collection_status_p.read_text(encoding="utf-8")) if collection_status_p.exists() else {}
yt_facts = json.loads(yt_facts_p.read_text(encoding="utf-8")) if yt_facts_p.exists() else {}

if not isinstance(items, list) or not items:
    raise RuntimeError("campground catalog has no persisted records")
totals = quality_data.get("totals") or {}
metrics = collect_stats.get("metrics") or {}
yt_vids = (yt_facts.get("videos") or {}).values()
yt_summary = collect_stats.get("youtube_facts") or {
    "videos_checked": len(yt_facts.get("videos") or {}),
    "with_transcript": sum(1 for v in yt_vids if isinstance(v, dict) and v.get("has_transcript")),
    "with_facts": sum(1 for v in yt_vids if isinstance(v, dict) and (v.get("facts_count") or 0) > 0),
    "camps_with_facts": len(yt_facts.get("camps") or {}),
}
yt_source = (collection_status.get("sources") or {}).get("youtube") or {}
warnings = []
if yt_source.get("yt_stopped_reason"):
    warnings.append(f"youtube_api: {yt_source.get('yt_stopped_reason')}")
yt_facts_source = (collection_status.get("sources") or {}).get("youtube_facts") or {}
if yt_facts_source.get("stopped_reason"):
    warnings.append(f"youtube_facts: {yt_facts_source.get('stopped_reason')}")

payload = {
    "schema": "lets_observability_v1", "run_id": f"camp-{now.strftime('%Y%m%dT%H%M%SZ')}", "observed_at": now.isoformat(), "service_id": "camp", "source": "persisted_campground_catalog",
    "stages": {"collect": {"status": "success", "ok": len(items), "artifact": True}, "analyze": {"status": "success" if totals else "not_started", "ok": totals.get("facts")}, "quality": {"status": "success" if totals and not totals.get("conflicts") else "degraded", "quality_issue_count": totals.get("conflicts")}, "publish": {"status": "success", "artifact": True}},
    "counts": {
        "records": len(items),
        "facts": totals.get("facts"),
        "increment": None,
        "video_camps": (metrics.get("video.playable_camps") or {}).get("value"),
        "video_playable": (metrics.get("video.playable") or {}).get("value"),
        "review_camps": (metrics.get("review.camps") or {}).get("value"),
        "youtube_facts_videos": yt_summary.get("videos_checked"),
        "youtube_transcripts": yt_summary.get("with_transcript"),
        "youtube_facts_camps": yt_summary.get("camps_with_facts"),
    },
    "warnings": warnings,
    "artifacts": {"catalog": hashlib.sha256(catalog.read_bytes()).hexdigest(), "quality": hashlib.sha256(quality.read_bytes()).hexdigest() if quality.exists() else None}, "note": "Persisted campground catalog, video transcripts, and quality snapshot; no daily increment inferred."
}
out = ROOT / "data" / "observability" / "latest.json"; out.parent.mkdir(parents=True, exist_ok=True); out.write_text(json.dumps(payload, ensure_ascii=False, indent=2)+"\n", encoding="utf-8"); print(f"Campground records observed: {len(items)}")
