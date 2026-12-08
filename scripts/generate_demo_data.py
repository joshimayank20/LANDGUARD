"""Deterministic generator for LANDGUARD demonstration datasets.

All values produced here are ILLUSTRATIVE DEMONSTRATION DATA. District headquarters
coordinates are real (approximate) locations in North-East India; every telemetry value,
risk score, incident and alert is synthetic. Only records flagged record_type="reference"
summarise publicly reported events and must be verified with GSI / NDMA before use.

Run:  python scripts/generate_demo_data.py   (writes src/data/*.json)
"""
import json
import math
import random
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "src" / "data"
OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(26001)

SNAPSHOT = "2026-07-14T06:00:00+05:30"

# state, district, code, hq name, lat, lon, elevation(m), base slope, rain factor, land cover
DISTRICTS = [
    ("Sikkim", "East Sikkim", "ESK", "Gangtok", 27.3314, 88.6138, 1650, 32, 1.05, "Open forest"),
    ("Sikkim", "North Sikkim", "NSK", "Mangan", 27.5090, 88.5290, 1950, 38, 1.10, "Barren / rocky"),
    ("Sikkim", "South Sikkim", "SSK", "Namchi", 27.1670, 88.3640, 1350, 28, 0.90, "Agriculture / jhum"),
    ("Sikkim", "West Sikkim", "WSK", "Gyalshing", 27.2890, 88.2580, 1600, 31, 0.95, "Dense forest"),
    ("Sikkim", "Pakyong", "PKY", "Pakyong", 27.2390, 88.5960, 1400, 29, 1.00, "Open forest"),
    ("Meghalaya", "East Khasi Hills", "EKH", "Shillong", 25.5788, 91.8933, 1500, 24, 1.45, "Built-up"),
    ("Meghalaya", "West Jaintia Hills", "WJH", "Jowai", 25.4500, 92.2000, 1380, 22, 1.30, "Grassland"),
    ("Meghalaya", "West Garo Hills", "WGH", "Tura", 25.5140, 90.2200, 650, 18, 1.20, "Agriculture / jhum"),
    ("Meghalaya", "Ri Bhoi", "RBH", "Nongpoh", 25.9030, 91.8770, 480, 20, 1.15, "Open forest"),
    ("Meghalaya", "South West Khasi Hills", "SWK", "Mawkyrwat", 25.3640, 91.4500, 1300, 26, 1.50, "Grassland"),
    ("Arunachal Pradesh", "Tawang", "TWG", "Tawang", 27.5860, 91.8590, 2670, 36, 0.85, "Barren / rocky"),
    ("Arunachal Pradesh", "West Kameng", "WKM", "Bomdila", 27.2640, 92.4240, 2350, 34, 0.95, "Open forest"),
    ("Arunachal Pradesh", "Papum Pare", "PPR", "Itanagar", 27.0844, 93.6053, 450, 27, 1.20, "Built-up"),
    ("Arunachal Pradesh", "Lower Subansiri", "LSB", "Ziro", 27.5450, 93.8310, 1680, 25, 1.00, "Agriculture / jhum"),
    ("Arunachal Pradesh", "East Siang", "ESG", "Pasighat", 28.0660, 95.3260, 160, 19, 1.25, "Dense forest"),
    ("Arunachal Pradesh", "Lohit", "LHT", "Tezu", 27.9170, 96.1700, 200, 21, 1.15, "Dense forest"),
    ("Assam", "Dima Hasao", "DHS", "Haflong", 25.1690, 93.0170, 680, 30, 1.35, "Open forest"),
    ("Assam", "Kamrup Metropolitan", "KMM", "Guwahati", 26.1445, 91.7362, 120, 16, 1.05, "Built-up"),
    ("Assam", "Karbi Anglong", "KAG", "Diphu", 25.8430, 93.4320, 190, 17, 1.00, "Open forest"),
    ("Assam", "Cachar", "CCH", "Silchar", 24.8333, 92.7789, 35, 9, 1.10, "Agriculture / jhum"),
    ("Assam", "Sonitpur", "SNP", "Tezpur", 26.6338, 92.8000, 80, 8, 0.90, "Agriculture / jhum"),
    ("Nagaland", "Kohima", "KOH", "Kohima", 25.6751, 94.1086, 1450, 29, 1.05, "Built-up"),
    ("Nagaland", "Mokokchung", "MKC", "Mokokchung", 26.3220, 94.5130, 1320, 26, 1.00, "Open forest"),
    ("Nagaland", "Wokha", "WOK", "Wokha", 26.1000, 94.2600, 1310, 27, 1.00, "Agriculture / jhum"),
    ("Nagaland", "Phek", "PHK", "Phek", 25.6640, 94.4700, 1520, 30, 0.95, "Open forest"),
    ("Nagaland", "Zunheboto", "ZNB", "Zunheboto", 25.9660, 94.5160, 1850, 31, 0.95, "Agriculture / jhum"),
    ("Manipur", "Noney", "NNY", "Noney", 24.8600, 93.6200, 900, 33, 1.25, "Open forest"),
    ("Manipur", "Imphal West", "IMW", "Imphal", 24.8170, 93.9368, 790, 10, 0.85, "Built-up"),
    ("Manipur", "Ukhrul", "UKH", "Ukhrul", 25.1000, 94.3600, 1800, 29, 0.95, "Open forest"),
    ("Manipur", "Senapati", "SNT", "Senapati", 25.2690, 94.0210, 1150, 27, 0.95, "Agriculture / jhum"),
    ("Manipur", "Tamenglong", "TML", "Tamenglong", 24.9900, 93.4900, 1300, 32, 1.20, "Dense forest"),
    ("Mizoram", "Aizawl", "AZL", "Aizawl", 23.7271, 92.7176, 1130, 31, 1.20, "Built-up"),
    ("Mizoram", "Lunglei", "LGL", "Lunglei", 22.8800, 92.7300, 1220, 28, 1.10, "Open forest"),
    ("Mizoram", "Champhai", "CPH", "Champhai", 23.4560, 93.3280, 1680, 26, 0.95, "Agriculture / jhum"),
    ("Mizoram", "Kolasib", "KLS", "Kolasib", 24.2240, 92.6760, 650, 25, 1.05, "Open forest"),
    ("Mizoram", "Serchhip", "SCP", "Serchhip", 23.3000, 92.8500, 1000, 27, 1.05, "Agriculture / jhum"),
    ("Tripura", "West Tripura", "WTR", "Agartala", 23.8315, 91.2868, 20, 6, 0.95, "Built-up"),
    ("Tripura", "Dhalai", "DHL", "Ambassa", 23.9300, 91.8500, 150, 18, 1.05, "Open forest"),
    ("Tripura", "North Tripura", "NTR", "Dharmanagar", 24.3700, 92.1700, 40, 12, 1.00, "Agriculture / jhum"),
    ("Tripura", "Gomati", "GMT", "Udaipur", 23.5330, 91.4870, 30, 10, 0.95, "Agriculture / jhum"),
]

