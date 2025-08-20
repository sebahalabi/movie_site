document.getElementById('signInForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const loader = submitBtn.querySelector('.btn-loader');
    
    // Show loading state
    submitBtn.disabled = true;
    submitBtn.style.opacity = '0.8';
    loader.style.display = 'block';
    submitBtn.querySelector('span:first-child').style.visibility = 'hidden';

    const email = document.getElementById('user-email').value;
    const password = document.getElementById('user-password').value;

    try {
        const response = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        const result = await response.json();
        
        if (result.success) {
            window.location.href = '/index.html';
        } else {
            showError(result.message || 'Login failed. Please try again.');
        }
    } catch (error) {
        console.error('Login error:', error);
        showError('Network error. Please check your connection.');
    } finally {
        // Reset button state
        submitBtn.disabled = false;
        submitBtn.style.opacity = '1';
        loader.style.display = 'none';
        submitBtn.querySelector('span:first-child').style.visibility = 'visible';
    }
});

function showError(message) {
    const errorEl = document.createElement('div');
    errorEl.className = 'error-message';
    errorEl.textContent = message;
    errorEl.style.cssText = `
        color: #e74c3c;
        background: rgba(231, 76, 60, 0.1);
        padding: 12px;
        border-radius: 8px;
        margin: 16px 0;
        text-align: center;
    `;
    
    const form = document.getElementById('signInForm');
    form.insertBefore(errorEl, form.querySelector('.auth-footer'));
    
    setTimeout(() => {
        errorEl.remove();
    }, 5000);
}