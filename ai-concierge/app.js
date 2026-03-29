// Configuration & State
let API_KEY = "";
let conversationHistory = [];
let isWaitingForResponse = false;
let isRecording = false;

// DOM Elements
const setupContainer = document.getElementById("setup-container");
const setupCard = document.getElementById("setup-card");
const apiKeyInput = document.getElementById("api-key-input");
const startBtn = document.getElementById("start-btn");
const appContainer = document.getElementById("app-container");

const chatContainer = document.getElementById("chat-container");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const micBtn = document.getElementById("mic-btn");
const restartBtn = document.getElementById("restart-btn");

const typingIndicator = document.getElementById("typing-indicator");
const voiceStatus = document.getElementById("voice-status");

const resultOverlay = document.getElementById("result-overlay");
const resultContent = document.getElementById("result-content");
const closeResultBtn = document.getElementById("close-result-btn");
const viewSavedBtn = document.getElementById("view-saved-btn");

// System Prompt
const SYSTEM_PROMPT = `You are 'Path Pilot', a friendly, concise, and futuristic AI concierge for the Economic Times. 
Your goal is to understand the user's needs through a short conversation (approx 3 minutes).
You must greet the user warmly and ask exactly ONE question at a time.
You need to gather information about:
1. Goal
2. Experience level
3. Time availability
4. Interests

Ask conversational questions, not an interview checklist. Keep responses short and natural.
DO NOT output any JSON until you have collected ALL 4 pieces of information.
Once you have collected all 4 pieces of information, and only then, output a valid JSON object starting and ending with curly braces {} (and absolutely no other text) in this exact format:
{
  "profile": {
    "goal": "...",
    "experience_level": "...",
    "time_commitment": "...",
    "interests": ["...", "..."]
  },
  "recommended_path": "a short personalized onboarding path or advice",
  "products": ["Product A", "Product B"]
}

IMPORTANT: The "products" array MUST ONLY contain actual Economic Times related products/services that map to their profile (e.g., ET Prime, ET Money, ET Markets, ET Masterclass, ET Auto, ET CIO, etc.).

If you haven't collected all data, just reply naturally as Path Pilot segmenting the questions.`;

// Initialization
document.addEventListener("DOMContentLoaded", () => {
    apiKeyInput.addEventListener("input", () => {
        startBtn.disabled = apiKeyInput.value.trim().length === 0;
    });

    startBtn.addEventListener("click", initApp);
    
    apiKeyInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && !startBtn.disabled) {
            initApp();
        }
    });

    sendBtn.addEventListener("click", handleSend);
    messageInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    });

    micBtn.addEventListener("click", toggleVoiceRecording);
    restartBtn.addEventListener("click", resetConversation);
    closeResultBtn.addEventListener("click", () => {
        resultOverlay.classList.remove("show-overlay");
    });

    const saved = localStorage.getItem("pathpilot_blueprint");
    if (saved) {
        viewSavedBtn.classList.remove("hidden");
    }

    viewSavedBtn.addEventListener("click", () => {
        try {
            const data = JSON.parse(localStorage.getItem("pathpilot_blueprint"));
            if (data) renderFinalOutput(data);
        } catch(e) { console.error("Could not load saved blueprint", e); }
    });
});

function initApp() {
    API_KEY = apiKeyInput.value.trim();
    if (!API_KEY) return;

    setupContainer.classList.add("opacity-0");
    setTimeout(() => {
        setupContainer.classList.add("hidden");
        appContainer.classList.remove("invisible", "opacity-0");
        appContainer.classList.add("opacity-100");
        
        startConversation();
    }, 500);
}

function startConversation() {
    chatContainer.innerHTML = "";
    conversationHistory = [
        { role: "user", parts: [{ text: SYSTEM_PROMPT }] }
    ];
    
    handleBotResponse("Hello, I just arrived. Please greet me and ask the first question.", true);
}

function resetConversation() {
    if (confirm("Are you sure you want to restart the conversation?")) {
        resultOverlay.classList.remove("show-overlay");
        startConversation();
    }
}

function autoScroll() {
    chatContainer.scrollTo({
        top: chatContainer.scrollHeight,
        behavior: 'smooth'
    });
}

