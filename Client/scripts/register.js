document.getElementById('register-form').addEventListener('submit', function (event) {
    event.preventDefault();
    const submitButton = this.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.querySelector('.btn-loader').style.display = 'block';
  
    const formData = new FormData(this);
    const data = {
      firstname: formData.get('first-name'),
      email: formData.get('user-email'),
      password: formData.get('user-password'),
      confirmPassword: formData.get('confirm-user-password'),
    };
  
    fetch('/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    .then(response => response.json())
    .then(result => {
      if (result.success) {
        alert('User registered successfully!');
        window.location.href = '/login.html';
      } else {
        alert(result.message);
      }
    })
    .catch(error => {
      console.error('Error:', error);
      alert('An error occurred during registration');
    })
    .finally(() => {
      submitButton.disabled = false;
      submitButton.querySelector('.btn-loader').style.display = 'none';
    });
  });