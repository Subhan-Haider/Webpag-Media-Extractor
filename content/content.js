// content.js - Content Script for HiddenMedia X-Ray

(function () {
  // Prevent duplicate injection
  if (window.__hiddenMediaXRayInjected) return;
  window.__hiddenMediaXRayInjected = true;

  let mediaItems = [];
  let isXRayActive = false;
  let activeHudIndex = 0;
  const originalStylesMap = new Map();

  // Helper to extract clean URLs from CSS background values (handles multiple urls & gradients)
  function extractCssUrls(cssValue) {
    if (!cssValue || cssValue === 'none') return [];
    const urls = [];
    const regex = /url\((?:['"]?)(.*?)(?:['"]?)\)/gi;
    let match;
    while ((match = regex.exec(cssValue)) !== null) {
      const u = match[1]?.trim();
      if (u && !u.startsWith('data:image/svg+xml;base64,PHN2Zw')) {
        urls.push(u);
      }
    }
    return urls;
  }

  // Helper to resolve relative URLs to full absolute URLs
  function resolveUrl(url) {
    if (!url) return '';
    try {
      return new URL(url, document.baseURI).href;
    } catch (e) {
      return url;
    }
  }

  // Recursive DOM query including open Shadow DOM roots
  function getAllElements(root = document.body) {
    if (!root) return [];
    let elements = [];
    const treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
    let node = treeWalker.nextNode();
    while (node) {
      elements.push(node);
      if (node.shadowRoot) {
        elements = elements.concat(getAllElements(node.shadowRoot));
      }
      node = treeWalker.nextNode();
    }
    return elements;
  }

  // Detect why an element is hidden
  function checkHiddenStatus(el, computed) {
    const reasons = [];
    let isHidden = false;
    let isBlurred = false;

    // 1. Direct CSS display
    if (computed.display === 'none') {
      isHidden = true;
      reasons.push('display: none');
    }

    // 2. Visibility
    if (computed.visibility === 'hidden' || computed.visibility === 'collapse') {
      isHidden = true;
      reasons.push('visibility: hidden');
    }

    // 3. Opacity
    const opacity = parseFloat(computed.opacity);
    if (!isNaN(opacity) && opacity <= 0.05) {
      isHidden = true;
      reasons.push('opacity: 0');
    }

    // 4. Clip or Clip-path
    if (computed.clip === 'rect(0px, 0px, 0px, 0px)' || computed.clipPath === 'circle(0px at 50% 50%)' || computed.clipPath === 'inset(100%)') {
      isHidden = true;
      reasons.push('clip / clip-path masked');
    }

    // 5. HTML hidden attribute or aria-hidden
    if (el.hasAttribute('hidden')) {
      isHidden = true;
      reasons.push('hidden attribute');
    }
    if (el.getAttribute('aria-hidden') === 'true' && computed.display === 'none') {
      isHidden = true;
      reasons.push('aria-hidden');
    }

    // 6. Filter blur
    if (computed.filter && computed.filter.includes('blur')) {
      isBlurred = true;
      reasons.push('blur filter');
    }

    // 7. Bounding Rect inspection
    const rect = el.getBoundingClientRect();

    // Off-screen checks (e.g. left: -9999px)
    if (rect.right < -50 || rect.bottom < -50 || rect.left < -500 || rect.top < -500) {
      isHidden = true;
      reasons.push('off-screen positioning');
    }

    // Zero dimensions check
    const isZeroSized = (rect.width <= 2 || rect.height <= 2);
    if (isZeroSized && computed.display !== 'none') {
      // Check if it's an image or video with actual source
      if (el.tagName === 'IMG' && (el.naturalWidth > 5 || el.src || el.getAttribute('data-src'))) {
        isHidden = true;
        reasons.push('0×0 dimensions');
      } else if (el.tagName === 'VIDEO' && (el.videoWidth > 5 || el.src)) {
        isHidden = true;
        reasons.push('0×0 dimensions');
      }
    }

    // 8. Parent container overflow check
    let parent = el.parentElement;
    let depth = 0;
    while (parent && depth < 4) {
      const pComp = window.getComputedStyle(parent);
      if (pComp.display === 'none') {
        isHidden = true;
        if (!reasons.includes('parent display: none')) reasons.push('parent display: none');
        break;
      }
      if (pComp.overflow === 'hidden' && (parent.clientHeight <= 1 || parent.clientWidth <= 1)) {
        isHidden = true;
        if (!reasons.includes('parent overflow squashed')) reasons.push('parent overflow squashed');
        break;
      }
      parent = parent.parentElement;
      depth++;
    }

    // 9. Lazy loading check: image src is empty or 1x1 data url, but data-src exists
    if (el.tagName === 'IMG') {
      const lazySrc = el.getAttribute('data-src') || el.getAttribute('data-lazy-src') || el.getAttribute('data-original');
      if (lazySrc && (!el.src || el.src.includes('data:image/gif;base64') || el.src.includes('data:image/svg+xml') || el.naturalWidth === 0)) {
        isHidden = true;
        reasons.push('lazy unloaded');
      }
    }

    return { isHidden, reasons, isBlurred };
  }

  // Scan all media on the webpage
  function scanPageMedia() {
    const items = [];
    const elements = getAllElements();
    let idCounter = 1;

    elements.forEach((el) => {
      const tagName = el.tagName ? el.tagName.toUpperCase() : '';
      const computed = window.getComputedStyle(el);

      // Check Images
      if (tagName === 'IMG') {
        const primarySrc = el.currentSrc || el.src;
        const lazySrc = el.getAttribute('data-src') ||
                        el.getAttribute('data-lazy-src') ||
                        el.getAttribute('data-original') ||
                        el.getAttribute('data-lazy') ||
                        el.getAttribute('data-full-url') ||
                        el.getAttribute('data-hi-res');
        const resolvedSrc = resolveUrl(lazySrc || primarySrc);

        if (resolvedSrc && !resolvedSrc.startsWith('javascript:')) {
          const { isHidden, reasons, isBlurred } = checkHiddenStatus(el, computed);
          const itemId = `hx-media-${idCounter++}`;
          el.setAttribute('data-hx-id', itemId);

          items.push({
            id: itemId,
            type: 'image',
            src: resolvedSrc,
            originalSrc: primarySrc || lazySrc,
            alt: el.alt || el.title || 'Image',
            width: el.naturalWidth || Math.round(el.getBoundingClientRect().width) || 0,
            height: el.naturalHeight || Math.round(el.getBoundingClientRect().height) || 0,
            isHidden: isHidden || isBlurred,
            hiddenReasons: reasons,
            isBlurred: isBlurred,
            tagName: 'IMG',
            lazySrc: lazySrc ? resolveUrl(lazySrc) : null
          });
        }
      }

      // Check Videos
      else if (tagName === 'VIDEO') {
        let videoSrc = el.currentSrc || el.src;
        if (!videoSrc) {
          const sourceEl = el.querySelector('source');
          if (sourceEl) videoSrc = sourceEl.src;
        }
        const poster = el.poster ? resolveUrl(el.poster) : '';
        const resolvedSrc = resolveUrl(videoSrc);

        if (resolvedSrc || poster) {
          const { isHidden, reasons } = checkHiddenStatus(el, computed);
          const itemId = `hx-media-${idCounter++}`;
          el.setAttribute('data-hx-id', itemId);

          items.push({
            id: itemId,
            type: 'video',
            src: resolvedSrc || poster,
            poster: poster,
            alt: el.title || el.getAttribute('aria-label') || 'Video Player',
            width: el.videoWidth || Math.round(el.getBoundingClientRect().width) || 0,
            height: el.videoHeight || Math.round(el.getBoundingClientRect().height) || 0,
            isHidden: isHidden,
            hiddenReasons: reasons,
            isBlurred: false,
            tagName: 'VIDEO'
          });
        }
      }

      // Check Background Images
      else {
        const bg = computed.backgroundImage;
        const bgUrls = extractCssUrls(bg);
        bgUrls.forEach(bgUrl => {
          const resolvedSrc = resolveUrl(bgUrl);
          if (resolvedSrc && !resolvedSrc.startsWith('javascript:')) {
            const { isHidden, reasons, isBlurred } = checkHiddenStatus(el, computed);
            const itemId = `hx-media-${idCounter++}`;
            el.setAttribute('data-hx-id', itemId);

            items.push({
              id: itemId,
              type: 'background',
              src: resolvedSrc,
              originalSrc: bgUrl,
              alt: el.title || el.innerText?.slice(0, 30) || 'Background Image',
              width: Math.round(el.getBoundingClientRect().width) || 0,
              height: Math.round(el.getBoundingClientRect().height) || 0,
              isHidden: isHidden || (reasons.length > 0),
              hiddenReasons: reasons.length > 0 ? reasons : ['CSS Background'],
              isBlurred: isBlurred,
              tagName: tagName
            });
          }
        });
      }
    });

    mediaItems = items;

    // Send badge update to background service worker
    const hiddenCount = mediaItems.filter(item => item.isHidden).length;
    try {
      chrome.runtime.sendMessage({
        action: 'UPDATE_BADGE',
        hiddenCount: hiddenCount,
        totalCount: mediaItems.length
      });
    } catch (e) {
      // Extension context might be invalidated or loading
    }

    return mediaItems;
  }

  // In-Page X-Ray Toggle
  function toggleXRay(forceState) {
    isXRayActive = typeof forceState === 'boolean' ? forceState : !isXRayActive;

    if (isXRayActive) {
      enableXRay();
    } else {
      disableXRay();
    }

    return { isXRayActive, hiddenCount: mediaItems.filter(i => i.isHidden).length };
  }

  function enableXRay() {
    document.documentElement.classList.add('hiddenmedia-xray-active');

    // Fresh scan to locate latest DOM elements
    scanPageMedia();

    const hiddenItems = mediaItems.filter(item => item.isHidden);

    hiddenItems.forEach(item => {
      const el = document.querySelector(`[data-hx-id="${item.id}"]`);
      if (!el) return;

      // Save original inline style
      if (!originalStylesMap.has(el)) {
        originalStylesMap.set(el, el.getAttribute('style') || '');
      }

      // Add appropriate reveal class
      if (item.type === 'background') {
        el.classList.add('hx-revealed-bg');
      } else {
        el.classList.add('hx-revealed-element');
      }

      // Handle offscreen
      if (item.hiddenReasons.some(r => r.includes('off-screen'))) {
        el.classList.add('hx-revealed-offscreen');
      }

      // Handle zero-size
      if (item.hiddenReasons.some(r => r.includes('0×0'))) {
        el.classList.add('hx-revealed-zerosize');
      }

      // Handle lazy unloaded image
      if (item.lazySrc && el.tagName === 'IMG' && (!el.src || el.src !== item.lazySrc)) {
        el.src = item.lazySrc;
      }

      // Handle parent squash
      let p = el.parentElement;
      for (let i = 0; i < 3 && p; i++) {
        p.classList.add('hx-parent-unclamped');
        p = p.parentElement;
      }

      // Add floating badge
      let badge = el.parentElement ? el.parentElement.querySelector(`.hx-marker-badge[data-target="${item.id}"]`) : null;
      if (!badge) {
        badge = document.createElement('div');
        badge.className = `hx-marker-badge ${item.type === 'video' ? 'hx-badge-video' : (item.type === 'background' ? 'hx-badge-bg' : '')}`;
        badge.setAttribute('data-target', item.id);
        const reasonText = item.hiddenReasons.length > 0 ? item.hiddenReasons[0] : 'hidden';
        badge.textContent = `👁️ ${item.type.toUpperCase()}: ${reasonText}`;

        // Ensure parent has position relative or insert cleanly
        if (window.getComputedStyle(el).position === 'static') {
          el.style.position = 'relative';
        }
        el.insertAdjacentElement('beforebegin', badge);
      }
    });

    renderFloatingHud(hiddenItems.length);
  }

  function disableXRay() {
    document.documentElement.classList.remove('hiddenmedia-xray-active');

    // Restore original styles
    originalStylesMap.forEach((origStyle, el) => {
      if (origStyle) {
        el.setAttribute('style', origStyle);
      } else {
        el.removeAttribute('style');
      }
      el.classList.remove(
        'hx-revealed-element',
        'hx-revealed-bg',
        'hx-revealed-offscreen',
        'hx-revealed-zerosize'
      );
    });
    originalStylesMap.clear();

    // Remove all unclamped parent classes
    document.querySelectorAll('.hx-parent-unclamped').forEach(p => {
      p.classList.remove('hx-parent-unclamped');
    });

    // Remove marker badges
    document.querySelectorAll('.hx-marker-badge').forEach(b => b.remove());

    // Remove floating HUD
    const hud = document.getElementById('hx-floating-hud');
    if (hud) hud.remove();
  }

  // Floating HUD Controller
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.theme) {
      document.getElementById('hx-floating-hud')?.classList.toggle(
        'hx-light', changes.theme.newValue === 'light'
      );
    }
  });

  function renderFloatingHud(count) {
    let hud = document.getElementById('hx-floating-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'hx-floating-hud';
      chrome.storage.local.get('theme', ({ theme }) => {
        hud.classList.toggle('hx-light', theme === 'light');
      });
      document.body.appendChild(hud);
    }

    hud.innerHTML = `
      <div class="hx-hud-title">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>
        <span class="hx-hud-brand">X-Ray Reveal</span>
        <span class="hx-hud-counter">${count} hidden media</span>
      </div>
      <button class="hx-hud-btn" id="hx-hud-next" title="Jump to next revealed element">
        <span>Next</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5"/><path d="M20 5v14"/></svg>
      </button>
      <button class="hx-hud-btn" id="hx-hud-flash" title="Pulsate glowing outlines">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z"/></svg><span>Flash</span>
      </button>
      <button class="hx-hud-close" id="hx-hud-close" title="Exit X-Ray Mode" aria-label="Exit X-Ray mode"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    `;

    document.getElementById('hx-hud-next')?.addEventListener('click', jumpToNextRevealed);
    document.getElementById('hx-hud-flash')?.addEventListener('click', flashAllOutlines);
    document.getElementById('hx-hud-close')?.addEventListener('click', () => toggleXRay(false));
  }

  function jumpToNextRevealed() {
    const revealed = document.querySelectorAll('.hx-revealed-element, .hx-revealed-bg');
    if (revealed.length === 0) return;
    activeHudIndex = (activeHudIndex + 1) % revealed.length;
    const target = revealed[activeHudIndex];
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.classList.add('hx-spotlight-target');
    setTimeout(() => target.classList.remove('hx-spotlight-target'), 2500);
  }

  function flashAllOutlines() {
    const revealed = document.querySelectorAll('.hx-revealed-element, .hx-revealed-bg');
    revealed.forEach(el => {
      el.classList.add('hx-spotlight-target');
      setTimeout(() => el.classList.remove('hx-spotlight-target'), 2000);
    });
  }

  // Scroll to & highlight specific element from popup
  function locateElement(id) {
    let el = document.querySelector(`[data-hx-id="${id}"]`);
    if (!el) {
      // Re-scan in case DOM refreshed
      scanPageMedia();
      el = document.querySelector(`[data-hx-id="${id}"]`);
    }

    if (!el) return false;

    // Temporarily unhide if hidden
    const origDisplay = el.style.display;
    const origVis = el.style.visibility;
    const origOp = el.style.opacity;

    if (window.getComputedStyle(el).display === 'none') {
      el.style.display = 'inline-block';
    }
    if (window.getComputedStyle(el).visibility === 'hidden') {
      el.style.visibility = 'visible';
    }
    if (parseFloat(window.getComputedStyle(el).opacity) < 0.1) {
      el.style.opacity = '1';
    }

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('hx-spotlight-target');

    setTimeout(() => {
      el.classList.remove('hx-spotlight-target');
      if (!isXRayActive) {
        el.style.display = origDisplay;
        el.style.visibility = origVis;
        el.style.opacity = origOp;
      }
    }, 3500);

    return true;
  }

  // Reveal a single element
  function revealSingle(id) {
    const el = document.querySelector(`[data-hx-id="${id}"]`);
    if (!el) return false;

    el.style.display = 'inline-block';
    el.style.visibility = 'visible';
    el.style.opacity = '1';
    el.style.filter = 'none';
    el.classList.add('hx-revealed-element');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return true;
  }

  // Chrome Runtime Message Listener
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'GET_MEDIA') {
      const items = scanPageMedia();
      sendResponse({
        media: items,
        isXRayActive: isXRayActive,
        stats: {
          total: items.length,
          hidden: items.filter(i => i.isHidden).length,
          images: items.filter(i => i.type === 'image').length,
          videos: items.filter(i => i.type === 'video').length,
          backgrounds: items.filter(i => i.type === 'background').length,
          blurred: items.filter(i => i.isBlurred).length
        }
      });
      return true;
    }

    if (request.action === 'TOGGLE_XRAY') {
      const result = toggleXRay(request.forceState);
      sendResponse(result);
      return true;
    }

    if (request.action === 'GET_XRAY_STATUS') {
      sendResponse({ isXRayActive });
      return true;
    }

    if (request.action === 'LOCATE_MEDIA') {
      const success = locateElement(request.id);
      sendResponse({ success });
      return true;
    }

    if (request.action === 'REVEAL_SINGLE') {
      const success = revealSingle(request.id);
      sendResponse({ success });
      return true;
    }

    if (request.action === 'SCAN_MEDIA') {
      const items = scanPageMedia();
      sendResponse({ success: true, count: items.length });
      return true;
    }
  });

  // Initial scan and debounced mutation observer
  scanPageMedia();

  let scanTimeout = null;
  const observer = new MutationObserver(() => {
    if (scanTimeout) clearTimeout(scanTimeout);
    scanTimeout = setTimeout(() => {
      scanPageMedia();
      if (isXRayActive) enableXRay();
    }, 600);
  });

  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'hidden', 'src']
  });

})();