STATE_CODE = {
    "Sikkim": "SK", "Meghalaya": "ML", "Arunachal Pradesh": "AR", "Assam": "AS",
    "Nagaland": "NL", "Manipur": "MN", "Mizoram": "MZ", "Tripura": "TR",
}

LAND_COVER_FACTOR = {
    "Dense forest": 0.2, "Open forest": 0.45, "Grassland": 0.5,
    "Agriculture / jhum": 0.6, "Built-up": 0.7, "Barren / rocky": 0.75,
}


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def elevation_factor(e):
    if e < 300:
        return 0.15
    if e < 1000:
        return 0.15 + (e - 300) / 700 * 0.55
    if e < 2500:
        return 0.7 + (e - 1000) / 1500 * 0.3
    return 0.85


def simulated_score(r24, r7, sm, slope, elev, lc, hist):
    """Mirror of src/lib/risk.ts simulatedRiskScore. Illustrative weighted index, NOT a trained model."""
    parts = (
        0.22 * clamp(r24 / 200, 0, 1)
        + 0.16 * clamp(r7 / 600, 0, 1)
        + 0.18 * clamp(sm / 100, 0, 1)
        + 0.22 * clamp(slope / 45, 0, 1)
        + 0.06 * elevation_factor(elev)
        + 0.08 * LAND_COVER_FACTOR[lc]
        + 0.08 * clamp(hist / 10, 0, 1)
    )
    return round(parts * 100)


def level(score):
    if score >= 75:
        return "Critical"
    if score >= 55:
        return "High"
    if score >= 35:
        return "Moderate"
    return "Low"


