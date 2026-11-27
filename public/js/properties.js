// Property listing and form behavior for authenticated EstateTrack pages.
document.addEventListener('DOMContentLoaded', () => {
  const pageType = document.body.dataset.propertyPage;
  const message = document.querySelector('[data-property-message]');
  const formMessage = document.querySelector('[data-form-message]');
  let allProperties = [];

  // Convert API errors into normal JavaScript errors with readable messages.
  function readApiResponse(response) {
    if (response.status === 401) {
      window.location.href = '/login.html';
      return null;
    }

    return response.json().then(data => {
      if (!response.ok) {
        throw new Error(data.error || 'The request could not be completed.');
      }
      return data;
    });
  }

  function showFormError(errorText) {
    if (formMessage) {
      formMessage.textContent = errorText;
    }
  }

  // Read the property form into a plain object for the JSON API.
  function getFormValues(form) {
    const values = {};
    new FormData(form).forEach((value, name) => {
      values[name] = value;
    });
    return values;
  }

  // Browser validation handles required fields; this adds a clear financial check.
  function financialValuesAreValid(form) {
    const financialInputs = form.querySelectorAll('input[type="number"]');
    for (const input of financialInputs) {
      const value = Number(input.value);
      if (input.value === '' || !Number.isFinite(value) || value < 0) {
        showFormError('Financial values must be valid numbers that are zero or greater.');
        input.focus();
        return false;
      }
    }
    return true;
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2
    }).format(Number(value));
  }

  function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    return element;
  }

  function createPropertyDetail(label, value) {
    const detail = document.createElement('div');
    detail.appendChild(createTextElement('dt', '', label));
    detail.appendChild(createTextElement('dd', '', value));
    return detail;
  }

  // Build each card with textContent so database text is never treated as HTML.
  function createPropertyCard(property) {
    const card = document.createElement('article');
    card.className = 'property-card';

    const heading = document.createElement('div');
    heading.className = 'property-card-heading';
    heading.appendChild(createTextElement('h2', '', property.property_name));
    const statusClass = property.occupancy_status === 'Occupied'
      ? 'status-occupied'
      : property.occupancy_status === 'Vacant' ? 'status-vacant' : 'status-renovation';
    heading.appendChild(createTextElement('span', `property-status ${statusClass}`, property.occupancy_status));
    card.appendChild(heading);
    card.appendChild(createTextElement('p', 'property-address', property.address));
    card.appendChild(createTextElement('p', 'property-type', property.property_type));

    const details = document.createElement('dl');
    details.className = 'property-card-details';
    details.appendChild(createPropertyDetail('Purchase price', formatCurrency(property.purchase_price)));
    details.appendChild(createPropertyDetail('Current value', formatCurrency(property.current_value)));
    details.appendChild(createPropertyDetail('Monthly rent', formatCurrency(property.monthly_rent)));
    details.appendChild(createPropertyDetail('Monthly expenses', formatCurrency(property.monthly_expenses)));
    card.appendChild(details);

    const actions = document.createElement('div');
    actions.className = 'property-card-actions';
    const editLink = createTextElement('a', 'property-edit-link', 'Edit');
    editLink.href = `/properties/edit?id=${property.id}`;
    actions.appendChild(editLink);

    const deleteButton = createTextElement('button', 'property-delete-button', 'Delete');
    deleteButton.type = 'button';
    deleteButton.addEventListener('click', () => deleteProperty(property.id, property.property_name));
    actions.appendChild(deleteButton);
    card.appendChild(actions);
    return card;
  }

  // Apply search, filters and sorting to a copy of the saved property array.
  function displayFilteredProperties() {
    const list = document.querySelector('[data-property-list]');
    const emptyState = document.querySelector('[data-property-empty]');
    const noResults = document.querySelector('[data-property-no-results]');
    const count = document.querySelector('[data-property-count]');
    const search = document.querySelector('[data-property-search]').value;
    const type = document.querySelector('[data-type-filter]').value;
    const occupancy = document.querySelector('[data-occupancy-filter]').value;
    const sort = document.querySelector('[data-property-sort]').value;
    const properties = window.EstateTrackPropertyTools.filterAndSort(
      allProperties, search, type, occupancy, sort
    );

    list.replaceChildren();
    count.textContent = `${properties.length} ${properties.length === 1 ? 'property' : 'properties'} shown`;

    if (allProperties.length === 0) {
      emptyState.hidden = false;
      noResults.hidden = true;
      return;
    }

    emptyState.hidden = true;
    noResults.hidden = properties.length > 0;
    properties.forEach(property => {
      list.appendChild(createPropertyCard(property));
    });
  }

  function loadProperties() {
    const loading = document.querySelector('[data-property-loading]');

    fetch('/api/properties', { cache: 'no-store' })
      .then(readApiResponse)
      .then(properties => {
        if (!properties) return;
        loading.hidden = true;
        allProperties = properties;
        displayFilteredProperties();
      })
      .catch(error => {
        loading.hidden = true;
        message.textContent = error.message;
        message.classList.add('property-message-error');
      });
  }

  function deleteProperty(propertyId, propertyName) {
    const confirmed = window.confirm(`Delete ${propertyName}? This action cannot be undone.`);
    if (!confirmed) return;

    fetch(`/api/properties/${propertyId}`, { method: 'DELETE' })
      .then(readApiResponse)
      .then(result => {
        if (!result) return;
        message.textContent = 'Property deleted successfully.';
        message.classList.remove('property-message-error');
        message.classList.add('property-message-success');
        loadProperties();
      })
      .catch(error => {
        message.textContent = error.message;
        message.classList.add('property-message-error');
      });
  }

  function prepareAddForm() {
    const form = document.querySelector('[data-property-form]');
    form.addEventListener('submit', event => {
      event.preventDefault();
      showFormError('');
      if (!form.reportValidity() || !financialValuesAreValid(form)) return;

      fetch('/api/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(getFormValues(form))
      })
        .then(readApiResponse)
        .then(result => {
          if (result) window.location.href = '/properties?success=created';
        })
        .catch(error => showFormError(error.message));
    });
  }

  function prepareEditForm() {
    const form = document.querySelector('[data-property-form]');
    const propertyId = new URLSearchParams(window.location.search).get('id');
    if (!propertyId || !/^\d+$/.test(propertyId)) {
      showFormError('A valid property ID is required.');
      return;
    }

    fetch(`/api/properties/${propertyId}`, { cache: 'no-store' })
      .then(readApiResponse)
      .then(property => {
        if (!property) return;
        const fields = ['property_name', 'address', 'property_type', 'purchase_price',
          'current_value', 'monthly_rent', 'monthly_expenses', 'occupancy_status'];
        fields.forEach(field => {
          form.elements[field].value = property[field];
        });
        form.hidden = false;
      })
      .catch(error => showFormError(error.message));

    form.addEventListener('submit', event => {
      event.preventDefault();
      showFormError('');
      if (!form.reportValidity() || !financialValuesAreValid(form)) return;

      fetch(`/api/properties/${propertyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(getFormValues(form))
      })
        .then(readApiResponse)
        .then(result => {
          if (result) window.location.href = '/properties?success=updated';
        })
        .catch(error => showFormError(error.message));
    });
  }

  if (pageType === 'list') {
    const successCode = new URLSearchParams(window.location.search).get('success');
    const successMessages = {
      created: 'Property added successfully.',
      updated: 'Property updated successfully.'
    };
    if (successMessages[successCode]) {
      message.textContent = successMessages[successCode];
      message.classList.add('property-message-success');
    }

    const searchInput = document.querySelector('[data-property-search]');
    const typeFilter = document.querySelector('[data-type-filter]');
    const occupancyFilter = document.querySelector('[data-occupancy-filter]');
    const sortSelect = document.querySelector('[data-property-sort]');
    const clearButton = document.querySelector('[data-clear-filters]');

    searchInput.addEventListener('input', displayFilteredProperties);
    typeFilter.addEventListener('change', displayFilteredProperties);
    occupancyFilter.addEventListener('change', displayFilteredProperties);
    sortSelect.addEventListener('change', displayFilteredProperties);
    clearButton.addEventListener('click', () => {
      searchInput.value = '';
      typeFilter.value = '';
      occupancyFilter.value = '';
      sortSelect.value = 'default';
      displayFilteredProperties();
    });
    loadProperties();
  } else if (pageType === 'add') {
    prepareAddForm();
  } else if (pageType === 'edit') {
    prepareEditForm();
  }
});
