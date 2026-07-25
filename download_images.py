import json
import subprocess
import urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

OUT = Path("/Users/jiaoyu/Desktop/写作游戏/somna-loop-website/public/images")
OUT.mkdir(parents=True, exist_ok=True)

# Curated public-domain classical oil paintings from The Metropolitan Museum of Art.
# Each slot maps to a specific artwork chosen for sleep-related symbolism and composition.
SLOTS = {
    # Hero: Puvis de Chavannes, "Sleep" — figures resting beneath a moonlit sky.
    "hero": 437349,
    # Manifesto: Vermeer, "A Maid Asleep" — tranquil interior, sleep as refuge.
    "manifesto": 437878,
    # State sensing: Bargue, "A Footman Sleeping" — a body surrendering to sleep.
    "feature-state": 435603,
    # Adaptive composer: Manet, "The Spanish Singer" — music and voice.
    "feature-composer": 436944,
    # Spatial audio: Hodler, "The Dream of the Shepherd" — dream-space, vertical vision.
    "feature-spatial": 634108,
    # Sound library: Courbet, "Woman with a Parrot" — reclining, intimate interior.
    "feature-library": 436002,
    # Network collage fragments
    "network-a": 437842,      # Traversi, "Teasing a Sleeping Girl" (cropped detail)
    "network-b": 435738,      # Boucher, "The Interrupted Sleep"
    "network-c": 872016,      # Abbati, "A Man Seated and Asleep"
    # Footer banner
    "footer-hero": 436176,    # Delacroix, "Christ Asleep during the Tempest" (calm within storm)
}


def fetch(oid: int):
    try:
        url = f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}"
        with urllib.request.urlopen(url, timeout=30) as resp:
            return json.loads(resp.read())
    except Exception as e:
        print(f"fetch {oid} failed: {e}")
        return None


def download(slot: str, obj: dict):
    # Prefer original high-res image for full-bleed backgrounds.
    img = obj.get("primaryImage") or obj.get("primaryImageSmall")
    if not img:
        print(f"no image for {slot}")
        return
    dest = OUT / f"{slot}.jpg"
    try:
        subprocess.run(["curl", "-sL", "-o", str(dest), img], check=True, timeout=180)
        size = dest.stat().st_size
        print(f"downloaded {slot}: {obj['title']} ({obj.get('artistDisplayName')}) — {size} bytes")
    except Exception as e:
        print(f"download {slot} failed: {e}")


with ThreadPoolExecutor(max_workers=8) as ex:
    future_to_slot = {ex.submit(fetch, oid): slot for slot, oid in SLOTS.items()}
    download_futures = []
    for f in as_completed(future_to_slot):
        slot = future_to_slot[f]
        obj = f.result()
        if obj:
            download_futures.append(ex.submit(download, slot, obj))
    for f in as_completed(download_futures):
        f.result()

print("done")
