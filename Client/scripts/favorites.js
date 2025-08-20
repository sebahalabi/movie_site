const API_KEY = '79ef7b17';
const BASE_API_URL = 'https://www.omdbapi.com/';

// DOM Elements
const sortSelect = document.getElementById('sortBy');
const favoritesContainer = document.getElementById('favoritesContainer');
const emptyState = document.getElementById('emptyState');

// Movie Card Template
const createMovieCard = (movie) => {
    const poster = movie.Poster && movie.Poster !== 'N/A' 
        ? `<img src="${movie.Poster}" class="card-poster" alt="${movie.Title}">`
        : `<div class="poster-placeholder">No Image Available</div>`;

    return `
        <div class="favorite-card">
            ${poster}
            <div class="card-body">
                <h3 class="card-title">${movie.Title}</h3>
                <div class="card-meta">
                    <p>📅 ${movie.Released}</p>
                    <p>⭐ ${movie.imdbRating}/10</p>
                </div>
                <div class="card-actions">
                    <a href="details.html?imdbid=${movie.imdbID}" 
                       class="btn btn-details">View Details</a>
                    <button class="btn btn-remove" 
                            onclick="removeFromFavorites('${movie.imdbID}')">🗑️</button>
                </div>
            </div>
        </div>
    `;
};

// Fetch Favorites
const fetchFavorites = async () => {
    try {
        const response = await fetch('/favorites');
        const { success, favorites, message } = await response.json();
        return success ? favorites : [];
    } catch (error) {
        console.error('Fetch Error:', error);
        return [];
    }
};

// Remove Favorite
const removeFromFavorites = async (imdbID) => {
    if (!confirm('Remove this movie from favorites?')) return;
    
    try {
        const response = await fetch('/favorites', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imdbID })
        });
        
        const { success } = await response.json();
        if (success) renderFavorites();
    } catch (error) {
        console.error('Delete Error:', error);
    }
};

// Render Favorites
const renderFavorites = async () => {
    const favorites = await fetchFavorites();
    const sortValue = sortSelect.value;
    
    if (favorites.length === 0) {
        favoritesContainer.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';
    favoritesContainer.style.display = 'grid';
    
    const movieDetails = await Promise.all(
        favorites.map(id => fetch(`${BASE_API_URL}?apikey=${API_KEY}&i=${id}`)
            .then(res => res.json()))
    );

    // Sorting
    const sortedMovies = movieDetails.sort((a, b) => {
        if (sortValue === 'name') return a.Title.localeCompare(b.Title);
        if (sortValue === 'releaseDate') return new Date(b.Released) - new Date(a.Released);
        return parseFloat(b.imdbRating) - parseFloat(a.imdbRating);
    });

    favoritesContainer.innerHTML = sortedMovies.map(createMovieCard).join('');
};

// Event Listeners
sortSelect.addEventListener('change', renderFavorites);

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    // Authentication Check
    fetch('/api/user')
        .then(response => response.status === 401 && (window.location.href = '/login.html'))
        .catch(console.error);

    renderFavorites();
});