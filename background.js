// YT Downloader - Background Service Worker
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action !== 'download') return false;

    const hostName = "com.ytdownloader.host";

    try {
        chrome.runtime.sendNativeMessage(hostName, msg.payload, (response) => {
            if (chrome.runtime.lastError) {
                console.error("Native Messaging Error:", chrome.runtime.lastError.message);
                sendResponse({ success: false, error: chrome.runtime.lastError.message });
            } else if (response && response.status === 'error') {
                sendResponse({ success: false, error: response.error });
            } else {
                sendResponse({ success: true, response });
            }
        });
    } catch (e) {
        sendResponse({ success: false, error: e.toString() });
    }

    // Return true to keep the message channel open for the async sendResponse
    return true;
});