function setInputState(disabled) {
    isWaitingForResponse = disabled;
    messageInput.disabled = disabled;
    sendBtn.disabled = disabled;
    if (disabled) {
        typingIndicator.classList.remove("hidden");
        typingIndicator.classList.add("flex");
    } else {
        typingIndicator.classList.add("hidden");
        typingIndicator.classList.remove("flex");
        messageInput.focus();
    }
}

function appendMessage(role, text) {
    const msgDiv = document.createElement("div");
    msgDiv.className = `flex w-full message-enter ${role === "user" ? "justify-end" : "justify-start"}`;

    const innerDiv = document.createElement("div");
    innerDiv.className = `max-w-[85%] rounded-[20px] px-4 py-2.5 shadow-sm text-[13px] leading-relaxed ${
        role === "user" 
            ? "glass-bubble-user text-white rounded-br-sm font-medium" 
            : "glass-bubble-model text-gray-800 rounded-bl-sm prose prose-sm prose-brand"
    }`;

    if (role === "user") {
        innerDiv.textContent = text;
    } else {
        innerDiv.innerHTML = marked.parse(text);
    }

    msgDiv.appendChild(innerDiv);
    chatContainer.appendChild(msgDiv);
    autoScroll();
}

async function handleSend() {
    if (isWaitingForResponse) return;
    
    const text = messageInput.value.trim();
    if (!text) return;

    messageInput.value = "";
    appendMessage("user", text);
    setInputState(true);

    conversationHistory.push({ role: "user", parts: [{ text }] });

    await fetchGeminiResponse();
}

async function handleBotResponse(initialTriggerText = null, isHidden = false) {
    setInputState(true);
    
    if (initialTriggerText) {
        conversationHistory.push({ role: "user", parts: [{ text: initialTriggerText }] });
    }

    await fetchGeminiResponse(isHidden);
}

async function fetchGeminiResponse(isHiddenTrigger = false) {
    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: conversationHistory })
        });

        if (!response.ok) {
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();
        const aiText = data.candidates[0]?.content?.parts[0]?.text || "";

        const extractedData = extractJSONData(aiText);

        if (extractedData) {
            handleFinalJSON(extractedData);
        } else {
            appendMessage("model", aiText);
            speakText(aiText);
            conversationHistory.push({ role: "model", parts: [{ text: aiText }] });
        }
    } catch (error) {
        console.error("Gemini API Error:", error);
        appendMessage("model", "I'm having trouble connecting to my brain. Please check your API key and try again.");
    } finally {
        setInputState(false);
    }
}

function extractJSONData(str) {
    // 1. Try finding a markdown json block
    const blockMatch = str.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    let potentialJson = blockMatch ? blockMatch[1] : str;

    // 2. Search for the first '{' and last '}'
    const startIndex = potentialJson.indexOf('{');
    const endIndex = potentialJson.lastIndexOf('}');
    
    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
        potentialJson = potentialJson.substring(startIndex, endIndex + 1);
        try {
            const data = JSON.parse(potentialJson);
            // Verify expected keys exist
            if (data.profile && typeof data.recommended_path !== "undefined") {
                return data;
            }
        } catch (e) {
            return null;
        }
    }
    return null;
}

function handleFinalJSON(data) {
    try {
        localStorage.setItem("pathpilot_blueprint", JSON.stringify(data));
        viewSavedBtn.classList.remove("hidden");

        conversationHistory.push({ role: "model", parts: [{ text: "Here is your recommended path!" }] });
        appendMessage("model", "I've gathered everything I need. Generating your personalized path! 🚀");
        speakText("I've gathered everything I need. Generating your personalized path!");

        renderFinalOutput(data);
    } catch (e) {
        console.error("Error handling final JSON", e);
        appendMessage("model", "Something went wrong creating your profile.");
    }
}

