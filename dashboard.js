(function () {
  const priceSwitch = document.querySelector('.price-switch');
  if (!priceSwitch) return;

  const pills = priceSwitch.querySelectorAll('.price-pill');
  const retailPrices = document.querySelectorAll('.price-retail');
  const wholesalePrices = document.querySelectorAll('.price-wholesale');

  function setPriceMode(mode) {
    const isWholesale = mode === 'wholesale';

    // Mueve el indicador deslizante del switch
    priceSwitch.dataset.active = isWholesale ? 'wholesale' : 'retail';

    // Actualiza el estado visual y accesible de los botones del switch
    pills.forEach((pill) => {
      const active = pill.dataset.mode === (isWholesale ? 'wholesale' : 'retail');
      pill.classList.toggle('price-pill--active', active);
      pill.setAttribute('aria-pressed', String(active));
    });

    // Resalta el precio correspondiente en todas las cards de prendas
    retailPrices.forEach((el) => {
      el.classList.toggle('price-value--active', !isWholesale);
    });

    wholesalePrices.forEach((el) => {
      el.classList.toggle('price-value--active', isWholesale);
    });
  }

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      setPriceMode(pill.dataset.mode);
    });
  });

  // Estado inicial: Detal activo
  setPriceMode('retail');
})();
