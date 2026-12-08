# RateMyFountain
A website allowing one to locate and rate water fountains with a map.

## Open the site on a phone

To view the development server from a phone on the same Wi-Fi network:

1. On your computer, open PowerShell in this project folder.
2. Start Flask with `python app.py` (or activate your virtual environment first if needed).
3. Find your computer's local IPv4 address with `ipconfig` and look for the Wi-Fi adapter's **IPv4 Address** (for example, `192.168.1.25`).
4. On your phone, connected to the same Wi-Fi, open `http://192.168.1.25:5000`, replacing the example address with your computer's address.

If Windows asks whether Python may communicate on private networks, allow it. Keep the computer and Flask server running while you use the site. Location access may require HTTPS on some mobile browsers; map and fountain features work without it.
