document.addEventListener('DOMContentLoaded', () => {
    const apiKey = '70379478'; 
    const moviesList = document.getElementById('moviesList');
    const moviesMap = new Map(); // Stores movieId -> best link

    // Fetch all public links and process them
    fetch('/public')
        .then(response => response.json())
        .then(async ({ links }) => {
            // Find the best link for each movie
            links.forEach(link => {
                if (!moviesMap.has(link.movieId)) {
                    moviesMap.set(link.movieId, link);
                } else {
                    const current = moviesMap.get(link.movieId);
                    if (link.avgRates > current.avgRates) {
                        moviesMap.set(link.movieId, link);
                    }
                }
            });
            // Create movie cards
            for (const [movieId, link] of moviesMap) {
                try {
                    // Get movie details from OMDB
                    const movieResponse = await fetch(
                        `https://www.omdbapi.com/?apikey=${apiKey}&i=${movieId}`
                    );
                    const movieData = await movieResponse.json();
                    // Create movie card
                    const card = document.createElement('div');
                    card.className = 'col-md-4 mb-4';
                    card.innerHTML = `
                        <div class="card h-100 shadow">
                            <img src="${movieData.Poster}" 
                                 class="card-img-top" 
                                 alt="${movieData.Title}"
                                 style="height: 300px; object-fit: cover;">
                            <div class="card-body">
                                <h5 class="card-title">${movieData.Title}</h5>
                                <p class="text-muted">Average Rating: ${link.avgRates.toFixed(1)}/10</p>
                                <a href="${link.url}" 
                                   class="btn btn-primary stretched-link" 
                                   target="_blank">
                                    ${link.name}
                                </a>
                            </div>
                        </div>
                    `;
                    // Add click tracking
                    const linkElement = card.querySelector('a');
                    linkElement.addEventListener('click', async () => {
                        try {
                            await fetch(`/${movieId}/links/${link.id}/clicks`, {
                                method: 'PUT'
                            });
                        } catch (error) {
                            console.error('Error tracking click:', error);
                        }
                    });

                    moviesList.appendChild(card);

                } catch (error) {
                    console.error('Error processing movie:', error);
                }
            }
        })
        .catch(error => {
            console.error('Error fetching links:', error);
            moviesList.innerHTML = `<div class="alert alert-danger">Error loading top links</div>`;
        });
});