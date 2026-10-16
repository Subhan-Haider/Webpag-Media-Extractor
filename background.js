// background.js - Background Service Worker for HiddenMedia X-Ray

// Set up Context Menus on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'toggle-xray',
    title: '👁️ Toggle HiddenMedia X-Ray (Alt+Shift+H)',
    contexts: ['page', 'image', 'video']
  });

  chrome.contextMenus.create({
    id: 'rescan-media',
    title: '🔍 Rescan Media on this Page',
    contexts: ['page']
  });
});

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab || !tab.id) return;

  if (info.menuItemId === 'toggle-xray') {
    chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_XRAY' }).catch(err => {
      console.warn('Could not send message to tab:', err);
    });
  } else if (info.menuItemId === 'rescan-media') {
    chrome.tabs.sendMessage(tab.id, { action: 'SCAN_MEDIA' }).catch(err => {
      console.warn('Could not send message to tab:', err);
    });
  }
});

// Handle Keyboard Shortcut command
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle_xray') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_XRAY' }).catch(err => {
        console.warn('Command send failed:', err);
      });
    }
  }
});

// Message listener for tab badge updates and downloads
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'UPDATE_BADGE') {
    const tabId = sender.tab ? sender.tab.id : request.tabId;
    if (tabId) {
      const hiddenCount = request.hiddenCount || 0;
      if (hiddenCount > 0) {
        chrome.action.setBadgeText({
          tabId: tabId,
          text: hiddenCount > 99 ? '99+' : String(hiddenCount)
        });
        chrome.action.setBadgeBackgroundColor({
          tabId: tabId,
          color: '#ef4444' // Neon red/amber
        });
        chrome.action.setBadgeTextColor ? chrome.action.setBadgeTextColor({
          tabId: tabId,
          color: '#ffffff'
        }) : null;
      } else {
        chrome.action.setBadgeText({ tabId: tabId, text: '' });
      }
    }
    sendResponse({ success: true });
    return true;
  }

  if (request.action === 'DOWNLOAD_MEDIA') {
    try {
      const options = {
        url: request.url,
        filename: request.filename || 'downloaded-media',
        conflictAction: 'uniquify'
      };
      chrome.downloads.download(options, (downloadId) => {
        if (chrome.runtime.lastError) {
          sendResponse({ success: false, error: chrome.runtime.lastError.message });
        } else {
          sendResponse({ success: true, downloadId });
        }
      });
    } catch (e) {
      sendResponse({ success: false, error: e.message });
    }
    return true; // Keep sendResponse open for async
  }
});