# ---------------------------------------------------------------- districts & zones
districts_out = []
zones = []
for st, dist, code, hq, lat, lon, elev, slope, rf, lc in DISTRICTS:
    districts_out.append({"state": st, "district": dist, "code": code, "hq": hq, "latitude": lat, "longitude": lon})
    for i in range(3):
        # small offsets keep each grid cell inside the district around its headquarters
        dlat = rng.uniform(-0.07, 0.07) if i else 0.0
        dlon = rng.uniform(-0.07, 0.07) if i else 0.0
        z_el = max(15, round(elev + rng.uniform(-260, 260)))
        z_sl = round(clamp(slope + rng.uniform(-7, 9), 3, 52), 1)
        r24 = round(clamp(rf * rng.uniform(4, 135) * (rf ** 2) + (35 if rf > 1.2 else 0), 2, 260), 1)
        r7 = round(clamp(r24 * rng.uniform(2.6, 4.6), 10, 820), 1)
        sm = round(clamp(rf * 52 + rng.uniform(-24, 22), 15, 98), 1)
        hist = int(clamp(round(z_sl / 6 * rf + rng.uniform(-2, 3)), 0, 14))
        cover = lc if i == 0 else rng.choice([lc, lc, "Open forest", "Agriculture / jhum", "Dense forest"])
        score = simulated_score(r24, r7, sm, z_sl, z_el, cover, hist)
        roads_km = round(rng.uniform(0.2, 6.5), 2)
        zones.append({
            "grid_id": f"{STATE_CODE[st]}-{code}-{i + 1:02d}",
            "name": f"{hq} {'Central' if i == 0 else ['North slope', 'South slope'][i - 1]}",
            "latitude": round(lat + dlat, 4),
            "longitude": round(lon + dlon, 4),
            "state": st,
            "district": dist,
            "rainfall_24h_mm": r24,
            "rainfall_7d_mm": r7,
            "soil_moisture": sm,
            "elevation_m": z_el,
            "slope_degrees": z_sl,
            "land_cover": cover,
            "distance_to_road_km": roads_km,
            "population_density": int(clamp(rng.uniform(40, 420) * (3 if cover == "Built-up" else 1), 15, 2400)),
            "historical_landslide_count": hist,
            "landslide_occurred": score >= 60 and rng.random() < 0.55,
            "risk_score": score,
            "risk_level": level(score),
            "last_updated": SNAPSHOT,
        })

