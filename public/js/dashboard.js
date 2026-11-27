// Load account information for protected EstateTrack pages.
document.addEventListener('DOMContentLoaded', () => {
  const sidebar = document.getElementById('dashboard-sidebar');
  const sidebarToggle = document.querySelector('.sidebar-toggle');
  const message = document.querySelector('[data-account-message]');

  // Show or hide the dashboard navigation on smaller screens.
  if (sidebar && sidebarToggle) {
    sidebarToggle.addEventListener('click', () => {
      const isOpen = sidebar.classList.toggle('open');
      sidebarToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // Request account data only on pages that display it.
  const accountFields = document.querySelectorAll('[data-user-field], [data-user-initial]');
  if (accountFields.length > 0) {
    fetch('/api/user', { cache: 'no-store' })
      .then(response => {
        if (response.status === 401) {
          window.location.href = '/login.html';
          return null;
        }
        if (!response.ok) {
          throw new Error('Account information could not be loaded.');
        }
        return response.json();
      })
      .then(user => {
        if (!user) return;

        document.querySelectorAll('[data-user-field="username"]').forEach(element => {
          element.textContent = user.username;
        });

        document.querySelectorAll('[data-user-field="email"]').forEach(element => {
          element.textContent = user.email;
        });

        document.querySelectorAll('[data-user-initial]').forEach(element => {
          element.textContent = user.username.charAt(0).toUpperCase();
        });
      })
      .catch(error => {
        if (message) {
          message.textContent = error.message;
        }
      });
  }

  // Calculate the dashboard summary from the authenticated user's properties.
  const summaryContainer = document.querySelector('[data-dashboard-summary]');
  const summaryFields = summaryContainer ? summaryContainer.querySelectorAll('[data-financial-field]') : [];
  const emptyState = document.querySelector('[data-dashboard-empty]');
  if (summaryFields.length > 0) {
    fetch('/api/properties', { cache: 'no-store' })
      .then(response => {
        if (!response.ok) {
          throw new Error('Property information could not be loaded.');
        }
        return response.json();
      })
      .then(properties => {
        const totals = window.EstateTrackFinancials.calculatePortfolio(properties);
        const displayValues = {
          totalProperties: String(totals.totalProperties),
          currentValue: window.EstateTrackFinancials.formatCurrency(totals.currentValue),
          monthlyRent: window.EstateTrackFinancials.formatCurrency(totals.monthlyRent),
          monthlyCashFlow: window.EstateTrackFinancials.formatCurrency(totals.monthlyCashFlow)
        };

        summaryFields.forEach(element => {
          element.textContent = displayValues[element.dataset.financialField];
        });

        if (emptyState && properties.length > 0) {
          emptyState.hidden = true;
        }
      })
      .catch(error => {
        if (message) {
          message.textContent = error.message;
        }
      });
  }
});
