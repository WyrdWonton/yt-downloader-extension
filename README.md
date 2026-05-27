# YT Downloader Extension

A Chromium-based browser extension that allows you to download YouTube videos and shorts locally. Rather than relying on external web APIs or third-party servers, this extension uses Chrome Native Messaging to pass download requests directly to a local instance of `yt-dlp` running via Python.

## Features
* **Local Processing:** All downloads are handled directly on your machine.
* **Format Selection:** Choose between MP4 (Video) and MP3 (Audio).
* **Customization:** Select specific video resolutions, maximum framerates, and audio bitrates.
* **Native Messaging Integration:**  communication between the browser extension and the local filesystem.
* **Logging:** error logging for local debugging.

## Prerequisites

Before installing the extension, ensure you have the following installed on your system:
1. A Chromium-based browser (Google Chrome, Brave, Edge, Chromium, or Helium).
2. [Python 3.x](https://www.python.org/downloads/) installed and accessible on your system.

## Installation Instructions

Because this extension interacts with your local file system, installation requires setting up the browser extension and registering the local native messaging host. 

### Step 1: Download the Repository
Clone this repository to a permanent location on your hard drive. Do not move the folder after completing the setup, as the registry keys rely on absolute paths.

```bash
git clone [https://github.com/WyrdWonton/yt-downloader-extension.git](https://github.com/WyrdWonton/yt-downloader-extension.git)
```

### Step 2: Download yt-dlp
For security and size constraints, the `yt-dlp` executable is not included in this repository.
1. Download `yt-dlp.exe` from the official [yt-dlp GitHub releases page](https://github.com/yt-dlp/yt-dlp/releases).
2. Place `yt-dlp.exe` directly inside the cloned extension folder (in the same directory as `yt_dlp_host.py`).

### Step 3: Configure the Wrapper Script
By default, the Native Messaging Host is executed via a batch file to prevent Windows from improperly handling Python scripts.
1. Open `yt_dlp_wrapper.bat` in a text editor.
2. Ensure the script points to your local Python executable. If the command `python` is not in your system PATH, replace the word `python` with the absolute path to your `python.exe` (e.g., `"C:\Users\Username\AppData\Local\Programs\Python\Python311\python.exe"`).

### Step 4: Configure the Native Host JSON
The browser needs to know where the executable script is located.
1. Open `com.ytdownloader.host.json` in a text editor.
2. Update the `path` value to the absolute file path of your `yt_dlp_wrapper.bat` file. 
   * *Note: You must use double backslashes (`\\`) in JSON file paths on Windows.*
   * Example: `"H:\\Projects\\yt-downloader-extension\\yt_dlp_wrapper.bat"`

### Step 5: Register the Native Host in the Windows Registry
To authorize the browser to run the local script, you must add a registry key pointing to your JSON configuration file.

1. Press `Win + R`, type `regedit`, and press Enter.
2. Navigate to your browser's Native Messaging registry path. For standard Chromium or Google Chrome, navigate to:
   `HKEY_CURRENT_USER\Software\Google\Chrome\NativeMessagingHosts`
   *(If you are using Chromium or a fork like Helium, use `HKEY_CURRENT_USER\Software\Chromium\NativeMessagingHosts` or `HKEY_CURRENT_USER\Software\Helium\NativeMessagingHosts` respectively).*
3. Create a new Key named exactly: `com.ytdownloader.host`
4. Double-click the `(Default)` string value inside this new key.
5. Set its Data value to the absolute path of your `com.ytdownloader.host.json` file.
   * Example: `H:\Projects\yt-downloader-extension\com.ytdownloader.host.json`

### Step 6: Load the Extension into the Browser
1. Open your browser and navigate to the extensions page (`chrome://extensions/`).
2. Enable **Developer mode** (usually a toggle in the top right corner).
3. Click **Load unpacked** and select the folder containing this repository.
4. Once loaded, note the generated Extension ID.
5. Open `com.ytdownloader.host.json` and ensure the Extension ID in the `allowed_origins` array matches the one assigned by your browser.

## Usage
1. Navigate to any YouTube video or YouTube Short.
2. A red "Download" widget will appear beneath the video player (or in the bottom right corner for Shorts).
3. Click the widget, select your desired format and quality parameters.
4. Click Download. The file will be saved directly to your default Windows `Downloads` folder.

## Troubleshooting

If the download fails or the status indicator displays an error:
* **Check the Log:** The Python script generates a `host_log.txt` file in the extension directory. Open this file to view specific errors (e.g., missing dependencies, yt-dlp errors, or path issues).
* **Script Opens in IDE:** If clicking download opens a code editor instead of running the script, ensure your registry key points to the `.json` file, and the `.json` file points to the `.bat` wrapper, not the `.py` file directly.
* **File Not Found:** Ensure `yt-dlp.exe` is located in the exact same directory as the Python script.

## Disclaimer
This tool is for personal use. Users are responsible for complying with YouTube's Terms of Service and local copyright laws regarding the downloading of media.