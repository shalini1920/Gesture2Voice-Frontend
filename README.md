# Gesture2Voice – Frontend

A React-based web application that provides a real-time interface for recognizing Indian Sign Language (ISL) hand gestures and converting them into text and speech.

## 🌟 Project Overview

Gesture2Voice aims to make communication more accessible by translating recognized hand gestures into readable text and spoken output.

The frontend connects to a FastAPI backend powered by a trained deep-learning model to perform gesture recognition.

## ✨ Features

- **Real-Time Gesture Recognition** – Recognizes hand gestures through a webcam.
- **Live Camera Preview** – Displays camera input with hand landmark visualization.
- **Text Conversion** – Displays recognized gestures as text.
- **Female Voice Output** – Converts recognized words into speech.
- **Recognition Dashboard** – Provides an interactive recognition interface.
- **History** – View previously recognized words.
- **Settings** – Manage application preferences.
- **Responsive UI** – Modern dark-themed interface.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| Vite | Development and build tool |
| JavaScript | Application logic |
| CSS3 | Styling and layout |
| Lucide React | Icons |
| Browser Speech Synthesis | Text-to-speech |
| FastAPI | Backend API integration |

## 🏗️ Project Architecture

```text
Gesture2Voice
│
├── Frontend (React + Vite)
│   ├── Camera Interface
│   ├── Gesture Recognition UI
│   ├── Recognition History
│   └── Settings
│
└── Backend (FastAPI)
    ├── MediaPipe
    ├── TensorFlow / Keras
    └── Trained LSTM Model
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/shalini1920/Gesture2Voice-Frontend.git
```

### 2. Navigate to the project directory

```bash
cd Gesture2Voice-Frontend
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure the backend URL

Create a `.env` file in the project root:

```env
VITE_API_URL=http://127.0.0.1:8000
```

For production, configure the deployed backend URL through your hosting provider's environment variables.

### 5. Start the development server

```bash
npm run dev
```

Open the local URL provided by Vite in your browser.

## 🌐 Live Deployment

- **Frontend:** https://gesture2voice-frontend.onrender.com
- **Backend:** https://gesture2voice-backend.onrender.com

## 🧠 Backend Integration

The frontend communicates with a FastAPI backend that uses:

- MediaPipe for hand landmark detection.
- TensorFlow/Keras for gesture classification.
- LSTM architecture for sequential gesture recognition.
- FastAPI for prediction API endpoints.

## 👩‍💻 Project Team

**Shalini J & Saranya**

## 🎯 Project Objective

To develop an accessible, real-time sign language recognition application that bridges communication gaps by converting hand gestures into text and speech.

---

**Gesture2Voice – Turning Gestures into Words and Words into Voice.** ❤️
