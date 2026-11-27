// Filter and sort a property array without changing the original API data.
(function () {
  function filterAndSort(properties, searchText, propertyType, occupancyStatus, sortOption) {
    const search = searchText.trim().toLowerCase();
    let results = properties.filter(property => {
      const matchesSearch = property.property_name.toLowerCase().includes(search) ||
        property.address.toLowerCase().includes(search);
      const matchesType = !propertyType || property.property_type === propertyType;
      const matchesOccupancy = !occupancyStatus || property.occupancy_status === occupancyStatus;
      return matchesSearch && matchesType && matchesOccupancy;
    });

    results = results.slice();
    if (sortOption === 'name') {
      results.sort((a, b) => a.property_name.localeCompare(b.property_name));
    } else if (sortOption === 'value-high') {
      results.sort((a, b) => Number(b.current_value) - Number(a.current_value));
    } else if (sortOption === 'value-low') {
      results.sort((a, b) => Number(a.current_value) - Number(b.current_value));
    } else if (sortOption === 'rent-high') {
      results.sort((a, b) => Number(b.monthly_rent) - Number(a.monthly_rent));
    } else if (sortOption === 'rent-low') {
      results.sort((a, b) => Number(a.monthly_rent) - Number(b.monthly_rent));
    }

    return results;
  }

  window.EstateTrackPropertyTools = { filterAndSort };
})();
