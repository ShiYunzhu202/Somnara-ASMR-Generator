import json
import subprocess
import urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

OUT = Path("/Users/jiaoyu/Desktop/写作游戏/somna-loop-website/public/images")
OUT.mkdir(parents=True, exist_ok=True)

# objectIDs from Met European Paintings search for "Sleeping"
# We will inspect titles and pick the most suitable sleep-themed oil paintings.
OBJECT_IDS = [
    435640, 437842, 435809, 435711, 435603, 442488, 435622, 435738,
    437878, 437507, 436176, 437974, 437371, 437422, 437349, 437747,
    441354, 816630, 435627, 436904, 872016, 438026, 634108, 436966,
    436095, 436603, 435693, 435852, 436244, 437748, 437327, 436041,
    437290, 441234, 816618, 440566, 769294, 436795, 436858, 436994,
    435665, 435713, 436885, 816629, 436708, 436879, 435772, 436004,
    437826, 435963, 437760, 438020, 436869, 436545, 437984, 436884,
    436002, 437638, 437328, 436762,
]


def fetch(oid):
    try:
        url = f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}"
        with urllib.request.urlopen(url, timeout=20) as resp:
            return json.loads(resp.read())
    except Exception as e:
        print(f"fetch {oid} failed: {e}")
        return None


objs = []
with ThreadPoolExecutor(max_workers=12) as ex:
    for f in as_completed([ex.submit(fetch, oid) for oid in OBJECT_IDS]):
        obj = f.result()
        if obj and obj.get("isPublicDomain") and (obj.get("primaryImageSmall") or obj.get("primaryImage")):
            title = (obj.get("title") or "").lower()
            tags = " ".join(t.get("term", "").lower() for t in obj.get("tags", []))
            score = 0
            if "sleep" in title or "sleeping" in tags:
                score += 30
            if "oil" in (obj.get("medium") or "").lower():
                score += 10
            if obj.get("department") == "European Paintings":
                score += 5
            objs.append({
                "id": obj["objectID"],
                "title": obj["title"],
                "artist": obj.get("artistDisplayName"),
                "medium": obj.get("medium"),
                "image": obj.get("primaryImageSmall") or obj.get("primaryImage"),
                "score": score,
                "w": obj.get("measurements", [{}])[0].get("elementMeasurements", {}).get("Width", 0),
                "h": obj.get("measurements", [{}])[0].get("elementMeasurements", {}).get("Height", 0),
            })

objs.sort(key=lambda x: x["score"], reverse=True)
for o in objs[:20]:
    r = (o["w"] or 1) / (o["h"] or 1)
    print(f"{o['id']}: {o['title']} | {o['artist']} | ratio {r:.2f} | score {o['score']}")

# Curated assignments (will be overwritten if not ideal)
assignments = {
    "hero": 437842,           # Teasing a Sleeping Girl, landscape
    "manifesto": 435640,      # Madonna Adoring the Sleeping Child, portrait
    "feature-state": 436002,  # Courbet Woman with a Parrot (reclining)
    "feature-composer": 436603,  # need to inspect
    "feature-spatial": 634108,   # Dream of the Shepherd, vertical
    "feature-library": 437349,   # need to inspect
    "network-a": 435711,
    "network-b": 435738,
    "network-c": 437878,
    "footer-hero": 436176,
}

# Build map
obj_map = {o["id"]: o for o in objs}


def download(slot, oid):
    obj = obj_map.get(oid)
    if not obj:
        print(f"missing {slot}: {oid}")
        return
    dest = OUT / f"{slot}.jpg"
    try:
        subprocess.run(["curl", "-sL", "-o", str(dest), obj["image"]], check=True, timeout=120)
        print(f"downloaded {slot}: {obj['title']}")
    except Exception as e:
        print(f"download {slot} failed: {e}")


with ThreadPoolExecutor(max_workers=8) as ex:
    for f in as_completed([ex.submit(download, slot, oid) for slot, oid in assignments.items()]):
        f.result()

print("done")