# ---------------------------------------------------------------- roads (approximate real corridors)
ROADS = [
    ("NH-10", "Siliguri – Gangtok (Teesta valley)", "Sikkim", [(26.727, 88.395), (26.900, 88.470), (27.060, 88.470), (27.170, 88.530), (27.250, 88.590), (27.331, 88.614)], "Blocked", "National lifeline", 410000),
    ("NH-310A", "Gangtok – Mangan – Chungthang", "Sikkim", [(27.331, 88.614), (27.420, 88.560), (27.509, 88.529), (27.603, 88.645)], "Partially open", "Strategic / border", 42000),
    ("NH-6", "Shillong – Jowai – Silchar", "Meghalaya", [(25.579, 91.893), (25.450, 92.200), (25.270, 92.450), (25.050, 92.580), (24.833, 92.779)], "Partially open", "National lifeline", 520000),
    ("NH-27", "Lumding – Haflong – Silchar", "Assam", [(25.750, 93.170), (25.420, 93.060), (25.169, 93.017), (24.990, 92.870), (24.833, 92.779)], "Blocked", "National lifeline", 380000),
    ("NH-13", "Bhalukpong – Bomdila – Sela – Tawang", "Arunachal Pradesh", [(27.010, 92.640), (27.264, 92.424), (27.500, 92.100), (27.586, 91.859)], "Restricted", "Strategic / border", 95000),
    ("NH-2", "Kohima – Imphal", "Nagaland", [(25.675, 94.109), (25.450, 94.080), (25.269, 94.021), (25.000, 93.980), (24.817, 93.937)], "Open", "National lifeline", 640000),
    ("NH-37", "Imphal – Noney – Jiribam", "Manipur", [(24.817, 93.937), (24.860, 93.620), (24.830, 93.300), (24.800, 93.120)], "Blocked", "State connector", 210000),
    ("NH-306", "Silchar – Kolasib – Aizawl", "Mizoram", [(24.833, 92.779), (24.224, 92.676), (23.900, 92.700), (23.727, 92.718)], "Partially open", "National lifeline", 450000),
    ("NH-8", "Agartala – Ambassa – Churaibari", "Tripura", [(23.832, 91.287), (23.930, 91.850), (24.370, 92.170), (24.430, 92.250)], "Open", "National lifeline", 590000),
    ("NH-415", "Itanagar – Banderdewa", "Arunachal Pradesh", [(27.084, 93.605), (27.050, 93.700), (27.100, 93.830)], "Open", "State connector", 160000),
    ("NH-40", "Shillong – Dawki", "Meghalaya", [(25.579, 91.893), (25.400, 91.880), (25.180, 92.020)], "Partially open", "Trade corridor", 120000),
    ("NH-702", "Mokokchung – Wokha connector", "Nagaland", [(26.322, 94.513), (26.200, 94.380), (26.100, 94.260)], "Open", "District road", 70000),
]
roads = []
for i, (rid, name, st, path, status, importance, pop) in enumerate(ROADS):
    near = sorted(districts_out, key=lambda d: min(math.hypot(d["latitude"] - p[0], d["longitude"] - p[1]) for p in path))[:3]
    roads.append({
        "road_id": rid,
        "name": name,
        "state": st,
        "path": [list(p) for p in path],
        "status": status,
        "importance": importance,
        "population_served": pop,
        "vulnerable_km": round(rng.uniform(4, 38), 1),
        "active_blockages": 0 if status == "Open" else (2 if status == "Blocked" else 1),
        "nearest_incident_km": round(rng.uniform(0.4, 14), 1),
        "nearby_settlements": [d["hq"] for d in near],
        "risk_level": {"Blocked": "Critical", "Restricted": "High", "Partially open": "Moderate", "Open": "Low"}[status],
        "estimated_clearance_hrs": {"Blocked": rng.choice([18, 24, 36]), "Restricted": 10, "Partially open": 6, "Open": 0}[status],
        "last_updated": SNAPSHOT,
    })

# ---------------------------------------------------------------- weather stations
STATIONS = [
    ("Gangtok", "Sikkim", "East Sikkim", 27.3314, 88.6138, 1.05),
    ("Mangan", "Sikkim", "North Sikkim", 27.5090, 88.5290, 1.1),
    ("Shillong", "Meghalaya", "East Khasi Hills", 25.5788, 91.8933, 1.35),
    ("Sohra (Cherrapunji)", "Meghalaya", "East Khasi Hills", 25.2700, 91.7320, 1.8),
    ("Tawang", "Arunachal Pradesh", "Tawang", 27.5860, 91.8590, 0.8),
    ("Itanagar", "Arunachal Pradesh", "Papum Pare", 27.0844, 93.6053, 1.2),
    ("Haflong", "Assam", "Dima Hasao", 25.1690, 93.0170, 1.35),
    ("Guwahati", "Assam", "Kamrup Metropolitan", 26.1445, 91.7362, 1.0),
    ("Kohima", "Nagaland", "Kohima", 25.6751, 94.1086, 1.0),
    ("Noney", "Manipur", "Noney", 24.8600, 93.6200, 1.25),
    ("Imphal", "Manipur", "Imphal West", 24.8170, 93.9368, 0.85),
    ("Aizawl", "Mizoram", "Aizawl", 23.7271, 92.7176, 1.2),
    ("Agartala", "Tripura", "West Tripura", 23.8315, 91.2868, 0.95),
]
days = ["2026-07-08", "2026-07-09", "2026-07-10", "2026-07-11", "2026-07-12", "2026-07-13", "2026-07-14"]
weather = []
for name, st, dist, lat, lon, rf in STATIONS:
    trend = []
    for d in days:
        trend.append({
            "date": d,
            "rainfall_mm": round(rf * rng.uniform(18, 95), 1),
            "temperature_c": round(rng.uniform(17, 29) - (6 if name in ("Tawang", "Mangan") else 0), 1),
            "humidity_pct": round(rng.uniform(78, 98), 1),
            "soil_moisture": round(clamp(45 + rf * 22 + rng.uniform(-10, 12), 20, 98), 1),
        })
    hourly = [{"hour": f"{h:02d}:00", "rainfall_mm": round(max(0, rf * rng.gauss(3.2, 2.6)), 1)} for h in range(24)]
    r24 = round(sum(x["rainfall_mm"] for x in hourly), 1)
    weather.append({
        "station_id": "WS-" + name[:3].upper() + f"-{len(weather) + 1:02d}",
        "name": name, "state": st, "district": dist, "latitude": lat, "longitude": lon,
        "current": {
            "rainfall_1h_mm": hourly[-1]["rainfall_mm"],
            "rainfall_24h_mm": r24,
            "temperature_c": trend[-1]["temperature_c"],
            "humidity_pct": trend[-1]["humidity_pct"],
            "soil_moisture": trend[-1]["soil_moisture"],
            "wind_kmph": round(rng.uniform(4, 28), 1),
        },
        "trend_7d": trend,
        "hourly_24h": hourly,
        "source": "LANDGUARD demo dataset (illustrative) — feed slot prepared for IMD AWS / NASA GPM IMERG / SMAP soil moisture",
        "timestamp": SNAPSHOT,
    })

