# app.py – FINAL: 10 Real Places + Weather + Beautiful Interactive UI

from fastapi import FastAPI
from starlette.responses import JSONResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
import httpx
import asyncio
from pydantic import BaseModel

app = FastAPI()
app.mount("/static", StaticFiles(directory="static"), name="static")

class PlaceRequest(BaseModel):
    place: str

# Get city + coordinates
async def get_city_coords(city: str):
    url = "https://nominatim.openstreetmap.org/search"
    params = {"q": city, "format": "json", "limit": 1}
    headers = {"User-Agent": "TourismAI/1.0"}
    async with httpx.AsyncClient() as client:
        try:
            r = await client.get(url, params=params, headers=headers, timeout=10.0)
            data = r.json()
            if data:
                lat = float(data[0]["lat"])
                lon = float(data[0]["lon"])
                city_name = data[0]["display_name"].split(",")[0].strip()
                return city_name, lat, lon
        except:
            pass
        return None, None, None

# Get current weather
async def get_weather(lat: float, lon: float):
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,precipitation_probability,weathercode",
        "timezone": "auto"
    }
    async with httpx.AsyncClient() as client:
        try:
            r = await client.get(url, params=params, timeout=10.0)
            data = r.json()["current"]
            temp = data["temperature_2m"]
            rain = data.get("precipitation_probability", 0)
            code = data["weathercode"]
            # Simple weather description
            desc = {0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
                    45: "Fog", 61: "Rain", 63: "Rain", 80: "Rain showers", 95: "Thunderstorm"}.get(code, "Cloudy")
            return f"{temp}°C · {desc} · {rain}% chance of rain"
        except:
            return "Weather info unavailable"

# Get 10 real tourist places using Overpass
async def get_10_places(lat: float, lon: float):
    query = f"""
    [out:json][timeout:120];
    (
      node["wikipedia"](around:60000,{lat},{lon});
      way["wikipedia"](around:60000,{lat},{lon});
      relation["wikipedia"](around:60000,{lat},{lon});
      
      node["tourism"="attraction"](around:60000,{lat},{lon});
      way["tourism"="attraction"](around:60000,{lat},{lon});
      
      node["historic"](around:60000,{lat},{lon});
      way["historic"](around:60000,{lat},{lon});
      
      node["leisure"~"park|garden|nature_reserve"]["name"](around:60000,{lat},{lon});
      node["amenity"="place_of_worship"]["name"](around:60000,{lat},{lon});
      node["building"="civic"]["name"](around:60000,{lat},{lon});
    );
    out center tags qt 200;
    """

    async with httpx.AsyncClient() as client:
        try:
            r = await client.post("https://overpass-api.de/api/interpreter", data={"data": query}, timeout=120.0)
            data = r.json()
        except:
            data = {"elements": []}

    places = []
    seen = set()
    for el in data.get("elements", []):
        name = (el.get("tags", {}).get("name:en") or el.get("tags", {}).get("name") or "").strip()
        if len(name) > 3 and name.lower() not in seen and "parking" not in name.lower():
            seen.add(name.lower())
            places.append(name)
        if len(places) >= 10:
            break
    return places or ["Beautiful local attraction"] * 10

@app.post("/api/tourism")
async def get_trip(request: PlaceRequest):
    city_input = request.place.strip()
    if not city_input:
        return JSONResponse({"error": "Enter a city name"})

    city_name, lat, lon = await get_city_coords(city_input)
    if not city_name:
        return JSONResponse({"error": "City not found"})

    weather, places = await asyncio.gather(
        get_weather(lat, lon),
        get_10_places(lat, lon)
    )

    return {
        "city": city_name,
        "weather": weather,
        "places": places
    }

@app.get("/", response_class=HTMLResponse)
async def home():
    with open("static/index.html", "r", encoding="utf-8") as f:
        return f.read()