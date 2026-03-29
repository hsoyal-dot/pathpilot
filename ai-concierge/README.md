# AI Welcome Concierge

A clean, minimal Single-Page Application (SPA) built with plain HTML, Tailwind CSS, and Vanilla JavaScript. 
It features voice input, text-to-speech, and integrates with the Gemini API to act as an "ET Welcome Concierge".

## Features
- **Modern Chat UI**: Clean, minimal, and responsive design with smooth animations.
- **Voice Support**: 
  - Click the microphone icon to speak your message (uses Web Speech API).
  - ET responds with voice output (uses `window.speechSynthesis`).
- **Smart AI Concierge**: ET interacts with you naturally to gather your Goal, Experience, Time availability, and Interests safely asking one question at a time.
- **Dynamic Output**: Once all information is gathered, ET generates a personalized profile, a recommended path, and suggested products cleanly displayed in the UI.

## How to Run
Since this project uses plain HTML/JS/CSS and fetches data directly from the client, you can simply open the `index.html` file in your browser to start using it.

**Option 1: Direct Open**
1. Double-click `index.html` or drag it into your web browser (Chrome/Edge recommended for best Web Speech API support).

**Option 2: Local Server (Recommended for mic permissions)**
1. Open a terminal in this folder.
2. Run a simple local server, for example: `python3 -m http.server 8000` or `npx serve`.
3. Open `http://localhost:8000` in your browser.

## Adding your Gemini API Key
When you first open the app, a welcome screen will prompt you to enter your Gemini API Key.
1. Get an API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Paste it into the input field on the welcome screen.
3. Click **Start Conversation**.
*Note: Your API key is only stored locally in memory for the duration of the session and is never sent anywhere else.*

## Structure
- `index.html`: The core Application layout, tailwind import, and structure.
- `style.css`: Custom animations and specific styling for chat bubbles and typing indicators.
- `app.js`: The core logic for Chat history, Gemini API integration, and Web Speech capabilities.
