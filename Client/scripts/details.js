const API_KEY = '79ef7b17';
const BASE_API_URL = 'https://www.omdbapi.com/';
const params = new URLSearchParams(window.location.search);
const imdbID = params.get('imdbid');
let userId = null;

document.addEventListener('DOMContentLoaded', () => {
    fetch('/api/user')
        .then(response => {
            if (response.status === 401) {
                window.location.href = '/login.html';
            } else {
                return response.json();
            }
        })
        .then(data => {
            if (data && data.user) {
                userId = data.user.id;
            }
        })
        .catch(error => console.error('Error verifying user:', error));
});

async function fetchMovieDetails(imdbid) {
    try {
        const response = await fetch(`${BASE_API_URL}?apikey=${API_KEY}&i=${imdbid}`);
        const data = await response.json();
        return data.Response === "True" ? data : null;
    } catch (error) {
        console.error("Error fetching movie details:", error);
        return null;
    }
}

async function renderMovieDetails(movie) {
    const container = document.getElementById('movieDetails');
    const poster = movie.Poster === "N/A" ? "https://via.placeholder.com/300x450?text=No+Image" : movie.Poster;

    let isFavorite = false;
    try {
        const response = await fetch('/favorites');
        const data = await response.json();
        isFavorite = data.success && data.favorites.includes(movie.imdbID);
    } catch (error) {
        console.error('Error fetching favorites:', error);
    }

    let links = [];
    if (isFavorite) {
        try {
            const publicResponse = await fetch(`/${movie.imdbID}/links?public=true`);
            const publicData = await publicResponse.json();
            if (publicData.success) links = publicData.links;

            if (userId) {
                const privateResponse = await fetch(`/${movie.imdbID}/links?public=false`);
                const privateData = await privateResponse.json();
                if (privateData.success) {
                    const userPrivateLinks = privateData.links.filter(link => link.userId == userId);
                    links = [...links, ...userPrivateLinks];
                }
            }
        } catch (error) {
            console.error('Error fetching links:', error);
        }
    }

    container.innerHTML = `
        <div class="col-md-4">
            <img src="${poster}" alt="${movie.Title}" class="img-fluid rounded shadow">
        </div>
        <div class="col-md-8">
            <h2>${movie.Title}</h2>
            <p><strong>Release Date:</strong> ${movie.Released}</p>
            <p><strong>Genre:</strong> ${movie.Genre}</p>
            <p><strong>Actors:</strong> ${movie.Actors}</p>
            <p><strong>Plot:</strong> ${movie.Plot}</p>
            <p><strong>IMDb Rating:</strong> ${movie.imdbRating}</p>
            <a href="https://www.imdb.com/title/${movie.imdbID}" target="_blank" class="btn btn-info mt-3">View on IMDb</a>
            <button id="favoriteButton" class="btn btn-${isFavorite ? 'danger' : 'primary'} mt-3">
                ${isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
            </button>
            ${isFavorite ? `
                <div class="mt-4">
                    <h5>Additional Links</h5>
                    <ul id="linkList" class="list-unstyled">
                        ${links.map(link => `
                            <li class="mb-3 p-3 bg-light rounded">
                                <div class="d-flex justify-content-between align-items-start">
                                    <div>
                                        <strong>${link.name}</strong>: 
                                        <a href="${link.url}" target="_blank" onclick="trackClick('${movie.imdbID}', '${link.id}')">
                                            ${link.url}
                                        </a>
                                        <p>${link.description}</p>
                                        <div class="ratings">
                                            <span class="badge bg-primary">Clicks: ${link.clicks}</span>
                                            <span class="badge bg-success">Rating: ${link.avgRates.toFixed(1)}/10 (${link.numRates} votes)</span>
                                        </div>
                                        <small class="badge ${link.isPrivate ? 'bg-warning' : 'bg-success'}">
                                            ${link.isPrivate ? 'Private' : 'Public'}
                                        </small>
                                    </div>
                                    <div class="rating-section">
                                        ${userId !== link.userId ? `
                                            <select class="form-select form-select-sm rating-select" data-link-id="${link.id}">
                                                ${Array.from({length: 11}, (_, i) => 
                                                    `<option value="${i}">${i}</option>`).join('')}
                                            </select>
                                            <button class="btn btn-sm btn-primary rate-button" data-link-id="${link.id}">
                                                Rate
                                            </button>
                                        ` : ''}
                                        ${userId === link.userId ? `
                                            <button class="btn btn-sm btn-warning editLinkButton" 
                                                data-link-id="${link.id}"
                                                data-name="${link.name}"
                                                data-url="${link.url}"
                                                data-description="${link.description}"
                                                data-is-private="${link.isPrivate}">
                                                Edit
                                            </button>
                                            <button class="btn btn-sm btn-danger deleteLinkButton" data-link-id="${link.id}">
                                                Delete
                                            </button>
                                        ` : ''}
                                    </div>
                                </div>
                            </li>
                        `).join('')}
                    </ul>
                    <div class="link-form">
                        <input type="text" id="linkName" class="form-control mb-2" placeholder="Link Name">
                        <input type="url" id="linkUrl" class="form-control mb-2" placeholder="Link URL">
                        <textarea id="linkDescription" class="form-control mb-2" placeholder="Link Description"></textarea>
                        <select id="linkVisibility" class="form-select mb-2">
                            <option value="false">Public</option>
                            <option value="true">Private</option>
                        </select>
                        <button id="addLinkButton" class="btn btn-primary">Add Link</button>
                    </div>
                </div>
            ` : ''}
        </div>
    `;
    document.getElementById('favoriteButton').addEventListener('click', () => handleFavorites(movie, isFavorite));
    if (isFavorite) {
        await setupLinkManagement(movie);
        setupRatingHandlers(movie);
    }
}

