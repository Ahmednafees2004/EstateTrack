// Shared browser interactions for EstateTrack public pages.
document.addEventListener('DOMContentLoaded', () => {
  const navToggle = document.querySelector('.nav-toggle');
  const navMenu = document.querySelector('.nav-menu');

  // Open and close the navigation on smaller screens.
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('open');
      navToggle.classList.toggle('open', isOpen);
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
        navToggle.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Allow users to check their password without changing the form field name.
  document.querySelectorAll('[data-password-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      if (!input) return;
      const showingPassword = input.type === 'text';
      input.type = showingPassword ? 'password' : 'text';
      button.textContent = showingPassword ? 'Show' : 'Hide';
      button.setAttribute('aria-label', showingPassword ? 'Show password' : 'Hide password');
    });
  });

  // Keep the copyright year current without editing every page annually.
  document.querySelectorAll('[data-current-year]').forEach(element => {
    element.textContent = new Date().getFullYear();
  });

  // Show only predefined authentication messages from known URL status codes.
  const parameters = new URLSearchParams(window.location.search);
  const errorCode = parameters.get('error');
  const successCode = parameters.get('success');
  const messageBox = document.querySelector('[data-auth-message]');

  const loginMessages = {
    credentials: 'Incorrect username or password. Please try again.',
    unavailable: 'Login is temporarily unavailable. Please try again shortly.'
  };

  const registrationMessages = {
    missing: 'Please complete all registration fields.',
    invalid: 'Please enter a valid username and email address.',
    duplicate: 'That username or email is already registered. Please choose another.',
    unavailable: 'Registration is temporarily unavailable. Please try again shortly.'
  };

  if (messageBox && document.body.classList.contains('login-page') && loginMessages[errorCode]) {
    messageBox.textContent = loginMessages[errorCode];
    messageBox.hidden = false;
  }

  if (messageBox && document.body.classList.contains('register-page') && registrationMessages[errorCode]) {
    messageBox.textContent = registrationMessages[errorCode];
    messageBox.hidden = false;
  }

  if (successCode === 'registered') {
    const formContent = document.querySelector('[data-register-form-content]');
    const successPanel = document.querySelector('[data-register-success]');
    if (formContent && successPanel) {
      formContent.hidden = true;
      successPanel.hidden = false;
    }
  }
});