# ---------------------------------------------------------------- historical landslides
SEV = ["Minor", "Moderate", "Major", "Severe"]
MONTH_W = [1, 1, 2, 3, 7, 12, 14, 12, 9, 5, 2, 1]
history = []
dw = [(d, 1 + d[7] * 1.2 + d[6] / 20) for d in DISTRICTS]
for n in range(360):
    d = rng.choices([x[0] for x in dw], weights=[x[1] for x in dw])[0]
    st, dist, code, hq, lat, lon, elev, slope, rf, lc = d
    year = rng.choice(range(2015, 2026))
    month = rng.choices(range(1, 13), weights=MONTH_W)[0]
    day = rng.randint(1, 28)
    rain = round(clamp(rf * rng.uniform(40, 210) * (1.4 if month in (6, 7, 8) else 0.8), 8, 420), 1)
    sl = round(clamp(slope + rng.uniform(-10, 10), 4, 55), 1)
    sev = rng.choices(SEV, weights=[40, 32, 20, 8])[0]
    history.append({
        "record_id": f"HL-{year}-{n + 1:04d}",
        "date": f"{year}-{month:02d}-{day:02d}",
        "year": year, "month": month,
        "state": st, "district": dist,
        "latitude": round(lat + rng.uniform(-0.08, 0.08), 4),
        "longitude": round(lon + rng.uniform(-0.08, 0.08), 4),
        "trigger_rainfall_mm": rain,
        "slope_degrees": sl,
        "severity": sev,
        "road_affected": rng.random() < 0.45,
        "record_type": "illustrative",
        "source_note": "Synthetic demonstration record",
        "description": f"Illustrative {sev.lower()} slope failure near {hq}.",
    })

REFERENCE = [
    ("2022-06-30", "Manipur", "Noney", 24.86, 93.62, "Severe", True, "Tupul railway construction site landslide, Noney district (publicly reported major event)."),
    ("2022-05-15", "Assam", "Dima Hasao", 25.169, 93.017, "Severe", True, "Pre-monsoon landslides across Dima Hasao disrupting Haflong rail and road links (publicly reported)."),
    ("2024-05-28", "Mizoram", "Aizawl", 23.727, 92.718, "Severe", True, "Cyclone Remal rainfall-triggered landslides around Aizawl (publicly reported)."),
    ("2024-06-13", "Sikkim", "North Sikkim", 27.509, 88.529, "Major", True, "Monsoon landslides in Mangan area cutting road access in North Sikkim (publicly reported)."),
    ("2022-06-14", "Assam", "Kamrup Metropolitan", 26.144, 91.736, "Major", False, "Heavy-rain landslides in Guwahati hill localities (publicly reported)."),
    ("2022-06-17", "Meghalaya", "East Khasi Hills", 25.579, 91.893, "Major", True, "Extreme June rainfall landslides in Meghalaya hill districts (publicly reported)."),
]
for i, (date, st, dist, lat, lon, sev, road, desc) in enumerate(REFERENCE):
    y, m, _ = date.split("-")
    base = next(x for x in DISTRICTS if x[1] == dist)
    history.append({
        "record_id": f"REF-{y}-{i + 1:02d}",
        "date": date, "year": int(y), "month": int(m),
        "state": st, "district": dist, "latitude": lat, "longitude": lon,
        "trigger_rainfall_mm": None,
        "slope_degrees": base[7],
        "severity": sev,
        "road_affected": road,
        "record_type": "reference",
        "source_note": "Summarised from public news reports — verify with GSI / NDMA before operational use",
        "description": desc,
    })
