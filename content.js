// YT Downloader - Content Script (Native Messaging Engine)
(function () {
    'use strict';

    let widget = null;
    let currentUrl = '';
    let isFullscreen = false;

    function getVideoId() {
        const url = window.location.href;
        const watchMatch = url.match(/[?&]v=([^&]+)/);
        const shortsMatch = url.match(/\/shorts\/([^/?]+)/);
        return (watchMatch && watchMatch[1]) || (shortsMatch && shortsMatch[1]) || null;
    }

    function isShorts() {
        return window.location.pathname.startsWith('/shorts/');
    }

    // ── Main download function ────────────────────────────────────────────────
    async function downloadDirect(videoId, format, resolution, fps, audioBitrate, statusEl, btnEl) {
        statusEl.textContent = 'Sending request to local yt-dlp...';
        statusEl.className = 'ytdl-status ytdl-status-loading';
        btnEl.disabled = true;

        try {
            const payload = {
                videoId,
                format,
                resolution: resolution.replace('p', ''),
                fps: fps !== 'any' ? fps : null,
                audioBitrate
            };

            const result = await chrome.runtime.sendMessage({
                action: 'download',
                payload: payload
            });

            if (!result?.success) {
                throw new Error(result?.error || 'Native messaging failed. Is the Python host configured?');
            }

            statusEl.textContent = '✓ Download complete! File saved to your Downloads folder.';
            statusEl.className = 'ytdl-status ytdl-status-ok';
            setTimeout(() => {
                statusEl.textContent = '';
                statusEl.className = 'ytdl-status';
            }, 6000);

        } catch (err) {
            console.error('[YTDownloader]', err);
            statusEl.textContent = `✗ ${err.message}`;
            statusEl.className = 'ytdl-status ytdl-status-err';
        } finally {
            btnEl.disabled = false;
        }
    }

    // ── Show yt-dlp command ───────────────────────────────────────────────────
    function showYtdlpCommand(videoId, format, resolution, fps, audioBitrate, statusEl) {
        const url = `https://www.youtube.com/watch?v=${videoId}`;
        let cmd;

        if (format === 'mp3') {
            cmd = `yt-dlp -x --audio-format mp3 --audio-quality ${audioBitrate}K "${url}"`;
        } else {
            const fpsFlag = fps !== 'any' ? `[fps<=${fps}]` : '';
            const res = resolution.replace('p', '');
            cmd = `yt-dlp -f "bestvideo[height<=${res}]${fpsFlag}+bestaudio/best[height<=${res}]" --merge-output-format mp4 "${url}"`;
        }

        navigator.clipboard.writeText(cmd).then(() => {
            statusEl.textContent = '📋 yt-dlp command copied to clipboard!';
            statusEl.className = 'ytdl-status ytdl-status-ok';
        }).catch(() => {
            statusEl.textContent = cmd;
            statusEl.className = 'ytdl-status ytdl-status-loading';
        });

        setTimeout(() => {
            statusEl.textContent = '';
            statusEl.className = 'ytdl-status';
        }, 8000);
    }

    // ── Widget HTML ──────────────────────────────────────────────────────────
    function buildWidgetHTML() {
        return `
      <button class="ytdl-trigger" id="ytdl-trigger" aria-label="Download video">
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 3v11m0 0l-4-4m4 4l4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M3 17v2a2 2 0 002 2h14a2 2 0 002-2v-2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
        Download
      </button>

      <div class="ytdl-panel" id="ytdl-panel">
        <div class="ytdl-panel-header">
          <span class="ytdl-panel-title">Download</span>
          <button class="ytdl-close" id="ytdl-close" aria-label="Close">✕</button>
        </div>

        <div class="ytdl-format-tabs">
          <button class="ytdl-tab active" data-format="mp4">
            <svg viewBox="0 0 24 24" fill="none"><rect x="2" y="4" width="20" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M10 9l5 3-5 3V9z" fill="currentColor"/></svg>
            MP4 Video
          </button>
          <button class="ytdl-tab" data-format="mp3">
            <svg viewBox="0 0 24 24" fill="none"><path d="M9 18V5l12-2v13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="6" cy="18" r="3" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="16" r="3" stroke="currentColor" stroke-width="1.8"/></svg>
            Audio (MP3)
          </button>
        </div>

        <div class="ytdl-options" id="ytdl-video-options">
          <div class="ytdl-option-group">
            <label class="ytdl-option-label">Resolution</label>
            <div class="ytdl-chips" id="ytdl-res-chips">
              <button class="ytdl-chip" data-val="2160p">4K</button>
              <button class="ytdl-chip" data-val="1440p">1440p</button>
              <button class="ytdl-chip active" data-val="1080p">1080p</button>
              <button class="ytdl-chip" data-val="720p">720p</button>
              <button class="ytdl-chip" data-val="480p">480p</button>
              <button class="ytdl-chip" data-val="360p">360p</button>
            </div>
          </div>
          <div class="ytdl-option-group">
            <label class="ytdl-option-label">Frame Rate</label>
            <div class="ytdl-chips" id="ytdl-fps-chips">
              <button class="ytdl-chip active" data-val="any">Any</button>
              <button class="ytdl-chip" data-val="60">60 fps</button>
              <button class="ytdl-chip" data-val="30">30 fps</button>
              <button class="ytdl-chip" data-val="24">24 fps</button>
            </div>
          </div>
        </div>

        <div class="ytdl-options ytdl-hidden" id="ytdl-audio-options">
          <div class="ytdl-option-group">
            <label class="ytdl-option-label">Audio Bitrate</label>
            <div class="ytdl-chips" id="ytdl-audio-chips">
              <button class="ytdl-chip" data-val="320">320 kbps</button>
              <button class="ytdl-chip active" data-val="256">256 kbps</button>
              <button class="ytdl-chip" data-val="128">128 kbps</button>
              <button class="ytdl-chip" data-val="96">96 kbps</button>
            </div>
          </div>
        </div>

        <div class="ytdl-actions">
          <button class="ytdl-btn-download" id="ytdl-download">
            <svg viewBox="0 0 24 24" fill="none"><path d="M12 3v11m0 0l-4-4m4 4l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 17v2a2 2 0 002 2h14a2 2 0 002-2v-2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            Download
          </button>
          <button class="ytdl-btn-cobalt" id="ytdl-ytdlp" title="Copy yt-dlp command to clipboard">
            <svg viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            yt-dlp cmd
          </button>
        </div>

        <div class="ytdl-status" id="ytdl-status"></div>
      </div>
    `;
    }

    // ── Find anchor element to place widget under the video ──────────────────
    function findInsertAnchor() {
        const candidates = ['#below', '#primary-inner', 'ytd-watch-metadata', '#meta-contents'];
        for (const sel of candidates) {
            const el = document.querySelector(sel);
            if (el) return el;
        }
        return null;
    }

    function injectWidget() {
        if (widget) return;
        const videoId = getVideoId();
        if (!videoId) return;

        widget = document.createElement('div');
        widget.id = 'ytdl-widget';
        widget.innerHTML = buildWidgetHTML();

        if (isShorts()) {
            widget.classList.add('ytdl-shorts-mode');
            document.body.appendChild(widget);
        } else {
            const anchor = findInsertAnchor();
            if (anchor) {
                anchor.parentNode.insertBefore(widget, anchor);
            } else {
                document.body.appendChild(widget);
            }
            widget.classList.add('ytdl-inline-mode');
        }

        initWidgetLogic();
    }

    // ── Widget Logic ─────────────────────────────────────────────────────────
    function initWidgetLogic() {
        const trigger = document.getElementById('ytdl-trigger');
        const panel = document.getElementById('ytdl-panel');
        const closeBtn = document.getElementById('ytdl-close');
        const tabs = widget.querySelectorAll('.ytdl-tab');
        const videoOptions = document.getElementById('ytdl-video-options');
        const audioOptions = document.getElementById('ytdl-audio-options');
        const downloadBtn = document.getElementById('ytdl-download');
        const ytdlpBtn = document.getElementById('ytdl-ytdlp');
        const statusEl = document.getElementById('ytdl-status');

        let currentFormat = 'mp4';
        let currentRes = '1080p';
        let currentFps = 'any';
        let currentAudioBitrate = '256';

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            panel.classList.toggle('ytdl-open');
            trigger.classList.toggle('active');
        });

        closeBtn.addEventListener('click', () => {
            panel.classList.remove('ytdl-open');
            trigger.classList.remove('active');
        });

        document.addEventListener('click', (e) => {
            if (widget && !widget.contains(e.target)) {
                panel.classList.remove('ytdl-open');
                trigger.classList.remove('active');
            }
        });

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                currentFormat = tab.dataset.format;
                if (currentFormat === 'mp3') {
                    videoOptions.classList.add('ytdl-hidden');
                    audioOptions.classList.remove('ytdl-hidden');
                } else {
                    audioOptions.classList.add('ytdl-hidden');
                    videoOptions.classList.remove('ytdl-hidden');
                }
            });
        });

        function initChips(containerId, onSelect) {
            const container = document.getElementById(containerId);
            if (!container) return;
            container.querySelectorAll('.ytdl-chip').forEach(chip => {
                chip.addEventListener('click', () => {
                    container.querySelectorAll('.ytdl-chip').forEach(c => c.classList.remove('active'));
                    chip.classList.add('active');
                    onSelect(chip.dataset.val);
                });
            });
        }

        initChips('ytdl-res-chips', v => currentRes = v);
        initChips('ytdl-fps-chips', v => currentFps = v);
        initChips('ytdl-audio-chips', v => currentAudioBitrate = v);

        downloadBtn.addEventListener('click', () => {
            const videoId = getVideoId();
            if (!videoId) return;
            downloadDirect(videoId, currentFormat, currentRes, currentFps, currentAudioBitrate, statusEl, downloadBtn);
        });

        ytdlpBtn.addEventListener('click', () => {
            const videoId = getVideoId();
            if (!videoId) return;
            showYtdlpCommand(videoId, currentFormat, currentRes, currentFps, currentAudioBitrate, statusEl);
        });
    }

    // ── Fullscreen & SPA Logic ──────────────────────────────────────────────
    function updateFullscreenState() {
        const fs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement);
        isFullscreen = fs;
        if (widget) widget.style.display = fs ? 'none' : '';
    }

    document.addEventListener('fullscreenchange', updateFullscreenState);
    document.addEventListener('webkitfullscreenchange', updateFullscreenState);

    const fsObserver = new MutationObserver(() => {
        const ytFullscreen = document.querySelector('ytd-watch-flexy[fullscreen]');
        if (widget) widget.style.display = (!!ytFullscreen || isFullscreen) ? 'none' : '';
    });
    fsObserver.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['fullscreen'] });

    function removeWidget() { if (widget) { widget.remove(); widget = null; } }

    function checkAndInject() {
        const url = window.location.href;
        if (url === currentUrl) return;
        currentUrl = url;
        removeWidget();
        if (/youtube\.com\/watch\?.*v=/.test(url) || /youtube\.com\/shorts\//.test(url)) {
            setTimeout(injectWidget, 1800);
        }
    }

    checkAndInject();
    const navObserver = new MutationObserver(() => checkAndInject());
    navObserver.observe(document.body, { childList: true, subtree: false });

    window.addEventListener('yt-navigate-finish', () => { currentUrl = ''; checkAndInject(); });
    window.addEventListener('popstate', () => { currentUrl = ''; checkAndInject(); });
})();