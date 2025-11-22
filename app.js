import React, { useState } from 'react';
import { MapPin, Cloud, Send, Loader2 } from 'lucide-react';

const TourismAgentSystem = () => {
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    // Fallback coordinates database for common cities
    const cityDatabase = {
        'bangalore': { lat: 12.9716, lon: 77.5946, displayName: 'Bangalore, Karnataka, India' },
        'bengaluru': { lat: 12.9716, lon: 77.5946, displayName: 'Bengaluru, Karnataka, India' },
        'paris': { lat: 48.8566, lon: 2.3522, displayName: 'Paris, France' },
        'london': { lat: 51.5074, lon: -0.1278, displayName: 'London, United Kingdom' },
        'tokyo': { lat: 35.6762, lon: 139.6503, displayName: 'Tokyo, Japan' },
        'new york': { lat: 40.7128, lon: -74.0060, displayName: 'New York, USA' },
        'dubai': { lat: 25.2048, lon: 55.2708, displayName: 'Dubai, UAE' },
        'singapore': { lat: 1.3521, lon: 103.8198, displayName: 'Singapore' },
        'sydney': { lat: -33.8688, lon: 151.2093, displayName: 'Sydney, Australia' },
        'mumbai': { lat: 19.0760, lon: 72.8777, displayName: 'Mumbai, Maharashtra, India' },
        'delhi': { lat: 28.7041, lon: 77.1025, displayName: 'Delhi, India' },
        'chennai': { lat: 13.0827, lon: 80.2707, displayName: 'Chennai, Tamil Nadu, India' },
        'kolkata': { lat: 22.5726, lon: 88.3639, displayName: 'Kolkata, West Bengal, India' },
        'hyderabad': { lat: 17.3850, lon: 78.4867, displayName: 'Hyderabad, Telangana, India' },
        'pune': { lat: 18.5204, lon: 73.8567, displayName: 'Pune, Maharashtra, India' },
        'rome': { lat: 41.9028, lon: 12.4964, displayName: 'Rome, Italy' },
        'barcelona': { lat: 41.3874, lon: 2.1686, displayName: 'Barcelona, Spain' },
        'amsterdam': { lat: 52.3676, lon: 4.9041, displayName: 'Amsterdam, Netherlands' },
        'berlin': { lat: 52.5200, lon: 13.4050, displayName: 'Berlin, Germany' },
        'bangkok': { lat: 13.7563, lon: 100.5018, displayName: 'Bangkok, Thailand' }
    };

    // Geocoding Agent - Get coordinates for a place
    const getCoordinates = async(placeName) => {
        try {
            // Check fallback database first
            const normalized = placeName.toLowerCase().trim();
            if (cityDatabase[normalized]) {
                return cityDatabase[normalized];
            }

            // Try Nominatim API
            await new Promise(resolve => setTimeout(resolve, 1000));

            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(placeName)}&format=json&limit=1&addressdetails=1`, {
                    headers: {
                        'User-Agent': 'TourismAgentSystem/1.0',
                        'Accept': 'application/json'
                    }
                }
            );

            if (!response.ok) {
                console.error('Geocoding response not OK:', response.status);
                return null;
            }

            const data = await response.json();

            if (!data || data.length === 0) {
                return null;
            }

            return {
                lat: parseFloat(data[0].lat),
                lon: parseFloat(data[0].lon),
                displayName: data[0].display_name
            };
        } catch (error) {
            console.error('Geocoding error:', error);
            return null;
        }
    };

    // Weather Agent - Get current weather
    const getWeather = async(lat, lon) => {
        try {
            const response = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation_probability,weather_code&timezone=auto`
            );
            const data = await response.json();

            return {
                temperature: data.current.temperature_2m,
                precipitationChance: data.current.precipitation_probability || 0,
                unit: data.current_units.temperature_2m
            };
        } catch (error) {
            console.error('Weather API error:', error);
            return null;
        }
    };

    // Places Agent - Get tourist attractions
    const getPlaces = async(lat, lon, placeName) => {
        try {
            // Overpass API query for tourist attractions
            const query = `
        [out:json][timeout:25];
        (
          node["tourism"~"attraction|museum|viewpoint|artwork|gallery"](around:10000,${lat},${lon});
          way["tourism"~"attraction|museum|viewpoint|artwork|gallery"](around:10000,${lat},${lon});
          node["historic"~"monument|castle|memorial"](around:10000,${lat},${lon});
          way["historic"~"monument|castle|memorial"](around:10000,${lat},${lon});
        );
        out body;
        >;
        out skel qt;
      `;

            const response = await fetch('https://overpass-api.de/api/interpreter', {
                method: 'POST',
                body: query
            });

            const data = await response.json();

            // Extract unique places with names
            const places = data.elements
                .filter(el => el.tags && el.tags.name)
                .map(el => ({
                    name: el.tags.name,
                    type: el.tags.tourism || el.tags.historic || 'attraction'
                }))
                .filter((place, index, self) =>
                    index === self.findIndex(p => p.name === place.name)
                )
                .slice(0, 5);

            return places;
        } catch (error) {
            console.error('Places API error:', error);
            return [];
        }
    };

    // Parent Tourism Agent - Orchestrates the workflow
    const processTourismQuery = async(placeName) => {
        setLoading(true);
        setError(null);
        setResult(null);

        try {
            // Step 1: Get coordinates
            const coords = await getCoordinates(placeName);

            if (!coords) {
                setError(`I don't know if "${placeName}" exists or I couldn't find information about this place. Please try another location.`);
                setLoading(false);
                return;
            }

            // Step 2: Get weather information
            const weather = await getWeather(coords.lat, coords.lon);

            // Step 3: Get tourist places
            const places = await getPlaces(coords.lat, coords.lon, placeName);

            // Compile results
            setResult({
                location: coords.displayName,
                weather: weather,
                places: places
            });

        } catch (error) {
            setError('An error occurred while processing your request. Please try again.');
            console.error('Processing error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (input.trim()) {
            processTourismQuery(input.trim());
        }
    };

    return ( <
        div className = "min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6" >
        <
        div className = "max-w-3xl mx-auto" >
        <
        div className = "bg-white rounded-2xl shadow-xl p-8" >
        <
        h1 className = "text-3xl font-bold text-gray-800 mb-2 flex items-center gap-3" >
        <
        MapPin className = "text-indigo-600"
        size = { 32 }
        />
        Multi - Agent Tourism System <
        /h1> <
        p className = "text-gray-600 mb-6" >
        Enter a destination to get weather information and tourist attractions <
        /p>

        <
        div className = "mb-6" >
        <
        div className = "flex gap-3" >
        <
        input type = "text"
        value = { input }
        onChange = {
            (e) => setInput(e.target.value) }
        onKeyPress = {
            (e) => e.key === 'Enter' && handleSubmit(e) }
        placeholder = "e.g., Bangalore, Paris, Tokyo..."
        className = "flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
        disabled = { loading }
        /> <
        button onClick = { handleSubmit }
        disabled = { loading || !input.trim() }
        className = "bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2" >
        {
            loading ? ( <
                >
                <
                Loader2 className = "animate-spin"
                size = { 20 }
                />
                Processing... <
                />
            ) : ( <
                >
                <
                Send size = { 20 }
                />
                Search <
                />
            )
        } <
        /button> <
        /div> <
        /div>

        {
            error && ( <
                div className = "bg-red-50 border-2 border-red-200 rounded-lg p-4 mb-6" >
                <
                p className = "text-red-800" > { error } < /p> <
                /div>
            )
        }

        {
            result && ( <
                div className = "space-y-6" >
                <
                div className = "bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg p-6 border-2 border-indigo-200" >
                <
                h2 className = "text-xl font-semibold text-gray-800 mb-3 flex items-center gap-2" >
                <
                Cloud className = "text-blue-600"
                size = { 24 }
                />
                Weather Information <
                /h2> <
                p className = "text-gray-700 mb-2" >
                <
                span className = "font-medium" > Location: < /span> {result.location} <
                /p> {
                    result.weather ? ( <
                        >
                        <
                        p className = "text-gray-700" >
                        In this location it 's currently <span className="font-semibold text-blue-600">{result.weather.temperature}{result.weather.unit}</span> with a chance of <span className="font-semibold text-blue-600">{result.weather.precipitationChance}%</span> to rain. <
                        /p> <
                        />
                    ) : ( <
                        p className = "text-gray-600" > Weather information unavailable. < /p>
                    )
                } <
                /div>

                <
                div className = "bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-6 border-2 border-green-200" >
                <
                h2 className = "text-xl font-semibold text-gray-800 mb-3 flex items-center gap-2" >
                <
                MapPin className = "text-green-600"
                size = { 24 }
                />
                Places to Visit <
                /h2> {
                    result.places && result.places.length > 0 ? ( <
                        >
                        <
                        p className = "text-gray-700 mb-3" > These are the places you can go: < /p> <
                        ul className = "space-y-2" > {
                            result.places.map((place, index) => ( <
                                li key = { index }
                                className = "flex items-start gap-3" >
                                <
                                span className = "text-green-600 font-bold" > - < /span> <
                                div >
                                <
                                span className = "text-gray-800 font-medium" > { place.name } < /span> <
                                span className = "text-gray-500 text-sm ml-2" > ({ place.type }) < /span> <
                                /div> <
                                /li>
                            ))
                        } <
                        /ul> <
                        />
                    ) : ( <
                        p className = "text-gray-600" > No tourist attractions found nearby.This might be a residential area or the data might be limited. < /p>
                    )
                } <
                /div> <
                /div>
            )
        }

        <
        div className = "mt-8 pt-6 border-t border-gray-200" >
        <
        h3 className = "text-sm font-semibold text-gray-700 mb-2" > System Architecture: < /h3> <
        div className = "text-sm text-gray-600 space-y-1" >
        <
        p > 🤖 < span className = "font-medium" > Parent Agent: < /span> Tourism Orchestrator</p >
        <
        p > 🌤️ < span className = "font-medium" > Child Agent 1: < /span> Weather Agent (Open-Meteo API)</p >
        <
        p > 📍 < span className = "font-medium" > Child Agent 2: < /span> Places Agent (Overpass API)</p >
        <
        p > 🗺️ < span className = "font-medium" > Geocoding: < /span> Nominatim API</p >
        <
        /div> <
        /div> <
        /div> <
        /div> <
        /div>
    );
};

export default TourismAgentSystem;