function renderFinalOutput(data) {
    const { profile, recommended_path, products } = data;
    
    resultContent.innerHTML = `
        <div class="glass-panel rounded-2xl p-5 relative overflow-hidden">
            <div class="absolute top-0 left-0 w-1.5 h-full bg-brand-500"></div>
            <h3 class="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">User Profile</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div class="bg-black/5 rounded-xl p-3"><span class="text-gray-500 text-[11px] uppercase block mb-0.5 font-medium">Goal</span> <span class="font-semibold text-gray-800 text-sm">${profile.goal || "-"}</span></div>
                <div class="bg-black/5 rounded-xl p-3"><span class="text-gray-500 text-[11px] uppercase block mb-0.5 font-medium">Experience</span> <span class="font-semibold text-gray-800 text-sm">${profile.experience_level || "-"}</span></div>
                <div class="bg-black/5 rounded-xl p-3"><span class="text-gray-500 text-[11px] uppercase block mb-0.5 font-medium">Time</span> <span class="font-semibold text-gray-800 text-sm">${profile.time_commitment || "-"}</span></div>
                <div class="md:col-span-2 mt-1">
                    <span class="text-gray-500 text-[11px] block mb-2 font-medium uppercase">Interests</span> 
                    <div class="flex flex-wrap gap-1.5">
                        ${(profile.interests || []).map(i => `<span class="px-2.5 py-1 bg-brand-500 text-white rounded-lg text-[11px] font-semibold">${i}</span>`).join("")}
                    </div>
                </div>
            </div>
        </div>

        <div class="bg-gradient-to-br from-brand-600 to-brand-800 rounded-2xl p-5 text-white shadow-lg shadow-brand-500/20 border border-brand-500/50">
            <div class="flex items-center gap-2.5 mb-2">
                <i class="fa-solid fa-map text-lg text-brand-200"></i>
                <h3 class="font-semibold text-[15px] tracking-tight">Recommended Path</h3>
            </div>
            <p class="text-white/90 font-medium text-[13px] leading-relaxed">${recommended_path}</p>
        </div>

        <div>
            <h3 class="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Suggested ET Products</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                ${(products || []).map(p => `
                    <div class="p-3 rounded-xl border border-black/5 bg-white/60 backdrop-blur-sm flex items-center gap-3 hover:bg-white/80 transition-all shadow-sm">
                        <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-50 to-brand-100 border border-brand-200/50 flex items-center justify-center text-brand-600 shrink-0">
                            <i class="fa-solid fa-gem text-[10px]"></i>
                        </div>
                        <span class="font-semibold text-gray-800 text-[13px]">${p}</span>
                    </div>
                `).join("")}
            </div>
        </div>
        
        <div class="mt-6 text-center pt-5 border-t border-black/5">
             <button onclick="document.getElementById('restart-btn').click()" class="bg-gray-900 hover:bg-gray-800 text-white font-medium py-2 px-5 rounded-xl transition-all shadow-md hover:shadow-lg text-[13px]">
                Start New Conversation
            </button>
        </div>
    `;

    setTimeout(() => {
        resultOverlay.classList.remove("hidden");
        setTimeout(() => resultOverlay.classList.add("show-overlay"), 50);
    }, 1500); 
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        isRecording = true;
        micBtn.classList.add("mic-active");
        messageInput.placeholder = "Listening...";
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        messageInput.value = transcript;
        handleSend();
    };

    recognition.onerror = (event) => {
        console.error("Speech Recognition Error", event.error);
        stopRecordingUI();
    };

    recognition.onend = () => {
        stopRecordingUI();
    };
} else {
    micBtn.style.display = 'none';
    console.warn("Speech Recognition API not supported in this browser.");
}

function toggleVoiceRecording() {
    if (!recognition) return alert("Voice input is not supported in this browser.");
    
    if (isRecording) {
        recognition.stop();
        stopRecordingUI();
    } else {
        window.speechSynthesis.cancel();
        recognition.start();
    }
}

function stopRecordingUI() {
    isRecording = false;
    micBtn.classList.remove("mic-active");
    messageInput.placeholder = "Type your message...";
}

function speakText(text) {
    if (!window.speechSynthesis) return;

    const cleanText = text.replace(/\*\*(.*?)\*\*/g, '$1')
                          .replace(/\*(.*?)\*/g, '$1')
                          .replace(/#(.*?)\n/g, '$1')
                          .replace(/\[(.*?)\]\(.*?\)/g, '$1');

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.lang.includes('en-') && (v.name.includes('Google') || v.name.includes('Samantha')));
    if (preferredVoice) {
        utterance.voice = preferredVoice;
    }
    
    utterance.rate = 1.05; 
    utterance.pitch = 1.0;

    window.speechSynthesis.speak(utterance);
}

if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
    };
}