async function trackClick(movieId, linkId) {
    try {
        await fetch(`/${movieId}/links/${linkId}/clicks`, {
            method: 'PUT'
        });
    } catch (error) {
        console.error('Error tracking click:', error);
    }
}

function setupRatingHandlers(movie) {
    document.querySelectorAll('.rate-button').forEach(button => {
        button.addEventListener('click', async (event) => {
            const linkId = event.target.dataset.linkId;
            const select = document.querySelector(`.rating-select[data-link-id="${linkId}"]`);
            const rating = parseInt(select.value);

            try {
                const response = await fetch(`/${movie.imdbID}/links/${linkId}/rate`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ rating })
                });
                
                const data = await response.json();
                if (data.success) {
                    alert('Rating submitted successfully!');
                    renderMovieDetails(movie);
                } else {
                    alert('Failed to submit rating: ' + data.message);
                }
            } catch (error) {
                console.error('Error submitting rating:', error);
                alert('Error submitting rating');
            }
        });
    });
}


async function setupLinkManagement(movie) {
    const addButton = document.getElementById('addLinkButton');
    let isEditing = false;
    let currentLinkId = null;

    addButton.addEventListener('click', async () => {
        const name = document.getElementById('linkName').value.trim();
        const url = document.getElementById('linkUrl').value.trim();
        const description = document.getElementById('linkDescription').value.trim();
        const isPrivate = document.getElementById('linkVisibility').value === 'true';

        if (!name || !url || !description) {
            alert('Please fill in all fields');
            return;
        }

        try {
            const method = isEditing ? 'PUT' : 'POST';
            const urlPath = isEditing 
                ? `/${movie.imdbID}/links/${currentLinkId}`
                : `/${movie.imdbID}/links`;

            const response = await fetch(urlPath, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, url, description, isPrivate })
            });

            const data = await response.json();
            if (data.success) {
                await renderMovieDetails(movie);
                resetForm();
            } else {
                alert(`Failed to ${isEditing ? 'update' : 'add'} link: ${data.message}`);
            }
        } catch (error) {
            console.error(`Error ${isEditing ? 'updating' : 'adding'} link:`, error);
            alert(`Error ${isEditing ? 'updating' : 'adding'} link`);
        }
    });

    document.querySelectorAll('.editLinkButton').forEach(button => {
        button.addEventListener('click', (event) => {
            isEditing = true;
            currentLinkId = event.target.dataset.linkId;
            document.getElementById('linkName').value = event.target.dataset.name;
            document.getElementById('linkUrl').value = event.target.dataset.url;
            document.getElementById('linkDescription').value = event.target.dataset.description;
            document.getElementById('linkVisibility').value = event.target.dataset.isPrivate;
            addButton.textContent = 'Update Link';
        });
    });

    document.querySelectorAll('.deleteLinkButton').forEach(button => {
        button.addEventListener('click', async (event) => {
            if (!confirm('Are you sure you want to delete this link?')) return;
            
            const linkId = event.target.dataset.linkId;
            try {
                const response = await fetch(`/${movie.imdbID}/links/${linkId}`, {
                    method: 'DELETE'
                });
                const data = await response.json();
                if (data.success) {
                    await renderMovieDetails(movie);
                } else {
                    alert('Failed to delete link: ' + data.message);
                }
            } catch (error) {
                console.error('Error deleting link:', error);
                alert('Error deleting link');
            }
        });
    });

    function resetForm() {
        isEditing = false;
        currentLinkId = null;
        document.getElementById('linkName').value = '';
        document.getElementById('linkUrl').value = '';
        document.getElementById('linkDescription').value = '';
        document.getElementById('linkVisibility').value = 'false';
        addButton.textContent = 'Add Link';
    }
}

async function handleFavorites(movie, isFavorite) {
    try {
        const response = await fetch('/favorites', {
            method: isFavorite ? 'DELETE' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imdbID: movie.imdbID }),
        });
        const data = await response.json();

        if (data.success) {
            alert(`${isFavorite ? 'Removed from' : 'Added to'} favorites successfully.`);
            renderMovieDetails(movie);
        } else {
            alert(data.message || `Failed to ${isFavorite ? 'remove from' : 'add to'} favorites.`);
        }
    } catch (error) {
        console.error(`Error ${isFavorite ? 'removing from' : 'adding to'} favorites:`, error);
        alert(`Error ${isFavorite ? 'removing from' : 'adding to'} favorites.`);
    }
}

async function init() {
    const loading = document.getElementById('loading');
    loading.style.display = 'block';

    if (imdbID) {
        const movie = await fetchMovieDetails(imdbID);
        loading.style.display = 'none';
        movie ? renderMovieDetails(movie) : showError();
    }
}

function showError() {
    document.getElementById('movieDetails').innerHTML = '<p>Error loading movie details.</p>';
}

init()