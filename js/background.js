// MV3 service worker: toolbar icon + keyboard shortcut open the side panel.
// Every chrome.* touch is guarded: the sidePanel API is optional (older
// Chromium, or browsers without side panels), so a missing namespace or a
// rejected promise must degrade silently in the UI but stay visible in
// DevTools via console.warn.
try {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((e) => {
      console.warn('[Gaidrid] setPanelBehavior failed:', e && (e.message || e));
    });
  } else {
    console.warn('[Gaidrid] chrome.sidePanel unavailable; toolbar icon will not open the panel');
  }
} catch (e) {
  console.warn('[Gaidrid] setPanelBehavior threw:', e && (e.message || e));
}

// Keyboard shortcut (manifest "commands"): open the side panel anywhere.
try {
  if (chrome.commands && chrome.commands.onCommand) {
    chrome.commands.onCommand.addListener((cmd) => {
      if (cmd !== 'open-side-panel') return;
      try {
        if (!chrome.sidePanel || !chrome.sidePanel.open) {
          console.warn('[Gaidrid] chrome.sidePanel.open unavailable; shortcut disabled');
          return;
        }
        if (chrome.windows && chrome.windows.getCurrent) {
          chrome.windows.getCurrent({}, (w) => {
            if (chrome.runtime && chrome.runtime.lastError) return;
            try { chrome.sidePanel.open({ windowId: w.id }).catch((e) => { console.warn('[Gaidrid] sidePanel.open failed:', e && (e.message || e)); }); } catch (e) { console.warn('[Gaidrid] sidePanel.open threw:', e && (e.message || e)); }
          });
        } else {
          try { chrome.sidePanel.open({}).catch((e) => { console.warn('[Gaidrid] sidePanel.open failed:', e && (e.message || e)); }); } catch (e) { console.warn('[Gaidrid] sidePanel.open threw:', e && (e.message || e)); }
        }
      } catch (e) {
        console.warn('[Gaidrid] open-side-panel command failed:', e && (e.message || e));
      }
    });
  }
} catch (e) {
  console.warn('[Gaidrid] commands listener setup failed:', e && (e.message || e));
}
