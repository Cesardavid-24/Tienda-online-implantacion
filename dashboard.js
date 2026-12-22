(function () {
  const priceSwitch = document.querySelector('.price-switch');
  const modeSwitch = document.getElementById('purchaseModeSwitch');
  const retailBtn = document.querySelector('.price-pill[data-mode="retail"]');
  const wholesaleBtn = document.querySelector('.price-pill[data-mode="wholesale"]');
  const productCards = document.querySelectorAll('.product-card');

  // Referencias del indicador de tasa BCV del día
  const bcvWidget = document.getElementById('bcvRateWidget');
  const bcvValueEl = document.getElementById('bcvRateValue');
  const bcvDateEl = document.getElementById('bcvRateDate');
  const bcvEquivEl = document.getElementById('bcvRateEquiv');
  const bcvRefreshBtn = document.getElementById('bcvRefreshBtn');

  const BCV_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
  const BCV_CACHE_KEY = 'bodyloveu_bcv_rate';
  const RETAIL_USD = 15;
  const WHOLESALE_USD = 11.5;

  let currentGlobalMode = 'retail';
  let currentBcvRate = null;

  function formatBs(amount) {
    return `Bs. ${Number(amount).toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function formatBcvDate(rawDate) {
    if (!rawDate) return 'Actualizado hoy';
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return String(rawDate);
    return `Actualizado: ${parsed.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })}`;
  }

  function updateBcvEquivalent() {
    if (!bcvEquivEl) return;
    if (!currentBcvRate || Number.isNaN(currentBcvRate)) {
      bcvEquivEl.textContent = 'por $1 USD';
      return;
    }

    const isWholesale = currentGlobalMode === 'wholesale';
    const usdPrice = isWholesale ? WHOLESALE_USD : RETAIL_USD;
    const modeLabel = isWholesale ? 'Mayor' : 'Detal';
    bcvEquivEl.textContent = `${modeLabel}: ${formatBs(usdPrice * currentBcvRate)}`;
  }

  function applyBcvRate(rate, dateValue, state = 'ready', customDateText = '') {
    if (!bcvWidget || !bcvValueEl || !bcvDateEl) return;
    currentBcvRate = rate;
    bcvWidget.dataset.state = state;
    bcvValueEl.textContent = rate ? formatBs(rate) : 'No disponible';
    bcvDateEl.textContent = customDateText || formatBcvDate(dateValue);
    updateBcvEquivalent();
  }

  async function fetchBcvRate() {
    if (!bcvWidget || !bcvValueEl || !bcvDateEl) return;

    bcvWidget.dataset.state = 'loading';
    bcvDateEl.textContent = 'Consultando API...';

    try {
      const response = await fetch(BCV_API_URL, {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const rate = Number(
        data.promedio ?? data.venta ?? data.compra ?? data.valor ?? data.tasa
      );

      if (!rate || Number.isNaN(rate)) {
        throw new Error('Formato de tasa inválido');
      }

      const updatedAt = data.fechaActualizacion || data.fecha || new Date().toISOString();
      localStorage.setItem(
        BCV_CACHE_KEY,
        JSON.stringify({ rate, updatedAt })
      );

      applyBcvRate(rate, updatedAt, 'ready');
    } catch {
      // Fallback a la última tasa guardada en caché si existe
      try {
        const cached = JSON.parse(localStorage.getItem(BCV_CACHE_KEY) || 'null');
        if (cached && Number(cached.rate) > 0) {
          applyBcvRate(
            Number(cached.rate),
            cached.updatedAt,
            'ready',
            `${formatBcvDate(cached.updatedAt)} (última guardada)`
          );
          return;
        }
      } catch {
        // Ignorar errores de caché
      }

      applyBcvRate(null, null, 'error', 'Sin conexión con la API · Reintenta');
    }
  }

  /**
   * Resalta el precio al mayor o al detal dentro de una tarjeta según su cantidad y el switch global.
   * Si la tarjeta tiene 3 o más prendas, selecciona automáticamente precio al mayor.
   * @param {Element} card
   */
  function updateCardPrice(card) {
    const qtyEl = card.querySelector('.qty-counter__value');
    const retailEl = card.querySelector('.price-retail');
    const wholesaleEl = card.querySelector('.price-wholesale');
    const qty = qtyEl ? Number(qtyEl.textContent) || 0 : 0;

    const useWholesale = qty >= 3 || currentGlobalMode === 'wholesale';

    if (retailEl) {
      retailEl.classList.toggle('price-value--active', !useWholesale);
    }
    if (wholesaleEl) {
      wholesaleEl.classList.toggle('price-value--active', useWholesale);
    }
  }

  /**
   * Actualiza el switch global de modalidad de compra y sincroniza todas las tarjetas.
   * @param {'retail' | 'wholesale'} mode
   */
  function setPurchaseMode(mode) {
    currentGlobalMode = mode === 'wholesale' ? 'wholesale' : 'retail';
    const isWholesale = currentGlobalMode === 'wholesale';

    if (priceSwitch) {
      priceSwitch.dataset.active = currentGlobalMode;
    }

    if (modeSwitch) {
      modeSwitch.setAttribute('aria-checked', String(isWholesale));
    }

    if (retailBtn) {
      retailBtn.classList.toggle('price-pill--active', !isWholesale);
      retailBtn.setAttribute('aria-pressed', String(!isWholesale));
    }

    if (wholesaleBtn) {
      wholesaleBtn.classList.toggle('price-pill--active', isWholesale);
      wholesaleBtn.setAttribute('aria-pressed', String(isWholesale));
    }

    productCards.forEach(updateCardPrice);
    updateBcvEquivalent();
  }

  productCards.forEach((card) => {
    const decreaseBtn = card.querySelector('.qty-counter__btn[data-action="decrease"]');
    const increaseBtn = card.querySelector('.qty-counter__btn[data-action="increase"]');
    const valueEl = card.querySelector('.qty-counter__value');

    if (!decreaseBtn || !increaseBtn || !valueEl) return;

    function setQuantity(nextQty) {
      const qty = Math.max(0, nextQty);
      valueEl.textContent = String(qty);
      decreaseBtn.setAttribute('aria-disabled', String(qty === 0));
      updateCardPrice(card);
    }

    decreaseBtn.addEventListener('click', () => {
      const currentQty = Number(valueEl.textContent) || 0;
      if (currentQty <= 0) return;
      setQuantity(currentQty - 1);
    });

    increaseBtn.addEventListener('click', () => {
      const currentQty = Number(valueEl.textContent) || 0;
      setQuantity(currentQty + 1);
    });

    setQuantity(0);
  });

  if (modeSwitch) {
    modeSwitch.addEventListener('click', () => {
      const isCurrentlyWholesale = modeSwitch.getAttribute('aria-checked') === 'true';
      setPurchaseMode(isCurrentlyWholesale ? 'retail' : 'wholesale');
    });
  }

  if (retailBtn) {
    retailBtn.addEventListener('click', () => setPurchaseMode('retail'));
  }

  if (wholesaleBtn) {
    wholesaleBtn.addEventListener('click', () => setPurchaseMode('wholesale'));
  }

  if (bcvRefreshBtn) {
    bcvRefreshBtn.addEventListener('click', fetchBcvRate);
  }

  // Estado inicial: Detal activo y consulta a la API de la tasa BCV
  setPurchaseMode('retail');
  fetchBcvRate();

  // Actualización periódica automática cada 30 minutos
  setInterval(fetchBcvRate, 30 * 60 * 1000);
})();
