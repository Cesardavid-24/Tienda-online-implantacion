(function () {
    const modeSwitch = document.getElementById('purchaseModeSwitch');
    const retailBtn = document.querySelector('.price-pill[data-mode="retail"]');
    const wholesaleBtn = document.querySelector('.price-pill[data-mode="wholesale"]');
    const productCards = document.querySelectorAll('.product-card');

    let currentGlobalMode = 'retail';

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

    setPurchaseMode('retail');
})();