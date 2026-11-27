// Display portfolio and property-level financial results.
document.addEventListener('DOMContentLoaded', () => {
  const loading = document.querySelector('[data-financial-loading]');
  const message = document.querySelector('[data-financial-message]');
  const emptyState = document.querySelector('[data-financial-empty]');
  const content = document.querySelector('[data-financial-content]');
  const performanceList = document.querySelector('[data-performance-list]');
  const financials = window.EstateTrackFinancials;

  function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    return element;
  }

  function createPerformanceRow(label, value, isNegative) {
    const row = document.createElement('div');
    row.appendChild(createTextElement('dt', '', label));
    const result = createTextElement('dd', isNegative ? 'financial-negative' : '', value);
    row.appendChild(result);
    return row;
  }

  // Database text is added with textContent, never as HTML.
  function createPerformanceCard(property) {
    const values = financials.calculateProperty(property);
    const card = document.createElement('article');
    card.className = 'performance-card';

    const heading = document.createElement('div');
    heading.className = 'performance-heading';
    const titleGroup = document.createElement('div');
    titleGroup.appendChild(createTextElement('h3', '', property.property_name));
    titleGroup.appendChild(createTextElement('p', '', property.address));
    heading.appendChild(titleGroup);
    heading.appendChild(createTextElement('span', 'property-status', property.occupancy_status));
    card.appendChild(heading);

    const details = document.createElement('dl');
    details.appendChild(createPerformanceRow('Purchase price', financials.formatCurrency(values.purchasePrice), false));
    details.appendChild(createPerformanceRow('Current value', financials.formatCurrency(values.currentValue), false));
    details.appendChild(createPerformanceRow('Monthly rent', financials.formatCurrency(values.monthlyRent), false));
    details.appendChild(createPerformanceRow('Monthly expenses', financials.formatCurrency(values.monthlyExpenses), false));
    details.appendChild(createPerformanceRow('Monthly cash flow', financials.formatCurrency(values.monthlyCashFlow), values.monthlyCashFlow < 0));
    details.appendChild(createPerformanceRow('Appreciation', financials.formatCurrency(values.appreciation), values.appreciation < 0));
    details.appendChild(createPerformanceRow('Appreciation rate', financials.formatPercentage(values.appreciationPercentage), values.appreciation < 0));
    card.appendChild(details);
    return card;
  }

  function displayTotals(totals) {
    const values = {
      totalProperties: String(totals.totalProperties),
      totalPurchasePrice: financials.formatCurrency(totals.totalPurchasePrice),
      currentValue: financials.formatCurrency(totals.currentValue),
      monthlyRent: financials.formatCurrency(totals.monthlyRent),
      monthlyExpenses: financials.formatCurrency(totals.monthlyExpenses),
      monthlyCashFlow: financials.formatCurrency(totals.monthlyCashFlow),
      annualCashFlow: financials.formatCurrency(totals.annualCashFlow),
      appreciation: financials.formatCurrency(totals.appreciation),
      appreciationPercentage: financials.formatPercentage(totals.appreciationPercentage),
      occupiedProperties: `${totals.occupiedProperties} of ${totals.totalProperties}`,
      occupancyRate: financials.formatPercentage(totals.occupancyRate)
    };

    document.querySelectorAll('[data-financial-field]').forEach(element => {
      const field = element.dataset.financialField;
      element.textContent = values[field];

      const negativeFields = ['monthlyCashFlow', 'annualCashFlow', 'appreciation', 'appreciationPercentage'];
      if (negativeFields.includes(field) && totals[field] < 0) {
        element.classList.add('financial-negative');
      }
    });
  }

  function currencyLabel(value) {
    return financials.formatCurrency(Number(value));
  }

  // Create three basic Chart.js visualizations from the current property list.
  function createCharts(properties) {
    const chartData = financials.buildChartData(properties);
    const sharedBarOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: context => `${context.dataset.label}: ${currencyLabel(context.raw)}`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: value => currencyLabel(value) }
        }
      }
    };

    new Chart(document.getElementById('income-expense-chart'), {
      type: 'bar',
      data: {
        labels: chartData.labels,
        datasets: [
          {
            label: 'Monthly rental income',
            data: chartData.monthlyRent,
            backgroundColor: '#16836d'
          },
          {
            label: 'Monthly expenses',
            data: chartData.monthlyExpenses,
            backgroundColor: '#64748b'
          }
        ]
      },
      options: sharedBarOptions
    });

    new Chart(document.getElementById('property-value-chart'), {
      type: 'bar',
      data: {
        labels: chartData.labels,
        datasets: [
          {
            label: 'Purchase price',
            data: chartData.purchasePrices,
            backgroundColor: '#64748b'
          },
          {
            label: 'Current value',
            data: chartData.currentValues,
            backgroundColor: '#14283f'
          }
        ]
      },
      options: sharedBarOptions
    });

    const occupancyColors = {
      Occupied: '#16836d',
      Vacant: '#d29a38',
      'Under Renovation': '#64748b'
    };

    new Chart(document.getElementById('occupancy-chart'), {
      type: 'doughnut',
      data: {
        labels: chartData.occupancyLabels,
        datasets: [{
          label: 'Properties',
          data: chartData.occupancyValues,
          backgroundColor: chartData.occupancyLabels.map(status => occupancyColors[status] || '#a8b3bf'),
          borderColor: '#ffffff',
          borderWidth: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' }
        }
      }
    });
  }

  fetch('/api/properties', { cache: 'no-store' })
    .then(response => {
      if (response.status === 401) {
        window.location.href = '/login.html';
        return null;
      }
      if (!response.ok) {
        throw new Error('Financial information could not be loaded.');
      }
      return response.json();
    })
    .then(properties => {
      if (!properties) return;
      loading.hidden = true;

      if (properties.length === 0) {
        emptyState.hidden = false;
        return;
      }

      const totals = financials.calculatePortfolio(properties);
      displayTotals(totals);
      createCharts(properties);
      performanceList.replaceChildren();
      properties.forEach(property => {
        performanceList.appendChild(createPerformanceCard(property));
      });
      content.hidden = false;
    })
    .catch(error => {
      loading.hidden = true;
      message.textContent = error.message;
    });
});
