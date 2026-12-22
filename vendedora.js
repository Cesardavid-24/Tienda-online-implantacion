(function () {
    const sidebarViewButtons = document.querySelectorAll('.sidebar-link[data-view]');
    const sellerViews = document.querySelectorAll('.seller-view');

    // Elementos de Consultar stock y Modal de edición
    const stockTableBody = document.querySelector('.seller-table--stock tbody');
    const stockSearchInput = document.getElementById('stockSearchInput');
    const stockColorFilter = document.getElementById('stockColorFilter');

    const modalOverlay = document.getElementById('editGarmentModal');
    const modalCloseBtn = modalOverlay ? modalOverlay.querySelector('.edit-modal__close') : null;
    const modalCancelBtn = modalOverlay ? modalOverlay.querySelector('.btn-modal-cancel') : null;
    const modalForm = modalOverlay ? modalOverlay.querySelector('.edit-modal__body') : null;
    const modalPhoto = modalOverlay ? modalOverlay.querySelector('.edit-modal__photo') : null;
    const modalRefBadge = modalOverlay ? modalOverlay.querySelector('.edit-modal__ref-badge') : null;
    const modalBsItems = modalOverlay ? modalOverlay.querySelectorAll('.edit-bs-item') : [];

    const nameInput = document.getElementById('edit-garment-name');
    const stockInput = document.getElementById('edit-garment-stock');
    const statusSelect = document.getElementById('edit-garment-status');
    const retailInput = document.getElementById('edit-price-retail');
    const wholesaleInput = document.getElementById('edit-price-wholesale');

    const DEFAULT_BS_RATE = 50;
    const STATUS_MAP = {
        disponible: { label: 'Disponible', pillClass: 'status-pill--ok' },
        'bajo-stock': { label: 'Bajo stock', pillClass: 'status-pill--warn' },
        agotado: { label: 'Agotado', pillClass: 'status-pill--danger' },
    };

    let activeRow = null;
    let lastTriggerBtn = null;

    // =========================================================
    // 1. NAVEGACIÓN DEL MENÚ LATERAL
    // =========================================================
    function activateView(viewId) {
        if (!viewId) return;

        sidebarViewButtons.forEach((btn) => {
            const isActive = btn.dataset.view === viewId;
            btn.classList.toggle('sidebar-link--active', isActive);
            if (isActive) {
                btn.setAttribute('aria-current', 'page');
            } else {
                btn.removeAttribute('aria-current');
            }
        });

        sellerViews.forEach((section) => {
            const isTarget = section.id === `view-${viewId}`;
            section.classList.toggle('view--active', isTarget);
        });

        if (isModalOpen()) {
            closeEditModal();
        }
    }

    sidebarViewButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            activateView(btn.dataset.view);
        });
    });

    // =========================================================
    // 2. MODAL CENTRADO DE EDICIÓN DE PRENDA
    // =========================================================
    function isModalOpen() {
        return Boolean(modalOverlay && modalOverlay.classList.contains('edit-modal-overlay--open'));
    }

    function parsePriceNumber(rawText, fallback) {
        if (!rawText) return fallback;
        const cleaned = rawText.replace(/[^\d.,]/g, '').replace(',', '.');
        const parsed = Number(cleaned);
        return Number.isFinite(parsed) ? parsed : fallback;
    }

    function parsePricesFromCell(cellText) {
        const parts = String(cellText || '').split('/');
        const retail = parsePriceNumber(parts[0], 15);
        const wholesale = parsePriceNumber(parts[1], 11.5);
        return { retail, wholesale };
    }

    function formatPriceForTable(value) {
        const num = Math.max(0, Number(value) || 0);
        if (Number.isInteger(num)) {
            return `$${num}`;
        }
        return `$${num.toFixed(2).replace('.', ',')}`;
    }

    function formatUsdFull(value) {
        const num = Math.max(0, Number(value) || 0);
        return `$${num.toFixed(2).replace('.', ',')}`;
    }

    function formatBs(usdValue) {
        const bsValue = Math.max(0, Number(usdValue) || 0) * DEFAULT_BS_RATE;
        return `Bs. ${bsValue.toLocaleString('es-VE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;
    }

    function updateBsReferencePreview() {
        if (!modalBsItems || modalBsItems.length < 2) return;

        const retailVal = retailInput ? Number(retailInput.value) || 0 : 15;
        const wholesaleVal = wholesaleInput ? Number(wholesaleInput.value) || 0 : 11.5;

        const retailLabel = modalBsItems[0].querySelector('.edit-bs-item__label');
        const retailBs = modalBsItems[0].querySelector('.edit-bs-item__value');
        if (retailLabel) retailLabel.textContent = `Detal (${formatUsdFull(retailVal)})`;
        if (retailBs) retailBs.textContent = formatBs(retailVal);

        const wholesaleLabel = modalBsItems[1].querySelector('.edit-bs-item__label');
        const wholesaleBs = modalBsItems[1].querySelector('.edit-bs-item__value');
        if (wholesaleLabel) wholesaleLabel.textContent = `Mayor (${formatUsdFull(wholesaleVal)})`;
        if (wholesaleBs) wholesaleBs.textContent = formatBs(wholesaleVal);
    }

    function detectStatusKey(statusPill) {
        if (!statusPill) return 'disponible';
        if (statusPill.classList.contains('status-pill--danger')) return 'agotado';
        if (statusPill.classList.contains('status-pill--warn')) return 'bajo-stock';
        const text = statusPill.textContent.trim().toLowerCase();
        if (text.includes('agot')) return 'agotado';
        if (text.includes('bajo')) return 'bajo-stock';
        return 'disponible';
    }

    function extractRefFromMeta(metaText) {
        const match = String(metaText || '').match(/Ref\.\s*\d+/i);
        return match ? match[0] : 'Ref.';
    }

    function openEditModal(row, triggerBtn) {
        if (!modalOverlay || !row) return;

        activeRow = row;
        lastTriggerBtn = triggerBtn || null;

        const thumbEl = row.querySelector('.stock-table-thumb');
        const nameEl = row.querySelector('.client-cell__name');
        const metaEl = row.querySelector('.client-cell__meta');
        const stockCell = row.cells[3];
        const pricesCell = row.cells[4];
        const statusPill = row.querySelector('.status-pill');

        const garmentName = nameEl ? nameEl.textContent.trim() : '';
        const metaText = metaEl ? metaEl.textContent.trim() : '';
        const stockValue = Math.max(0, parseInt(stockCell ? stockCell.textContent : '0', 10) || 0);
        const { retail, wholesale } = parsePricesFromCell(pricesCell ? pricesCell.textContent : '');
        const statusKey = detectStatusKey(statusPill);

        if (modalPhoto && thumbEl) {
            modalPhoto.src = thumbEl.getAttribute('src') || '';
            modalPhoto.alt = garmentName || thumbEl.getAttribute('alt') || 'Prenda';
        }
        if (modalRefBadge) {
            modalRefBadge.textContent = extractRefFromMeta(metaText);
        }
        if (nameInput) {
            nameInput.value = garmentName;
        }
        if (stockInput) {
            stockInput.value = String(stockValue);
        }
        if (retailInput) {
            retailInput.value = retail.toFixed(2);
        }
        if (wholesaleInput) {
            wholesaleInput.value = wholesale.toFixed(2);
        }
        if (statusSelect) {
            statusSelect.value = statusKey;
        }

        updateBsReferencePreview();

        modalOverlay.classList.add('edit-modal-overlay--open');
        modalOverlay.setAttribute('data-open', 'true');
        modalOverlay.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        if (nameInput) {
            nameInput.focus();
            nameInput.select();
        }
    }

    function closeEditModal() {
        if (!modalOverlay) return;

        modalOverlay.classList.remove('edit-modal-overlay--open');
        modalOverlay.setAttribute('data-open', 'false');
        modalOverlay.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';

        if (lastTriggerBtn && typeof lastTriggerBtn.focus === 'function') {
            lastTriggerBtn.focus();
        }
        activeRow = null;
        lastTriggerBtn = null;
    }

    if (stockTableBody) {
        stockTableBody.addEventListener('click', (event) => {
            const editBtn = event.target.closest('button[data-open-modal="editGarmentModal"]');
            if (!editBtn) return;

            const row = editBtn.closest('tr');
            if (row) {
                openEditModal(row, editBtn);
            }
        });
    }

    if (stockInput && statusSelect) {
        stockInput.addEventListener('input', () => {
            const stockVal = Math.max(0, parseInt(stockInput.value, 10) || 0);
            if (stockVal === 0) {
                statusSelect.value = 'agotado';
            } else if (stockVal <= 3) {
                statusSelect.value = 'bajo-stock';
            } else {
                statusSelect.value = 'disponible';
            }
        });
    }

    if (retailInput) {
        retailInput.addEventListener('input', updateBsReferencePreview);
    }

    if (wholesaleInput) {
        wholesaleInput.addEventListener('input', updateBsReferencePreview);
    }

    if (modalCloseBtn) {
        modalCloseBtn.addEventListener('click', closeEditModal);
    }

    if (modalCancelBtn) {
        modalCancelBtn.addEventListener('click', closeEditModal);
    }

    if (modalOverlay) {
        modalOverlay.addEventListener('click', (event) => {
            if (event.target === modalOverlay) {
                closeEditModal();
            }
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isModalOpen()) {
            closeEditModal();
        }
    });

    if (modalForm) {
        modalForm.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!activeRow) {
                closeEditModal();
                return;
            }

            const updatedName = nameInput ? nameInput.value.trim() : '';
            const updatedStock = Math.max(0, parseInt(stockInput ? stockInput.value : '0', 10) || 0);
            const updatedRetail = Math.max(0, Number(retailInput ? retailInput.value : 15) || 0);
            const updatedWholesale = Math.max(0, Number(wholesaleInput ? wholesaleInput.value : 11.5) || 0);
            const updatedStatusKey = statusSelect && STATUS_MAP[statusSelect.value]
                ? statusSelect.value
                : 'disponible';

            const nameEl = activeRow.querySelector('.client-cell__name');
            const thumbEl = activeRow.querySelector('.stock-table-thumb');
            const stockCell = activeRow.cells[3];
            const pricesCell = activeRow.cells[4];
            const statusPill = activeRow.querySelector('.status-pill');

            if (nameEl && updatedName) {
                nameEl.textContent = updatedName;
            }
            if (thumbEl && updatedName) {
                thumbEl.alt = updatedName;
            }
            if (stockCell) {
                const strong = stockCell.querySelector('strong') || document.createElement('strong');
                strong.textContent = `${updatedStock} ${updatedStock === 1 ? 'ud' : 'uds'}`;
                if (!strong.parentNode) {
                    stockCell.textContent = '';
                    stockCell.appendChild(strong);
                }
            }
            if (pricesCell) {
                pricesCell.textContent = `${formatPriceForTable(updatedRetail)} / ${formatPriceForTable(updatedWholesale)}`;
            }
            if (statusPill) {
                const statusInfo = STATUS_MAP[updatedStatusKey];
                statusPill.classList.remove('status-pill--ok', 'status-pill--warn', 'status-pill--danger');
                statusPill.classList.add(statusInfo.pillClass);
                statusPill.textContent = statusInfo.label;
            }

            closeEditModal();
        });
    }

    // =========================================================
    // 3. FILTRO VISUAL EN TABLA DE CONSULTAR STOCK
    // =========================================================
    function normalizeText(value) {
        return String(value || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    function filterStockRows() {
        if (!stockTableBody) return;
        const query = normalizeText(stockSearchInput ? stockSearchInput.value.trim() : '');
        const selectedColor = normalizeText(stockColorFilter ? stockColorFilter.value : '').replace(/-/g, ' ');

        const rows = stockTableBody.querySelectorAll('tr');
        rows.forEach((row) => {
            const productText = normalizeText(row.cells[0] ? row.cells[0].textContent : '');
            const colorDots = Array.from(row.querySelectorAll('.color-dot'));
            const colorNames = colorDots.map((dot) => normalizeText(dot.getAttribute('title')));

            const matchesQuery = !query || productText.includes(query);
            const matchesColor = !selectedColor || colorNames.some((c) => c.includes(selectedColor));

            row.hidden = !(matchesQuery && matchesColor);
        });
    }

    if (stockSearchInput) {
        stockSearchInput.addEventListener('input', filterStockRows);
    }

    if (stockColorFilter) {
        stockColorFilter.addEventListener('change', filterStockRows);
    }
})();
