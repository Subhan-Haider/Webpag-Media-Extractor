// popup.js - Interactive Controller for HiddenMedia X-Ray Extension Popup

document.addEventListener('DOMContentLoaded', async () => {
  let allMedia = [];
  let currentFilter = 'hidden';
  let searchQuery = '';
  let currentSort = 'default';
  let activeTabId = null;
  let isXRayActive = false;
  let activeLightboxItem = null;

  // DOM Elements
  const tabDomainText = document.getElementById('tabDomainText');
  const xrayToggle = document.getElementById('xrayToggle');
  const mediaContainer = document.getElementById('mediaContainer');
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const sortSelect = document.getElementById('sortSelect');
  const btnRescan = document.getElementById('btnRescan');
  const btnDownloadAll = document.getElementById('btnDownloadAll');
  const filterChips = document.getElementById('filterChips');
  const footerCountText = document.getElementById('footerCountText');
  const toastMessage = document.getElementById('toastMessage');
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');

  const chipCountHidden = document.getElementById('chipCountHidden');
  const chipCountAll = document.getElementById('chipCountAll');
  const chipCountImages = document.getElementById('chipCountImages');
  const chipCountVideos = document.getElementById('chipCountVideos');
  const chipCountBg = document.getElementById('chipCountBg');
  const chipCountBlurred = document.getElementById('chipCountBlurred');

  // Lightbox Elements
  const lightboxModal = document.getElementById('lightboxModal');
  const lightboxBackdrop = document.getElementById('lightboxBackdrop');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxBody = document.getElementById('lightboxBody');
  const lightboxMeta = document.getElementById('lightboxMeta');
  const btnLightboxCopy = document.getElementById('btnLightboxCopy');
  const btnLightboxOpen = document.getElementById('btnLightboxOpen');
  const btnLightboxDownload = document.getElementById('btnLightboxDownload');

  // Theme Management (Light & Dark Mode)
  function initTheme() {
    try {
      chrome.storage.local.get(['theme'], (result) => {
        let savedTheme = result ? result.theme : null;
        if (!savedTheme) {
          savedTheme = localStorage.getItem('hm_theme') || 'dark';
        }
        applyTheme(savedTheme, false);
      });
    } catch (e) {
      const savedTheme = localStorage.getItem('hm_theme') || 'dark';
      applyTheme(savedTheme, false);
    }
  }

  function applyTheme(theme, showToastNotification = true) {
    if (theme === 'light') {
      document.body.classList.add('light-theme');
      if (themeIcon) themeIcon.textContent = '☾';
      if (themeToggle) themeToggle.title = 'Switch to Dark Mode';
    } else {
      document.body.classList.remove('light-theme');
      if (themeIcon) themeIcon.textContent = '☼';
      if (themeToggle) themeToggle.title = 'Switch to Light Mode';
    }

    try {
      localStorage.setItem('hm_theme', theme);
      chrome.storage.local.set({ theme });
    } catch (e) {}

    if (showToastNotification) {
      showToast(theme === 'light' ? 'Switched to Light Mode ☀️' : 'Switched to Dark Mode 🌙');
    }
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const isLight = document.body.classList.contains('light-theme');
      applyTheme(isLight ? 'dark' : 'light', true);
    });
  }

  // 1. Initialize Active Tab
  async function init() {
    initTheme();
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) {
        showErrorState('No active tab found.');
        return;
      }

      activeTabId = tab.id;

      const tabUrl = tab.url || tab.pendingUrl || '';

      const isRestricted = !tabUrl ||
        tabUrl.startsWith('chrome://') ||
        tabUrl.startsWith('edge://') ||
        tabUrl.startsWith('about:') ||
        tabUrl.startsWith('chrome-extension://') ||
        tabUrl.startsWith('devtools://') ||
        tabUrl.startsWith('view-source:') ||
        tabUrl.includes('chromewebstore.google.com');

      if (isRestricted) {
        if (tabDomainText) {
          tabDomainText.textContent = tabUrl ? 'Restricted page' : 'System / Restricted Page';
        }
        showRestrictedState();
        return;
      }

      try {
        const urlObj = new URL(tabUrl);
        if (tabDomainText) {
          tabDomainText.textContent = urlObj.hostname || tabUrl;
        }
      } catch (e) {
        if (tabDomainText) {
          tabDomainText.textContent = tabUrl;
        }
      }

      // Fetch media from tab
      await fetchTabMedia();
    } catch (err) {
      console.error('Init error:', err);
      showErrorState(err.message);
    }
  }

  // Ensure content script is injected and retrieve media
  async function fetchTabMedia() {
    renderLoadingState();
    try {
      // Test sending message to tab
      let response = await sendTabMessage({ action: 'GET_MEDIA' });

      // If no response, content script might need manual injection (e.g. installed after tab loaded)
      if (!response) {
        await chrome.scripting.insertCSS({
          target: { tabId: activeTabId },
          files: ['content/content.css']
        }).catch(() => {});

        await chrome.scripting.executeScript({
          target: { tabId: activeTabId },
          files: ['content/content.js']
        }).catch(() => {});

        // Try getting media again
        response = await sendTabMessage({ action: 'GET_MEDIA' });
      }

      if (response && response.media) {
        allMedia = response.media;
        isXRayActive = !!response.isXRayActive;
        xrayToggle.checked = isXRayActive;

        updateStats(response.stats || {});
        renderMediaCards();
      } else {
        showEmptyState('No media found on this page.', 'Try scrolling down or rescanning.');
      }
    } catch (err) {
      console.warn('Fetch media error:', err);
      showErrorState('Unable to connect to webpage. Refresh the page and try again.');
    }
  }

  function sendTabMessage(msg) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(activeTabId, msg, (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
        } else {
          resolve(response);
        }
      });
    });
  }

  // Update Stats & Badges
  function updateStats(stats) {
    const hiddenCount = stats.hidden || allMedia.filter(i => i.isHidden).length;
    const imagesCount = stats.images || allMedia.filter(i => i.type === 'image').length;
    const videosCount = stats.videos || allMedia.filter(i => i.type === 'video').length;
    const bgCount = stats.backgrounds || allMedia.filter(i => i.type === 'background').length;
    const blurredCount = stats.blurred || allMedia.filter(i => i.isBlurred).length;

    chipCountHidden.textContent = hiddenCount;
    chipCountAll.textContent = allMedia.length;
    chipCountImages.textContent = imagesCount;
    chipCountVideos.textContent = videosCount;
    chipCountBg.textContent = bgCount;
    chipCountBlurred.textContent = blurredCount;

    footerCountText.textContent = `${allMedia.length} total media (${hiddenCount} hidden)`;
  }

  // Filter & Sort Media
  function getFilteredMedia() {
    let list = [...allMedia];

    // 1. Tab / Chip Filter
    if (currentFilter === 'hidden') {
      list = list.filter(item => item.isHidden);
    } else if (currentFilter === 'images') {
      list = list.filter(item => item.type === 'image');
    } else if (currentFilter === 'videos') {
      list = list.filter(item => item.type === 'video');
    } else if (currentFilter === 'backgrounds') {
      list = list.filter(item => item.type === 'background');
    } else if (currentFilter === 'blurred') {
      list = list.filter(item => item.isBlurred);
    }

    // 2. Search Query Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(item => {
        const srcMatch = item.src && item.src.toLowerCase().includes(q);
        const altMatch = item.alt && item.alt.toLowerCase().includes(q);
        const reasonMatch = item.hiddenReasons && item.hiddenReasons.some(r => r.toLowerCase().includes(q));
        const typeMatch = item.type && item.type.toLowerCase().includes(q);
        return srcMatch || altMatch || reasonMatch || typeMatch;
      });
    }

    // 3. Sort Order
    if (currentSort === 'size-desc') {
      list.sort((a, b) => (b.width * b.height) - (a.width * a.height));
    } else if (currentSort === 'size-asc') {
      list.sort((a, b) => (a.width * a.height) - (b.width * b.height));
    } else if (currentSort === 'type') {
      list.sort((a, b) => a.type.localeCompare(b.type));
    }

    return list;
  }

  // Render Cards
  function renderMediaCards() {
    const list = getFilteredMedia();

    if (list.length === 0) {
      if (currentFilter === 'hidden') {
        showEmptyState('No hidden media found', 'Select All to see visible images and videos.');
      } else {
        showEmptyState('No items match your filter/search.', 'Try adjusting your search criteria.');
      }
      return;
    }

    mediaContainer.innerHTML = '';

    list.forEach(item => {
      const card = document.createElement('div');
      card.className = `media-card ${item.isHidden ? 'is-hidden' : ''}`;

      // Thumbnail element
      let thumbContent = '';
      if (item.type === 'video') {
        thumbContent = `
          <video class="media-thumb-video" src="${item.src}#t=0.5" muted preload="metadata" playsinline></video>
          <div class="video-play-indicator">▶</div>
        `;
      } else {
        thumbContent = `
          <img class="media-thumb-img" src="${item.src}" alt="${escapeHtml(item.alt)}" loading="lazy" onerror="this.onerror=null;this.src='data:image/svg+xml;utf8,<svg xmlns=\\'http://www.w3.org/2000/svg\\' width=\\'40\\' height=\\'40\\' viewBox=\\'0 0 24 24\\' fill=\\'none\\' stroke=\\'%2364748b\\' stroke-width=\\'2\\'><rect x=\\'3\\' y=\\'3\\' width=\\'18\\' height=\\'18\\' rx=\\'2\\'/><circle cx=\\'8.5\\' cy=\\'8.5\\' r=\\'1.5\\'/><polyline points=\\'21 15 16 10 5 21\\'/></svg>';">
        `;
      }

      // Reason badges
      const reasonBadges = item.hiddenReasons.map(r => `
        <span class="badge badge-reason" title="Reason: ${escapeHtml(r)}">${escapeHtml(r)}</span>
      `).join('');

      // Dimensions badge
      const dimText = (item.width && item.height) ? `${item.width}×${item.height}` : 'unknown size';

      card.innerHTML = `
        <div class="thumbnail-box" title="Click for enlarged preview" data-id="${item.id}">
          ${thumbContent}
        </div>
        <div class="card-details">
          <div>
            <div class="card-top-row">
              <span class="media-title-text" title="${escapeHtml(item.alt || item.src)}">${escapeHtml(item.alt || getFilename(item.src))}</span>
            </div>
            <div class="badge-group">
              <span class="badge badge-type">${item.type}</span>
              <span class="badge badge-dim">${dimText}</span>
              ${reasonBadges}
            </div>
            <p class="media-url-snippet" title="${escapeHtml(item.src)}">${escapeHtml(item.src)}</p>
          </div>
          <div class="card-actions">
            <button class="btn-action btn-locate" data-id="${item.id}" title="Scroll to and pulse highlight on page">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2"/></svg><span class="sr-only">Locate</span>
            </button>
            <button class="btn-action btn-unhide" data-id="${item.id}" title="Make visible directly on page">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg><span class="sr-only">Reveal</span>
            </button>
            <button class="btn-action btn-zoom" data-id="${item.id}" title="View large preview & details">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6m0-6-8 8M10 20H4v-6m0 6 8-8"/></svg><span class="sr-only">Preview</span>
            </button>
            <button class="btn-action btn-download" data-src="${item.src}" data-name="${getFilename(item.src)}" title="Download this file">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 18v3h14v-3"/></svg><span class="sr-only">Download</span>
            </button>
            <button class="btn-action btn-copy" data-src="${item.src}" title="Copy direct URL">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg><span class="sr-only">Copy URL</span>
            </button>
          </div>
        </div>
      `;

      // Event listeners for card buttons
      const thumbBox = card.querySelector('.thumbnail-box');
      thumbBox.addEventListener('click', () => openLightbox(item));

      const btnLocate = card.querySelector('.btn-locate');
      btnLocate.addEventListener('click', async () => {
        await sendTabMessage({ action: 'LOCATE_MEDIA', id: item.id });
        showToast('Element spotlighted on page! 🎯');
      });

      const btnUnhide = card.querySelector('.btn-unhide');
      btnUnhide.addEventListener('click', async () => {
        await sendTabMessage({ action: 'REVEAL_SINGLE', id: item.id });
        card.classList.add('is-revealed');
        showToast('Media unhidden in place! 👁️');
      });

      const btnZoom = card.querySelector('.btn-zoom');
      btnZoom.addEventListener('click', () => openLightbox(item));

      const btnDownload = card.querySelector('.btn-download');
      btnDownload.addEventListener('click', () => downloadSingle(item.src, getFilename(item.src)));

      const btnCopy = card.querySelector('.btn-copy');
      btnCopy.addEventListener('click', () => copyToClipboard(item.src));

      mediaContainer.appendChild(card);
    });
  }

  // Lightbox Modal
  function openLightbox(item) {
    activeLightboxItem = item;
    lightboxTitle.textContent = item.alt || getFilename(item.src);

    if (item.type === 'video') {
      lightboxBody.innerHTML = `
        <video controls autoplay loop playsinline src="${item.src}" style="max-height: 250px; max-width: 100%;">
          Your browser does not support the video tag.
        </video>
      `;
    } else {
      lightboxBody.innerHTML = `
        <img src="${item.src}" alt="${escapeHtml(item.alt)}" style="max-height: 250px; max-width: 100%; object-fit: contain;">
      `;
    }

    const dimText = (item.width && item.height) ? `${item.width} × ${item.height} px` : 'Auto / Vector';
    const reasons = item.hiddenReasons.length > 0 ? item.hiddenReasons.join(', ') : 'None (Visible)';

    lightboxMeta.innerHTML = `
      <div class="meta-row">
        <span class="meta-label">Type:</span>
        <span class="meta-val">${item.type.toUpperCase()} (${item.tagName})</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Dimensions:</span>
        <span class="meta-val">${dimText}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Status:</span>
        <span class="meta-val" style="color: ${item.isHidden ? '#fb7185' : '#10b981'}">${reasons}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Source URL:</span>
        <span class="meta-val">${escapeHtml(item.src)}</span>
      </div>
    `;

    lightboxModal.classList.add('active');
  }

  function closeLightbox() {
    lightboxModal.classList.remove('active');
    lightboxBody.innerHTML = '';
    activeLightboxItem = null;
  }

  lightboxClose.addEventListener('click', closeLightbox);
  lightboxBackdrop.addEventListener('click', closeLightbox);

  btnLightboxCopy.addEventListener('click', () => {
    if (activeLightboxItem) copyToClipboard(activeLightboxItem.src);
  });

  btnLightboxOpen.addEventListener('click', () => {
    if (activeLightboxItem) chrome.tabs.create({ url: activeLightboxItem.src });
  });

  btnLightboxDownload.addEventListener('click', () => {
    if (activeLightboxItem) downloadSingle(activeLightboxItem.src, getFilename(activeLightboxItem.src));
  });

  // X-Ray Mode Toggle
  xrayToggle.addEventListener('change', async () => {
    const isChecked = xrayToggle.checked;
    await sendTabMessage({ action: 'TOGGLE_XRAY', forceState: isChecked });
    showToast(isChecked ? 'X-Ray Reveal Activated on Page! 👁️' : 'X-Ray Deactivated');
  });

  // Filter Chips Click
  filterChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;

    filterChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');

    currentFilter = chip.getAttribute('data-filter');
    renderMediaCards();
  });

  // Search input
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
    renderMediaCards();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    renderMediaCards();
  });

  // Sort dropdown
  sortSelect.addEventListener('change', () => {
    currentSort = sortSelect.value;
    renderMediaCards();
  });

  // Rescan button
  btnRescan.addEventListener('click', async () => {
    btnRescan.classList.add('spinning');
    await fetchTabMedia();
    showToast('Page rescanned! 🔄');
    setTimeout(() => btnRescan.classList.remove('spinning'), 500);
  });

  // Download All Filtered
  btnDownloadAll.addEventListener('click', () => {
    const list = getFilteredMedia();
    if (list.length === 0) {
      showToast('No media to download');
      return;
    }

    showToast(`Downloading ${list.length} files... 📥`);
    list.forEach((item, index) => {
      setTimeout(() => {
        downloadSingle(item.src, `xray-${item.type}-${index + 1}-${getFilename(item.src)}`);
      }, index * 250);
    });
  });

  // Helper: Download Single File
  function downloadSingle(url, filename) {
    if (!url) return;
    chrome.runtime.sendMessage({
      action: 'DOWNLOAD_MEDIA',
      url: url,
      filename: filename || 'media-download'
    }, (res) => {
      if (res && res.success) {
        showToast('Download started! 💾');
      } else {
        // Fallback: window.open
        window.open(url, '_blank');
      }
    });
  }

  // Helper: Copy to Clipboard
  function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('URL copied to clipboard! 📋');
    }).catch(() => {
      showToast('Could not copy URL');
    });
  }

  // Helper: Show Toast
  let toastTimer = null;
  function showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    toastMessage.textContent = msg;
    toastMessage.classList.add('show');
    toastTimer = setTimeout(() => {
      toastMessage.classList.remove('show');
    }, 2400);
  }

  // State displays
  function renderLoadingState() {
    mediaContainer.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <p>Scanning page for hidden images & videos...</p>
      </div>
    `;
  }

  function showEmptyState(title, subtitle) {
    mediaContainer.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-4 3 2 5-6 4 5"/></svg></span>
        <div class="empty-title">${escapeHtml(title)}</div>
        <div class="empty-subtitle">${escapeHtml(subtitle || '')}</div>
      </div>
    `;
  }

  function showRestrictedState() {
    mediaContainer.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M9 12l2 2 4-5"/></svg></span>
        <div class="empty-title">Restricted Browser Page</div>
        <div class="empty-subtitle">Open a website to scan for media. Browser settings and internal pages are protected.</div>
      </div>
    `;
  }

  function showErrorState(msg) {
    mediaContainer.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4v.1"/></svg></span>
        <div class="empty-title">Inspection Error</div>
        <div class="empty-subtitle">${escapeHtml(msg)}</div>
      </div>
    `;
  }

  function getFilename(url) {
    if (!url) return 'media-item';
    try {
      const pathname = new URL(url).pathname;
      const base = pathname.substring(pathname.lastIndexOf('/') + 1);
      return base.length > 0 ? base : 'media-item';
    } catch (e) {
      return 'media-item';
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Start initialization
  init();
});
