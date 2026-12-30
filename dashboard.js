(function () {
  const CART_STORAGE_KEY = 'bodyloveu_cart';
  const FAVORITES_STORAGE_KEY = 'bodyloveu_favorites';
  const BCV_RATE_STORAGE_KEY = 'bodyloveu_bcv_rate';
  const BCV_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
  const RETAIL_USD = 15;
  const WHOLESALE_USD = 11.5;

  const COLOR_PALETTE = [
    { name: 'Negro', hex: '#0B0B0C' },
    { name: 'Vino / Burgundy', hex: '#5C0609' },
    { name: 'Rojo', hex: '#B80F14' },
    { name: 'Blanco', hex: '#FFFFFF' },
    { name: 'Verde oscuro', hex: '#0C3B24' },
    { name: 'Azul rey', hex: '#0D18A6' },
    { name: 'Marrón oscuro', hex: '#33140E' },
    { name: 'Nude / Beige', hex: '#B5836B' },
  ];

  // Referencias del catálogo y switch global
  const priceSwitch = document.querySelector('.price-switch');
  const modeSwitch = document.getElementById('purchaseModeSwitch');
  const retailBtn = document.querySelector('.price-pill[data-mode="retail"]');
  const wholesaleBtn = document.querySelector('.price-pill[data-mode="wholesale"]');
  const productCards = document.querySelectorAll('.product-card');
  const floatingCartBadge =
    document.getElementById('floatingCartBadge') ||
    document.querySelector('.floating-cart__badge');

  // Referencias del indicador de tasa BCV del día
  const bcvWidget = document.getElementById('bcvRateWidget');
  const bcvValueEl = document.getElementById('bcvRateValue');
  const bcvDateEl = document.getElementById('bcvRateDate');
  const bcvEquivEl = document.getElementById('bcvRateEquiv');
  const bcvRefreshBtn = document.getElementById('bcvRefreshBtn');

  // Referencias de filtros laterales del catálogo
  const categoryFilterEl = document.getElementById('categoryFilter');
  const colorFilterEl = document.getElementById('colorFilter');
  const clearFiltersBtn = document.getElementById('clearCatalogFilters');
  const filterCountEl = document.getElementById('catalogFilterCount');
  const catalogEmptyStateEl = document.getElementById('catalogEmptyState');
  const catalogEmptyResetBtn = document.getElementById('catalogEmptyResetBtn');

  // Referencias del modal de detalle del producto
  const modalOverlay = document.getElementById('productModalOverlay');
  const modalCloseBtn = document.getElementById('productModalClose');
  const modalFavBtn = document.getElementById('productModalFavBtn');
  const modalImg = document.getElementById('productModalImg');
  const modalRef = document.getElementById('productModalRef');
  const modalCut = document.getElementById('productModalCut');
  const modalTitle = document.getElementById('productModalTitle');
  const modalDesc = document.getElementById('productModalDesc');
  const modalPriceRetailCard = document.getElementById('modalPriceRetailCard');
  const modalPriceWholesaleCard = document.getElementById('modalPriceWholesaleCard');
  const modalPriceRetailUsd = document.getElementById('modalPriceRetailUsd');
  const modalPriceWholesaleUsd = document.getElementById('modalPriceWholesaleUsd');
  const modalPriceRetailBs = document.getElementById('modalPriceRetailBs');
  const modalPriceWholesaleBs = document.getElementById('modalPriceWholesaleBs');
  const modalSelectedColorName = document.getElementById('modalSelectedColorName');
  const modalColorSwatches = document.getElementById('modalColorSwatches');
  const modalStockBadge = document.getElementById('modalStockBadge');
  const modalQtyDecrease = document.getElementById('modalQtyDecrease');
  const modalQtyValue = document.getElementById('modalQtyValue');
  const modalQtyIncrease = document.getElementById('modalQtyIncrease');
  const modalSubtotalValue = document.getElementById('modalSubtotalValue');
  const modalSubtotalBs = document.getElementById('modalSubtotalBs');
  const modalAddToCartBtn = document.getElementById('modalAddToCartBtn');
  const modalAddToCartLabel = document.getElementById('modalAddToCartLabel');
  const modalCartFeedback = document.getElementById('modalCartFeedback');
  const modalCartFeedbackText = document.getElementById('modalCartFeedbackText');

  let currentGlobalMode = 'retail';
  let currentBcvRate = null;
  let activeProduct = null;
  let modalSelectedColor = COLOR_PALETTE[0];
  let modalQty = 1;
  let modalPriceMode = 'retail';
  let modalUserPickedWholesale = false;
  let lastFocusedElement = null;

  function formatUsd(value) {
    return `$${Number(value).toFixed(2).replace('.', ',')}`;
  }

  function formatBsAmount(bsValue) {
    return `Bs. ${Number(bsValue).toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function formatBsFromUsd(usdValue, rate) {
    return formatBsAmount(usdValue * rate);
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

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  function getBcvRate() {
    if (Number.isFinite(currentBcvRate) && currentBcvRate > 0) {
      return currentBcvRate;
    }

    const sources = [
      window.BODYLOVEU_BCV_RATE,
      modalOverlay ? modalOverlay.dataset.bcvRate : null,
      document.body ? document.body.dataset.bcvRate : null,
    ];

    try {
      const storedRaw = localStorage.getItem(BCV_RATE_STORAGE_KEY);
      if (storedRaw) {
        const numeric = Number(storedRaw);
        if (Number.isFinite(numeric) && numeric > 0) {
          sources.push(numeric);
        } else {
          const parsedObj = JSON.parse(storedRaw);
          if (parsedObj && Number.isFinite(Number(parsedObj.rate))) {
            sources.push(Number(parsedObj.rate));
          }
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }

    for (const raw of sources) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
    return null;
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
    bcvEquivEl.textContent = `${modeLabel}: ${formatBsFromUsd(usdPrice, currentBcvRate)}`;
  }

  function applyBcvRate(rate, dateValue, state = 'ready', customDateText = '') {
    currentBcvRate = rate;
    if (rate && Number.isFinite(rate) && rate > 0) {
      window.BODYLOVEU_BCV_RATE = rate;
    }

    if (bcvWidget && bcvValueEl && bcvDateEl) {
      bcvWidget.dataset.state = state;
      bcvValueEl.textContent = rate ? formatBsAmount(rate) : 'No disponible';
      bcvDateEl.textContent = customDateText || formatBcvDate(dateValue);
    }

    updateBcvEquivalent();

    if (activeProduct && modalOverlay && modalOverlay.classList.contains('product-modal-overlay--visible')) {
      updateModalPricing();
    }
  }

  async function fetchBcvRate() {
    if (bcvWidget && bcvDateEl) {
      bcvWidget.dataset.state = 'loading';
      bcvDateEl.textContent = 'Consultando API...';
    }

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
      writeJsonStorage(BCV_RATE_STORAGE_KEY, { rate, updatedAt });
      applyBcvRate(rate, updatedAt, 'ready');
    } catch {
      const cached = readJsonStorage(BCV_RATE_STORAGE_KEY, null);
      if (cached && Number(cached.rate) > 0) {
        applyBcvRate(
          Number(cached.rate),
          cached.updatedAt,
          'ready',
          `${formatBcvDate(cached.updatedAt)} (última guardada)`
        );
        return;
      }

      applyBcvRate(null, null, 'error', 'Sin conexión con la API · Reintenta');
    }
  }

  function getCartItems() {
    const items = readJsonStorage(CART_STORAGE_KEY, []);
    return Array.isArray(items) ? items : [];
  }

  function updateCartBadge() {
    if (!floatingCartBadge) return;
    const cartItems = getCartItems();
    const totalUnits = cartItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    floatingCartBadge.textContent = String(totalUnits);
  }

  function getFavorites() {
    const favs = readJsonStorage(FAVORITES_STORAGE_KEY, []);
    return Array.isArray(favs) ? favs : [];
  }

  function isFavorite(productId) {
    return getFavorites().includes(productId);
  }

  function toggleFavorite(productId) {
    const favorites = getFavorites();
    const exists = favorites.includes(productId);
    const updated = exists
      ? favorites.filter((id) => id !== productId)
      : [...favorites, productId];
    writeJsonStorage(FAVORITES_STORAGE_KEY, updated);
    return !exists;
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
   * Actualiza el switch global de modalidad de compra y sincroniza todas las tarjetas y el modal.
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

    if (activeProduct && modalOverlay && modalOverlay.classList.contains('product-modal-overlay--visible')) {
      modalPriceMode = modalQty >= 3 || isWholesale ? 'wholesale' : 'retail';
      updateModalPricing();
    }
  }

  // =========================================================
  // LÓGICA DEL MODAL DE DETALLE DEL PRODUCTO
  // =========================================================
  function extractProductFromCard(card, index) {
    const imgEl = card.querySelector('.product-card__img');
    const badgeEl = card.querySelector('.product-badge');
    const titleEl = card.querySelector('.product-card__title');
    const cutEl = card.querySelector('.product-card__cut');
    const qtyEl = card.querySelector('.qty-counter__value');

    const ref = card.dataset.ref || (badgeEl ? badgeEl.textContent.trim() : `Ref. 00${index + 1}`);
    const id = card.dataset.productId || ref.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const name = titleEl ? titleEl.textContent.trim() : `Vestido 00${index + 1}`;
    const cut = cutEl ? cutEl.textContent.trim() : '';
    const image = imgEl ? imgEl.getAttribute('src') || '' : '';
    const description = imgEl ? imgEl.getAttribute('alt') || name : name;
    const priceRetail = Number(card.dataset.priceRetail) || RETAIL_USD;
    const priceWholesale = Number(card.dataset.priceWholesale) || WHOLESALE_USD;
    const stock = Math.max(1, Number(card.dataset.stock) || 12);
    const cardQty = qtyEl ? Number(qtyEl.textContent) || 0 : 0;

    return {
      id,
      ref,
      name,
      cut,
      image,
      description,
      priceRetail,
      priceWholesale,
      stock,
      cardQty,
    };
  }

  function updateModalFavoriteUI() {
    if (!modalFavBtn || !activeProduct) return;
    const active = isFavorite(activeProduct.id);
    modalFavBtn.classList.toggle('product-modal__fav-btn--active', active);
    modalFavBtn.setAttribute('aria-pressed', String(active));
    const label = active ? 'Quitar de favoritos' : 'Añadir a favoritos';
    modalFavBtn.setAttribute('aria-label', label);
    modalFavBtn.title = label;
  }

  function renderColorSwatches() {
    if (!modalColorSwatches) return;
    modalColorSwatches.innerHTML = '';

    COLOR_PALETTE.forEach((color) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch';
      btn.setAttribute('role', 'radio');
      const isSelected = modalSelectedColor.name === color.name;
      btn.setAttribute('aria-checked', String(isSelected));
      btn.setAttribute('aria-label', `Seleccionar color ${color.name}`);
      btn.title = color.name;
      if (isSelected) {
        btn.classList.add('color-swatch--active');
      }

      const dot = document.createElement('span');
      dot.className = 'color-swatch__dot';
      dot.style.setProperty('--swatch-color', color.hex);
      dot.setAttribute('aria-hidden', 'true');

      const nameSpan = document.createElement('span');
      nameSpan.className = 'color-swatch__name';
      nameSpan.textContent = color.name;

      btn.appendChild(dot);
      btn.appendChild(nameSpan);

      btn.addEventListener('click', () => {
        modalSelectedColor = color;
        if (modalSelectedColorName) {
          modalSelectedColorName.textContent = color.name;
        }
        hideModalFeedback();
        renderColorSwatches();
      });

      modalColorSwatches.appendChild(btn);
    });

    if (modalSelectedColorName) {
      modalSelectedColorName.textContent = modalSelectedColor.name;
    }
  }

  function updateModalPricing() {
    if (!activeProduct) return;

    const isWholesale = modalPriceMode === 'wholesale';
    const activeUnitPrice = isWholesale ? activeProduct.priceWholesale : activeProduct.priceRetail;
    const subtotalUsd = activeUnitPrice * modalQty;
    const bcvRate = getBcvRate();

    if (modalPriceRetailUsd) {
      modalPriceRetailUsd.textContent = formatUsd(activeProduct.priceRetail);
    }
    if (modalPriceWholesaleUsd) {
      modalPriceWholesaleUsd.textContent = formatUsd(activeProduct.priceWholesale);
    }

    if (modalPriceRetailCard) {
      modalPriceRetailCard.classList.toggle('modal-price-card--active', !isWholesale);
      modalPriceRetailCard.setAttribute('aria-pressed', String(!isWholesale));
    }
    if (modalPriceWholesaleCard) {
      modalPriceWholesaleCard.classList.toggle('modal-price-card--active', isWholesale);
      modalPriceWholesaleCard.setAttribute('aria-pressed', String(isWholesale));
    }

    if (modalSubtotalValue) {
      modalSubtotalValue.textContent = formatUsd(subtotalUsd);
    }

    if (modalAddToCartLabel) {
      modalAddToCartLabel.textContent = `Añadir al carrito · ${formatUsd(subtotalUsd)}`;
    }

    if (bcvRate) {
      if (modalPriceRetailBs) {
        modalPriceRetailBs.textContent = formatBsFromUsd(activeProduct.priceRetail, bcvRate);
        modalPriceRetailBs.hidden = false;
      }
      if (modalPriceWholesaleBs) {
        modalPriceWholesaleBs.textContent = formatBsFromUsd(activeProduct.priceWholesale, bcvRate);
        modalPriceWholesaleBs.hidden = false;
      }
      if (modalSubtotalBs) {
        modalSubtotalBs.textContent = formatBsFromUsd(subtotalUsd, bcvRate);
        modalSubtotalBs.hidden = false;
      }
    } else {
      if (modalPriceRetailBs) modalPriceRetailBs.hidden = true;
      if (modalPriceWholesaleBs) modalPriceWholesaleBs.hidden = true;
      if (modalSubtotalBs) modalSubtotalBs.hidden = true;
    }
  }

  function updateModalQuantityUI() {
    if (!activeProduct) return;

    modalQty = Math.min(Math.max(1, modalQty), activeProduct.stock);

    if (modalQtyValue) {
      modalQtyValue.textContent = String(modalQty);
    }
    if (modalQtyDecrease) {
      modalQtyDecrease.setAttribute('aria-disabled', String(modalQty <= 1));
    }
    if (modalQtyIncrease) {
      modalQtyIncrease.setAttribute('aria-disabled', String(modalQty >= activeProduct.stock));
    }

    if (modalStockBadge) {
      const stockLabel =
        activeProduct.stock === 1
          ? '1 disponible'
          : `${activeProduct.stock} disponibles`;
      modalStockBadge.textContent =
        modalQty >= activeProduct.stock
          ? `${stockLabel} (máximo alcanzado)`
          : stockLabel;
      modalStockBadge.classList.toggle('modal-stock-badge--low', activeProduct.stock <= 6);
    }

    if (modalQty >= 3) {
      modalPriceMode = 'wholesale';
    } else if (!modalUserPickedWholesale && currentGlobalMode === 'retail') {
      modalPriceMode = 'retail';
    }

    updateModalPricing();
  }

  function hideModalFeedback() {
    if (modalCartFeedback) {
      modalCartFeedback.classList.remove('product-modal__feedback--visible');
    }
  }

  function showModalFeedback(message) {
    if (!modalCartFeedback || !modalCartFeedbackText) return;
    modalCartFeedbackText.textContent = message;
    modalCartFeedback.classList.add('product-modal__feedback--visible');
  }

  function openProductModal(card, index) {
    if (!modalOverlay) return;

    lastFocusedElement = document.activeElement;
    activeProduct = extractProductFromCard(card, index);
    modalSelectedColor = COLOR_PALETTE[0];
    modalQty = Math.min(Math.max(1, activeProduct.cardQty || 1), activeProduct.stock);
    modalUserPickedWholesale = false;
    modalPriceMode = modalQty >= 3 || currentGlobalMode === 'wholesale' ? 'wholesale' : 'retail';

    if (modalImg) {
      modalImg.src = activeProduct.image;
      modalImg.alt = activeProduct.description;
    }
    if (modalRef) {
      modalRef.textContent = activeProduct.ref;
    }
    if (modalCut) {
      modalCut.textContent = activeProduct.cut;
    }
    if (modalTitle) {
      modalTitle.textContent = activeProduct.name;
    }
    if (modalDesc) {
      modalDesc.textContent = activeProduct.description;
    }

    hideModalFeedback();
    updateModalFavoriteUI();
    renderColorSwatches();
    updateModalQuantityUI();

    modalOverlay.classList.add('product-modal-overlay--visible');
    modalOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    if (modalCloseBtn) {
      modalCloseBtn.focus();
    }
  }

  function closeProductModal() {
    if (!modalOverlay) return;

    modalOverlay.classList.remove('product-modal-overlay--visible');
    modalOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
  }

  function addActiveProductToCart() {
    if (!activeProduct) return;

    const cartItems = getCartItems();
    const isWholesale = modalPriceMode === 'wholesale';
    const unitPrice = isWholesale ? activeProduct.priceWholesale : activeProduct.priceRetail;
    const modeLabel = isWholesale ? 'al mayor' : 'al detal';

    const existingIndex = cartItems.findIndex(
      (item) =>
        item.id === activeProduct.id &&
        item.colorName === modalSelectedColor.name &&
        item.size === 'Talla Única'
    );

    let addedQuantity = modalQty;

    if (existingIndex >= 0) {
      const existing = cartItems[existingIndex];
      const nextQty = Math.min(activeProduct.stock, (Number(existing.quantity) || 0) + modalQty);
      addedQuantity = nextQty - (Number(existing.quantity) || 0);
      existing.quantity = nextQty;
      existing.priceMode = nextQty >= 3 || isWholesale ? 'wholesale' : 'retail';
      existing.unitPrice =
        existing.priceMode === 'wholesale' ? activeProduct.priceWholesale : activeProduct.priceRetail;
    } else {
      cartItems.push({
        id: activeProduct.id,
        ref: activeProduct.ref,
        name: activeProduct.name,
        cut: activeProduct.cut,
        image: activeProduct.image,
        colorName: modalSelectedColor.name,
        colorHex: modalSelectedColor.hex,
        size: 'Talla Única',
        quantity: modalQty,
        priceMode: modalPriceMode,
        unitRetail: activeProduct.priceRetail,
        unitWholesale: activeProduct.priceWholesale,
        unitPrice,
      });
    }

    writeJsonStorage(CART_STORAGE_KEY, cartItems);
    updateCartBadge();

    if (addedQuantity <= 0) {
      showModalFeedback(
        `Ya tienes el máximo disponible (${activeProduct.stock} uds) de ${activeProduct.name} en ${modalSelectedColor.name}.`
      );
      return;
    }

    const unitText = addedQuantity === 1 ? 'unidad' : 'unidades';
    showModalFeedback(
      `Añadido: ${activeProduct.name} · ${modalSelectedColor.name} · Talla Única (${addedQuantity} ${unitText}, ${modeLabel}).`
    );
  }

  // Eventos en tarjetas del catálogo
  productCards.forEach((card, index) => {
    const decreaseBtn = card.querySelector('.qty-counter__btn[data-action="decrease"]');
    const increaseBtn = card.querySelector('.qty-counter__btn[data-action="increase"]');
    const valueEl = card.querySelector('.qty-counter__value');

    if (decreaseBtn && increaseBtn && valueEl) {
      function setQuantity(nextQty) {
        const maxStock = Math.max(1, Number(card.dataset.stock) || 99);
        const qty = Math.min(Math.max(0, nextQty), maxStock);
        valueEl.textContent = String(qty);
        decreaseBtn.setAttribute('aria-disabled', String(qty === 0));
        increaseBtn.setAttribute('aria-disabled', String(qty >= maxStock));
        updateCardPrice(card);
      }

      decreaseBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        const currentQty = Number(valueEl.textContent) || 0;
        if (currentQty <= 0) return;
        setQuantity(currentQty - 1);
      });

      increaseBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        const currentQty = Number(valueEl.textContent) || 0;
        setQuantity(currentQty + 1);
      });

      setQuantity(0);
    }

    card.addEventListener('click', (event) => {
      if (event.target.closest('.qty-counter')) return;
      openProductModal(card, index);
    });
  });

  // Eventos del modal
  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', closeProductModal);
  }

  if (modalOverlay) {
    modalOverlay.addEventListener('click', (event) => {
      if (event.target === modalOverlay) {
        closeProductModal();
      }
    });
  }

  if (modalFavBtn) {
    modalFavBtn.addEventListener('click', () => {
      if (!activeProduct) return;
      toggleFavorite(activeProduct.id);
      updateModalFavoriteUI();
    });
  }

  if (modalPriceRetailCard) {
    modalPriceRetailCard.addEventListener('click', () => {
      if (!activeProduct) return;
      modalUserPickedWholesale = false;
      if (modalQty >= 3) {
        modalQty = 1;
      }
      modalPriceMode = 'retail';
      hideModalFeedback();
      updateModalQuantityUI();
    });
  }

  if (modalPriceWholesaleCard) {
    modalPriceWholesaleCard.addEventListener('click', () => {
      if (!activeProduct) return;
      modalUserPickedWholesale = true;
      modalPriceMode = 'wholesale';
      hideModalFeedback();
      updateModalPricing();
    });
  }

  if (modalQtyDecrease) {
    modalQtyDecrease.addEventListener('click', () => {
      if (!activeProduct || modalQty <= 1) return;
      modalQty -= 1;
      hideModalFeedback();
      updateModalQuantityUI();
    });
  }

  if (modalQtyIncrease) {
    modalQtyIncrease.addEventListener('click', () => {
      if (!activeProduct || modalQty >= activeProduct.stock) return;
      modalQty += 1;
      hideModalFeedback();
      updateModalQuantityUI();
    });
  }

  if (modalAddToCartBtn) {
    modalAddToCartBtn.addEventListener('click', addActiveProductToCart);
  }

  document.addEventListener('keydown', (event) => {
    if (
      event.key === 'Escape' &&
      modalOverlay &&
      modalOverlay.classList.contains('product-modal-overlay--visible')
    ) {
      closeProductModal();
    }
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

  // Filtrado de prendas por categoría y color
  function applyCatalogFilters() {
    const selectedCategory = categoryFilterEl ? categoryFilterEl.value : 'all';
    const selectedColor = colorFilterEl ? colorFilterEl.value : 'all';
    let visibleCount = 0;

    productCards.forEach((card) => {
      const cardCategory = (card.dataset.category || '').toLowerCase();
      const cardColors = (card.dataset.colors || '')
        .toLowerCase()
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      const matchesCategory = selectedCategory === 'all' || cardCategory === selectedCategory;
      const matchesColor = selectedColor === 'all' || cardColors.includes(selectedColor);
      const isVisible = matchesCategory && matchesColor;

      card.hidden = !isVisible;
      if (isVisible) {
        visibleCount += 1;
      }
    });

    if (filterCountEl) {
      filterCountEl.textContent = `${visibleCount} ${visibleCount === 1 ? 'prenda' : 'prendas'}`;
    }

    const hasActiveFilter = selectedCategory !== 'all' || selectedColor !== 'all';
    if (clearFiltersBtn) {
      clearFiltersBtn.hidden = !hasActiveFilter;
    }

    if (catalogEmptyStateEl) {
      catalogEmptyStateEl.hidden = visibleCount > 0;
    }
  }

  function resetCatalogFilters() {
    if (categoryFilterEl) categoryFilterEl.value = 'all';
    if (colorFilterEl) colorFilterEl.value = 'all';
    applyCatalogFilters();
  }

  if (categoryFilterEl) {
    categoryFilterEl.addEventListener('change', applyCatalogFilters);
  }

  if (colorFilterEl) {
    colorFilterEl.addEventListener('change', applyCatalogFilters);
  }

  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', resetCatalogFilters);
  }

  if (catalogEmptyResetBtn) {
    catalogEmptyResetBtn.addEventListener('click', resetCatalogFilters);
  }

  // Estado inicial: Detal activo, badge del carrito, filtros y consulta a la API de tasa BCV
  setPurchaseMode('retail');
  updateCartBadge();
  applyCatalogFilters();
  fetchBcvRate();

  // Actualización periódica automática cada 30 minutos
  setInterval(fetchBcvRate, 30 * 60 * 1000);
})();
