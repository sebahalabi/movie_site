document.addEventListener('DOMContentLoaded', () => {
    fetch('/api/user')
        .then(response => {
            if (response.status === 401) {
                window.location.href = '/login.html';
                return;
            }
            return response.json();
        })
        .then(data => {
            if (data?.user) {
                loadLinks();
            }
        })
        .catch(error => {
            console.error('Auth check error:', error);
            showError('Failed to verify authentication');
        });
});

async function loadLinks() {
    try {
        const response = await fetch('/admin');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        
        
        if (data.success) {
            if (data.links.length > 0) {
                renderLinks(data.links);
            } else {
                showMessage('No links found in the database');
            }
        } else {
            showError(data.message || 'Failed to load links');
        }
    } catch (error) {
        console.error('Load links error:', error);
        showError('Failed to load links: ' + error.message);
    }
}

function renderLinks(links) {
    const tbody = document.querySelector('#linksTable tbody');
    tbody.innerHTML = links.map(link => `
        <tr>
            <td>${link.username || 'Unknown'}</td>
            <td>${link.movieTitle || 'Unknown Title'}</td>
            <td>${link.id}</td>
            <td>${link.clicks}</td>
            <td>
                ${link.isPrivate === 0 ? `
                    <button class="btn btn-danger btn-sm delete-btn" 
                            data-movie-id="${link.movieId}"
                            data-link-id="${link.id}">
                        Delete
                    </button>
                ` : '<span class="text-muted">Private</span>'}
            </td>
        </tr>
    `).join('');
    
    document.querySelectorAll('.delete-btn').forEach(button => {
        button.addEventListener('click', async (event) => {
            const movieId = event.target.dataset.movieId;
            const linkId = event.target.dataset.linkId;
            
            if (confirm('Are you sure you want to delete this public link?')) {
                try {
                    const response = await fetch(`/${movieId}/links/${linkId}`, {
                        method: 'DELETE'
                    });
                    const data = await response.json();
                    
                    if (data.success) {
                        event.target.closest('tr').remove();
                    } else {
                        alert('Delete failed: ' + (data.message || 'Unknown error'));
                    }
                } catch (error) {
                    console.error('Delete error:', error);
                    alert('Failed to delete link');
                }
            }
        });
    });
}

function showMessage(message) {
    const tbody = document.querySelector('#linksTable tbody');
    tbody.innerHTML = `
        <tr>
            <td colspan="5" class="text-center text-muted">${message}</td>
        </tr>
    `;
}

function showError(message) {
    const container = document.querySelector('.container');
    const alert = document.createElement('div');
    alert.className = 'alert alert-danger alert-dismissible fade show';
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    container.prepend(alert);
}