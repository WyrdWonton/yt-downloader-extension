import sys
import json
import struct
import subprocess
import os
import traceback

LOG_FILE = os.path.join(os.path.dirname(__file__), "host_log.txt")

def log(msg):
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(str(msg) + "\n")

def read_message():
    raw_length = sys.stdin.buffer.read(4)
    if len(raw_length) == 0:
        sys.exit(0)
    msg_length = struct.unpack('@I', raw_length)[0]
    message = sys.stdin.buffer.read(msg_length).decode('utf-8')
    return json.loads(message)

def send_message(message):
    try:
        encoded_content = json.dumps(message).encode('utf-8')
        sys.stdout.buffer.write(struct.pack('@I', len(encoded_content)))
        sys.stdout.buffer.write(encoded_content)
        sys.stdout.buffer.flush()
    except Exception as e:
        log(f"Error sending message: {e}")

def main():
    log("--- Host Started ---")
    
    # 1. Force Python to use the yt-dlp.exe located in the exact same folder as this script
    current_dir = os.path.dirname(os.path.abspath(__file__))
    yt_dlp_path = os.path.join(current_dir, "yt-dlp.exe")
    
    downloads_dir = os.path.join(os.path.expanduser('~'), 'Downloads')
    output_template = os.path.join(downloads_dir, '%(title)s.%(ext)s')

    while True:
        try:
            msg = read_message()
            log(f"Received request: {msg}")
            
            vid = msg.get('videoId')
            fmt = msg.get('format')
            res = msg.get('resolution')
            fps = msg.get('fps')
            abr = msg.get('audioBitrate')

            url = f"https://www.youtube.com/watch?v={vid}"

            # 2. Check if yt-dlp.exe actually exists before trying to run it
            if not os.path.exists(yt_dlp_path):
                raise FileNotFoundError(f"Could not find yt-dlp.exe at {yt_dlp_path}. Please place it in the extension folder.")

            if fmt == 'mp3':
                cmd = [yt_dlp_path, '-x', '--audio-format', 'mp3', '--audio-quality', f'{abr}K', '-o', output_template, url]
            else:
                fps_flag = f"[fps<={fps}]" if fps and fps != 'any' else ""
                format_str = f"bestvideo[height<={res}]{fps_flag}+bestaudio/best[height<={res}]"
                cmd = [yt_dlp_path, '-f', format_str, '--merge-output-format', 'mp4', '-o', output_template, url]

            log(f"Executing: {' '.join(cmd)}")
            
            # 3. Run safely without shell=True to ensure arguments are passed correctly
            result = subprocess.run(cmd, capture_output=True, text=True)

            if result.returncode == 0:
                log("Download successful.")
                send_message({"status": "success"})
            else:
                log(f"yt-dlp error: {result.stderr.strip()}")
                send_message({"status": "error", "error": result.stderr.strip()})

        except Exception as e:
            error_msg = traceback.format_exc()
            log(f"Fatal error in host: {error_msg}")
            send_message({"status": "error", "error": str(e)})

if __name__ == '__main__':
    main()