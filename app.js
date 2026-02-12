const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const weatherDisplay = document.getElementById('weather-display');
const errorMessage = document.getElementById('error-message');

const cityNameEl = document.getElementById('city-name');
const tempEl = document.getElementById('temperature');
const descEl = document.getElementById('description');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('wind-speed');

const suggestionsContainer = document.getElementById('suggestions');
let searchTimeout = null;

// WMO Weather interpretation codes (WW)
function getWeatherDescription(code) {
    const codes = {
        0: 'Clear sky',
        1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
        45: 'Fog', 48: 'Depositing rime fog',
        51: 'Light drizzle', 53: 'Moderate drizzle', 55: 'Dense drizzle',
        56: 'Light freezing drizzle', 57: 'Dense freezing drizzle',
        61: 'Slight rain', 63: 'Moderate rain', 65: 'Heavy rain',
        66: 'Light freezing rain', 67: 'Heavy freezing rain',
        71: 'Slight snow fall', 73: 'Moderate snow fall', 75: 'Heavy snow fall',
        77: 'Snow grains',
        80: 'Slight rain showers', 81: 'Moderate rain showers', 82: 'Violent rain showers',
        85: 'Slight snow showers', 86: 'Heavy snow showers',
        95: 'Thunderstorm', 96: 'Thunderstorm with slight hail', 99: 'Thunderstorm with heavy hail'
    };
    return codes[code] || 'Unknown';
}

async function searchCity(query) {
    try {
        const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
        const data = await response.json();
        return data.results || [];
    } catch (error) {
        console.error("Geocoding error:", error);
        return [];
    }
}

async function getWeatherData(lat, lon) {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`);
    if (!response.ok) throw new Error('Weather data fetch failed');
    return await response.json();
}

async function fetchWeather(city) {
    searchBtn.disabled = true;

    try {
        // 1. Get Coordinates
        const locations = await searchCity(city);
        if (locations.length === 0) {
            throw new Error('City not found');
        }
        const location = locations[0];

        // 2. Get Weather
        const weatherData = await getWeatherData(location.latitude, location.longitude);
        const current = weatherData.current;

        searchBtn.disabled = false;

        return {
            name: location.name,
            country: location.country,
            temp: Math.round(current.temperature_2m),
            desc: getWeatherDescription(current.weather_code),
            humidity: current.relative_humidity_2m,
            wind: Math.round(current.wind_speed_10m)
        };
    } catch (error) {
        searchBtn.disabled = false;
        throw error;
    }
}

function updateUI(data) {
    cityNameEl.textContent = data.name;
    // Add country code if available
    if (data.country) {
        cityNameEl.textContent += `, ${data.country}`;
    }

    tempEl.textContent = data.temp;
    descEl.textContent = data.desc;
    humidityEl.textContent = `${data.humidity}%`;
    windSpeedEl.textContent = `${data.wind} km/h`;

    weatherDisplay.classList.add('active');
    errorMessage.classList.add('hidden');
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
    weatherDisplay.classList.remove('active');
}

function handleSearch(term) {
    const city = term || cityInput.value.trim();
    if (!city) return;

    // Clear suggestions
    suggestionsContainer.classList.add('hidden');
    suggestionsContainer.innerHTML = '';

    fetchWeather(city)
        .then(data => updateUI(data))
        .catch(err => showError("City not found."));
}

// Autocomplete Logic
cityInput.addEventListener('input', (e) => {
    const value = e.target.value.toLowerCase().trim();

    // Clear previous timeout
    if (searchTimeout) clearTimeout(searchTimeout);

    if (!value || value.length < 2) {
        suggestionsContainer.classList.add('hidden');
        suggestionsContainer.innerHTML = '';
        return;
    }

    // Debounce API calls
    searchTimeout = setTimeout(async () => {
        const matches = await searchCity(value);
        suggestionsContainer.innerHTML = '';

        if (matches.length > 0) {
            matches.forEach(match => {
                const div = document.createElement('div');
                div.classList.add('suggestion-item');

                // Format: City, Country
                let locationText = match.name;
                if (match.admin1) locationText += `, ${match.admin1}`;
                if (match.country) locationText += `, ${match.country}`;

                div.textContent = locationText;

                div.addEventListener('click', async () => {
                    cityInput.value = match.name;
                    suggestionsContainer.classList.add('hidden');
                    suggestionsContainer.innerHTML = '';

                    // Direct fetch with known coords
                    searchBtn.disabled = true;
                    try {
                        const weatherData = await getWeatherData(match.latitude, match.longitude);
                        const current = weatherData.current;

                        updateUI({
                            name: match.name,
                            country: match.country,
                            temp: Math.round(current.temperature_2m),
                            desc: getWeatherDescription(current.weather_code),
                            humidity: current.relative_humidity_2m,
                            wind: Math.round(current.wind_speed_10m)
                        });
                        searchBtn.disabled = false;
                    } catch (e) {
                        showError("Failed to load weather.");
                        searchBtn.disabled = false;
                    }
                });
                suggestionsContainer.appendChild(div);
            });
            suggestionsContainer.classList.remove('hidden');
        } else {
            suggestionsContainer.classList.add('hidden');
        }
    }, 300); // 300ms debounce
});

// Close suggestions when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        suggestionsContainer.classList.add('hidden');
    }
});

searchBtn.addEventListener('click', () => handleSearch());

cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleSearch();
    }
});

// Focus input on load
window.addEventListener('load', () => {
    cityInput.focus();
});
