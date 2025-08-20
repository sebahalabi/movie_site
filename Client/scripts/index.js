const MOVIE_API_KEY = '70379478';
const MOVIE_API_URL = 'https://www.omdbapi.com/';

// Initialize the page with user data
document.addEventListener('DOMContentLoaded', () => {
    // Fetch user data
    fetch('/api/user')
        .then(response => {
            if (response.status === 401) {
                window.location.href = '/login.html';
                return;
            }
            return response.json();
        })
        .then(userData => {
            if (userData && userData.success) {
                document.getElementById('userDisplay').innerHTML = 
                    `Hello, <strong>${userData.user.firstname}</strong>!`;
                localStorage.setItem("userId", userData.user.id);
            }
        })
        .catch(err => console.error('Error fetching user data:', err));

    // Logout functionality
    document.getElementById('signOutButton').addEventListener('click', () => {
        fetch('/logout', { method: 'POST' })
            .then(response => response.json())
            .then(logoutData => {
                if (logoutData.success) {
                    sessionStorage.clear();
                    window.location.href = '/login.html';
                } else {
                    alert('Logout failed. Please try again.');
                }
            })
            .catch(err => console.error('Error during logout:', err));
    });

    // Restore previous search results
    const savedQuery = sessionStorage.getItem('previousQuery');
    const savedResults = JSON.parse(sessionStorage.getItem('previousResults')) || [];
    
    if (savedQuery && savedResults.length > 0) {
        document.getElementById('movieSearch').value = savedQuery;
        displayMovies(savedResults);
    }
});

// Movie search functionality
document.getElementById('findButton').addEventListener('click', async () => {
    const query = document.getElementById('movieSearch').value.trim();
    const resultsContainer = document.getElementById('resultsContainer');
    const loader = document.getElementById('loader');

    resultsContainer.innerHTML = '';
    
    if (query) {
        loader.style.display = 'block';
        const movies = await getMovies(query);
        loader.style.display = 'none';

        if (movies.length > 0) {
            displayMovies(movies);
            sessionStorage.setItem('previousQuery', query);
            sessionStorage.setItem('previousResults', JSON.stringify(movies));
        } else {
            resultsContainer.innerHTML = 
                '<p class="text-center text-light">No results found for your search.</p>';
        }
    }
});

// Fetch movies from OMDB API
async function getMovies(query) {
    try {
        const response = await fetch(
            `${MOVIE_API_URL}?apikey=${MOVIE_API_KEY}&s=${encodeURIComponent(query)}`
        );
        const movieData = await response.json();
        return movieData.Response === "True" ? movieData.Search : [];
    } catch (err) {
        console.error('Error retrieving movies:', err);
        return [];
    }
}

// Create movie card HTML
function createMovieCard(movie) {
    const poster = movie.Poster === "N/A" 
        ? "https://via.placeholder.com/300x450?text=Image+Unavailable" 
        : movie.Poster;
    
    return `
        <div class="col-md-3 mb-4">
            <div class="card h-100">
                <img src="${poster}" class="card-img-top" alt="${movie.Title}">
                <div class="card-body d-flex flex-column">
                    <h5 class="card-title">${movie.Title}</h5>
                    <p class="card-text text-muted">${movie.Year}</p>
                    <a href="details.html?imdbid=${movie.imdbID}" 
                       class="btn btn-primary mt-auto">More Info</a>
                </div>
            </div>
        </div>`;
}

// Display movies in grid
function displayMovies(movies) {
    const resultsContainer = document.getElementById('resultsContainer');
    resultsContainer.innerHTML = movies.map(createMovieCard).join('');
}

// Handle browser back/forward navigation
window.addEventListener('pageshow', () => {
    const savedQuery = sessionStorage.getItem('previousQuery');
    const savedResults = JSON.parse(sessionStorage.getItem('previousResults')) || [];
    
    if (savedQuery && savedResults.length > 0) {
        document.getElementById('movieSearch').value = savedQuery;
        displayMovies(savedResults);
    }
});

//only allow admin to get in admin page (in this case admin = userid 1)
//in this project I am the admin , to Login as admin:
//user:Yosef@gmail.com password:Yosef12345
document.getElementById("adminBtn").addEventListener("click", function (event) {
    const adminId = 1; // Replace with your actual admin ID
    const loggedInUserId = localStorage.getItem("userId");

    if (parseInt(loggedInUserId) !== adminId) {
        event.preventDefault();
        alert("Access denied. You are not authorized.");
    } else {
        window.location.href = "admin.html"; // Allow access
    }
});