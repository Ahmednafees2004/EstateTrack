// Shared calculations used by the dashboard and Financials page.
(function () {
  function toNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function calculateProperty(property) {
    const purchasePrice = toNumber(property.purchase_price);
    const currentValue = toNumber(property.current_value);
    const monthlyRent = toNumber(property.monthly_rent);
    const monthlyExpenses = toNumber(property.monthly_expenses);
    const monthlyCashFlow = monthlyRent - monthlyExpenses;
    const appreciation = currentValue - purchasePrice;

    return {
      purchasePrice,
      currentValue,
      monthlyRent,
      monthlyExpenses,
      monthlyCashFlow,
      annualCashFlow: monthlyCashFlow * 12,
      appreciation,
      appreciationPercentage: purchasePrice > 0 ? (appreciation / purchasePrice) * 100 : null
    };
  }

  function calculatePortfolio(properties) {
    const totals = {
      totalProperties: properties.length,
      totalPurchasePrice: 0,
      currentValue: 0,
      monthlyRent: 0,
      monthlyExpenses: 0,
      monthlyCashFlow: 0,
      annualCashFlow: 0,
      appreciation: 0,
      appreciationPercentage: null,
      occupiedProperties: 0,
      occupancyRate: null
    };
    let occupiedProperties = 0;

    properties.forEach(property => {
      const values = calculateProperty(property);
      totals.totalPurchasePrice += values.purchasePrice;
      totals.currentValue += values.currentValue;
      totals.monthlyRent += values.monthlyRent;
      totals.monthlyExpenses += values.monthlyExpenses;
      if (property.occupancy_status === 'Occupied') {
        occupiedProperties += 1;
      }
    });

    totals.monthlyCashFlow = totals.monthlyRent - totals.monthlyExpenses;
    totals.annualCashFlow = totals.monthlyCashFlow * 12;
    totals.appreciation = totals.currentValue - totals.totalPurchasePrice;

    if (totals.totalPurchasePrice > 0) {
      totals.appreciationPercentage = (totals.appreciation / totals.totalPurchasePrice) * 100;
    }
    if (totals.totalProperties > 0) {
      totals.occupiedProperties = occupiedProperties;
      totals.occupancyRate = (occupiedProperties / totals.totalProperties) * 100;
    }

    return totals;
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  function formatPercentage(value) {
    return value === null ? 'N/A' : `${value.toFixed(2)}%`;
  }

  function buildChartData(properties) {
    const occupancyCounts = {};
    properties.forEach(property => {
      const status = property.occupancy_status;
      occupancyCounts[status] = (occupancyCounts[status] || 0) + 1;
    });

    return {
      labels: properties.map(property => property.property_name),
      monthlyRent: properties.map(property => toNumber(property.monthly_rent)),
      monthlyExpenses: properties.map(property => toNumber(property.monthly_expenses)),
      purchasePrices: properties.map(property => toNumber(property.purchase_price)),
      currentValues: properties.map(property => toNumber(property.current_value)),
      occupancyLabels: Object.keys(occupancyCounts),
      occupancyValues: Object.keys(occupancyCounts).map(status => occupancyCounts[status])
    };
  }

  window.EstateTrackFinancials = {
    calculateProperty,
    calculatePortfolio,
    formatCurrency,
    formatPercentage,
    buildChartData
  };
})();