history.sort(key=lambda r: r["date"], reverse=True)

# ---------------------------------------------------------------- alerts
zones_sorted = sorted(zones, key=lambda z: -z["risk_score"])
ACTIONS = {
    "Critical": "Evacuate vulnerable households on slope toe; close road segment; pre-position SDRF team.",
    "High": "Issue community warning; restrict heavy vehicles; field verification within 6 hours.",
    "Moderate": "Increase monitoring frequency; inspect drainage and retaining walls.",
    "Low": "Routine monitoring; share public safety advisory.",
}
alerts = []
picks = zones_sorted[:6] + zones_sorted[10:16] + zones_sorted[30:34] + zones_sorted[60:62]
statuses = ["Active", "Active", "Active", "Acknowledged", "Active", "Resolved"]
for i, z in enumerate(picks):
    lv = z["risk_level"]
    alerts.append({
        "alert_id": f"LG-AL-{2400 + i + 1}",
        "grid_id": z["grid_id"],
        "location": f"{z['name']}, {z['district']}",
        "state": z["state"], "district": z["district"],
        "latitude": z["latitude"], "longitude": z["longitude"],
        "risk_category": lv,
        "risk_score": z["risk_score"],
        "description": f"Simulated index {z['risk_score']}/100: {z['rainfall_24h_mm']} mm rain in 24h on {z['slope_degrees']}° slopes, soil moisture {z['soil_moisture']}%.",
        "timestamp": f"2026-07-{14 - (i // 6):02d}T{(5 - i % 6) + 0:02d}:{(i * 7) % 60:02d}:00+05:30",
        "affected_population": int(z["population_density"] * rng.uniform(4, 14)),
        "recommended_action": ACTIONS[lv],
        "status": statuses[i % 6],
    })

# ---------------------------------------------------------------- seeded incidents
CATS = ["Ground cracks", "Slope movement", "Landslide occurrence", "Road blockage", "Rockfall", "Other"]
incidents = []
for i, z in enumerate(zones_sorted[:14]):
    cat = CATS[i % 6] if i % 6 != 5 else "Landslide occurrence"
    incidents.append({
        "id": f"INC-SEED-{i + 1:03d}",
        "reporter_name": rng.choice(["R. Lyngdoh", "P. Sharma", "T. Bhutia", "L. Ralte", "K. Sangma", "N. Singh", "A. Ao", "S. Debbarma"]),
        "contact": f"98{rng.randint(10000000, 99999999)}",
        "state": z["state"], "district": z["district"],
        "category": cat,
        "description": f"Demo field report: {cat.lower()} observed near {z['name']}.",
        "latitude": z["latitude"], "longitude": z["longitude"],
        "photo": None,
        "occurred_at": f"2026-07-{14 - i // 5:02d}T{(6 + i) % 24:02d}:15",
        "road_blocked": cat in ("Road blockage", "Landslide occurrence", "Rockfall"),
        "severity": rng.choice(["Low", "Moderate", "High", "Critical"]),
        "status": rng.choice(["Reported", "Under verification", "Team dispatched", "Resolved"]),
        "sync_status": "synced",
        "created_at": f"2026-07-{14 - i // 5:02d}T{(6 + i) % 24:02d}:20:00+05:30",
        "seeded": True,
    })

meta = {
    "dataset": "LANDGUARD demonstration dataset v1",
    "snapshot": SNAPSHOT,
    "disclaimer": "All telemetry, risk scores, alerts and incidents are illustrative demonstration data generated for SIH26001. District coordinates are approximate real locations. Not sourced from IMD, GSI, NDMA or any official agency.",
    "counts": {"districts": len(districts_out), "zones": len(zones), "roads": len(roads), "stations": len(weather), "history": len(history), "alerts": len(alerts)},
}

for fname, data in [
    ("districts.json", districts_out), ("zones.json", zones), ("roads.json", roads),
    ("weather.json", weather), ("history.json", history), ("alerts.json", alerts),
    ("incidents.json", incidents), ("meta.json", meta),
]:
    (OUT / fname).write_text(json.dumps(data, indent=1))
print(meta["counts"])
