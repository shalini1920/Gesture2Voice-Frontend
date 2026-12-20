
import { useEffect, useRef, useState } from "react";

import {
  LayoutDashboard,
  Hand,
  History,
  Settings,
  Mic,
  Camera,
  Activity,
  Volume2,
  Trash2,
  MessageSquare,
  Play,
  Square,
  RotateCcw
} from "lucide-react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const busyRef = useRef(false);
  const sequenceRef = useRef([]);
  const lastGestureRef = useRef("");
  const lastCandidateRef = useRef("");
  const candidateCountRef = useRef(0);

  const [page, setPage] = useState("dashboard");
  const [cameraActive, setCameraActive] = useState(false);
  const [textOutput, setTextOutput] = useState("");
  const [prediction, setPrediction] = useState("Waiting...");
  const [confidence, setConfidence] = useState(0);
  const [detected, setDetected] = useState(false);

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("gestureHistory")) || [];
    } catch {
      return [];
    }
  });

  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [speechRate, setSpeechRate] = useState(0.9);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.65);

  // Load available system voices
  useEffect(() => {
    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);

      if (availableVoices.length > 0 && !selectedVoice) {
        const femaleVoice = availableVoices.find((voice) =>
          /heera|zira|female/i.test(voice.name)
        );

        setSelectedVoice(
          femaleVoice ? femaleVoice.name : availableVoices[0].name
        );
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [selectedVoice]);

  // Save history whenever it changes
  useEffect(() => {
    localStorage.setItem("gestureHistory", JSON.stringify(history));
  }, [history]);

  // Stop camera when component is closed
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const resetRecognition = async () => {
    sequenceRef.current = [];
    lastGestureRef.current = "";
    lastCandidateRef.current = "";
    candidateCountRef.current = 0;

    try {
      await fetch(`${API_URL}/reset`, { method: "POST" });
    } catch (error) {
      console.error("Reset error:", error);
    }
  };

  const startCamera = async () => {
    try {
      await resetRecognition();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: 640,
          height: 360
        },
        audio: false
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
      setPrediction("Waiting...");
      setConfidence(0);
      setDetected(false);
    } catch (error) {
      alert("Unable to access camera. Please check camera permissions.");
      console.error(error);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraActive(false);
    setDetected(false);
    setPrediction("Camera stopped");
    setConfidence(0);

    resetRecognition();
  };

  const speakText = (text) => {
    if (!text.trim()) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = voices.find((item) => item.name === selectedVoice);

    if (voice) {
      utterance.voice = voice;
    }

    utterance.lang = voice?.lang || "en-IN";
    utterance.rate = Number(speechRate);
    utterance.pitch = 1.15;

    window.speechSynthesis.speak(utterance);
  };

  const addToHistory = (gesture, confidenceValue) => {
    const record = {
      id: Date.now(),
      gesture,
      confidence: confidenceValue,
      time: new Date().toLocaleString()
    };

    setHistory((previous) => [record, ...previous]);
  };

  const clearText = () => {
    setTextOutput("");
    window.speechSynthesis.cancel();
  };

  const confirmGesture = (gesture, confidenceValue) => {
    if (!gesture || gesture === "unknown") return;

    if (lastGestureRef.current === gesture) return;

    lastGestureRef.current = gesture;

    setTextOutput((previous) =>
      previous ? `${previous} ${gesture}` : gesture
    );

    addToHistory(gesture, confidenceValue);
  };

  const drawSkeleton = (landmarks, connections) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    if (!landmarks || landmarks.length === 0) return;

    ctx.lineWidth = 3;
    ctx.strokeStyle = "#a78bfa";
    ctx.fillStyle = "#ffffff";

    if (connections) {
      connections.forEach((connection) => {
        const start = landmarks[connection[0]];
        const end = landmarks[connection[1]];

        if (!start || !end) return;

        ctx.beginPath();
        ctx.moveTo((1 - start.x) * width, start.y * height);
        ctx.lineTo((1 - end.x) * width, end.y * height);
        ctx.stroke();
      });
    }

    landmarks.forEach((point) => {
      ctx.beginPath();
      ctx.arc(
        (1 - point.x) * width,
        point.y * height,
        4,
        0,
        2 * Math.PI
      );
      ctx.fill();
    });
  };

  // Send camera frames to the backend
  useEffect(() => {
    if (!cameraActive) return;

    const interval = setInterval(async () => {
      if (busyRef.current) return;

      const video = videoRef.current;

      if (!video || video.readyState < 2) return;

      busyRef.current = true;

      try {
        const captureCanvas = document.createElement("canvas");
        captureCanvas.width = 640;
        captureCanvas.height = 360;

        const ctx = captureCanvas.getContext("2d");
        ctx.drawImage(video, 0, 0, 640, 360);

        const blob = await new Promise((resolve) =>
          captureCanvas.toBlob(resolve, "image/jpeg", 0.75)
        );

        if (!blob) return;

        const formData = new FormData();
        formData.append("file", blob, "frame.jpg");

        const response = await fetch(`${API_URL}/predict`, {
          method: "POST",
          body: formData
        });

        if (!response.ok) {
          throw new Error("Prediction request failed");
        }

        const data = await response.json();

        setDetected(Boolean(data.detected));

        drawSkeleton(data.landmarks, data.connections);

        if (!data.detected) {
          setPrediction("No hand detected");
          setConfidence(0);

          lastCandidateRef.current = "";
          candidateCountRef.current = 0;
          lastGestureRef.current = "";

          return;
        }

        if (!data.ready || !data.gesture) {
          setPrediction("Analyzing gesture...");
          return;
        }

        const currentGesture = data.gesture;
        const currentConfidence = data.confidence || 0;

        setPrediction(currentGesture);
        setConfidence(currentConfidence);

        if (currentConfidence < confidenceThreshold) {
          lastCandidateRef.current = "";
          candidateCountRef.current = 0;
          return;
        }

        if (lastCandidateRef.current === currentGesture) {
          candidateCountRef.current += 1;
        } else {
          lastCandidateRef.current = currentGesture;
          candidateCountRef.current = 1;
        }

        // Confirm only after 3 consecutive matching predictions
        if (candidateCountRef.current >= 3) {
          confirmGesture(currentGesture, currentConfidence);
          candidateCountRef.current = 0;
        }
      } catch (error) {
        console.error("Prediction error:", error);
      } finally {
        busyRef.current = false;
      }
    }, 100);

    return () => clearInterval(interval);
  }, [cameraActive, confidenceThreshold]);

  const clearHistory = () => {
    if (window.confirm("Are you sure you want to clear all history?")) {
      setHistory([]);
    }
  };

  const testVoice = () => {
    speakText("Hello! Welcome to Gesture to Voice.");
  };

  const renderNavigation = () => (
    <aside className="sidebar">
      <div className="logo">
        <div className="logo-icon">
          <Hand size={25} />
        </div>
        <div>
          <h2>Gesture2Voice</h2>
          <span>Communication Platform</span>
        </div>
      </div>

      <div className="nav-section">
        <p className="nav-heading">MAIN MENU</p>

        <button
          className={`nav-link ${page === "dashboard" ? "active" : ""}`}
          onClick={() => setPage("dashboard")}
        >
          <LayoutDashboard size={19} />
          Dashboard
        </button>

        <button
          className={`nav-link ${page === "recognition" ? "active" : ""}`}
          onClick={() => setPage("recognition")}
        >
          <Hand size={19} />
          Recognition
        </button>

        <button
          className={`nav-link ${page === "history" ? "active" : ""}`}
          onClick={() => setPage("history")}
        >
          <History size={19} />
          History
        </button>

        <button
          className={`nav-link ${page === "settings" ? "active" : ""}`}
          onClick={() => setPage("settings")}
        >
          <Settings size={19} />
          Settings
        </button>
      </div>

      <div className="sidebar-bottom">
        <div className="profile">
          <div className="profile-avatar">S</div>
          <div>
            <h4>Shalini J</h4>
            <h6>Saranya</h6>
            <h6>Rukzar</h6>
            <span>Project Owner</span>
          </div>
        </div>
      </div>
    </aside>
  );

  const renderWorkspace = () => (
    <div className="workspace">
      <div className="camera-panel panel">
        <div className="panel-header">
          <div>
            <h3>
              <Camera size={19} /> Live Camera
            </h3>
            <p>Position your hands inside the camera frame</p>
          </div>

          <span className={`camera-status ${cameraActive ? "live" : ""}`}>
            {cameraActive ? "LIVE" : "OFFLINE"}
          </span>
        </div>

        <div className="camera-container">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="camera-video"
          />

          <canvas
            ref={canvasRef}
            width={640}
            height={360}
            className="skeleton-canvas"
          />

          {!cameraActive && (
            <div className="camera-placeholder">
              <Camera size={45} />
              <p>Camera is not active</p>
              <span>Start camera to recognize gestures</span>
            </div>
          )}
        </div>

        <div className="camera-controls">
          {!cameraActive ? (
            <button className="primary-btn" onClick={startCamera}>
              <Camera size={18} /> Start Camera
            </button>
          ) : (
            <button className="danger-btn" onClick={stopCamera}>
              <Square size={17} /> Stop Camera
            </button>
          )}

          <span className="detection-info">
            <span className={`status-dot ${detected ? "active" : ""}`} />
            {detected ? "Hand detected" : "Waiting for hand"}
          </span>
        </div>
      </div>

      <div className="right-panel">
        <div className="panel prediction-panel">
          <div className="panel-header">
            <div>
              <h3>
                <Activity size={19} /> Recognition Result
              </h3>
              <p>AI gesture prediction</p>
            </div>
          </div>

          <div className="prediction-result">
            <span className="result-label">PREDICTED GESTURE</span>
            <h2>{prediction}</h2>
            <div className="confidence-row">
              <span>Confidence</span>
              <strong>{(confidence * 100).toFixed(1)}%</strong>
            </div>

            <div className="confidence-track">
              <div
                className="confidence-fill"
                style={{
                  width: `${Math.min(confidence * 100, 100)}%`
                }}
              />
            </div>
          </div>
        </div>

        <div className="panel output-panel">
          <div className="panel-header">
            <div>
              <h3>
                <MessageSquare size={19} /> Text Output
              </h3>
              <p>Recognized gestures appear here</p>
            </div>

            <button className="icon-btn" onClick={clearText} title="Clear text">
              <Trash2 size={17} />
            </button>
          </div>

          <div className="text-output">
            {textOutput || "Your recognized text will appear here..."}
          </div>

          <div className="output-actions">
            <button
              className="primary-btn"
              disabled={!textOutput.trim()}
              onClick={() => speakText(textOutput)}
            >
              <Volume2 size={18} /> Speak Text
            </button>

            <button
              className="secondary-btn"
              onClick={clearText}
            >
              <RotateCcw size={17} /> Clear
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDashboard = () => (
    <>
      <div className="welcome-banner">
        <div>
          <span className="welcome-tag">AI-POWERED COMMUNICATION</span>
          <h1>Welcome to Gesture2Voice</h1>
          <p>
            Transform hand gestures into meaningful text and speech
            using real-time gesture recognition.
          </p>

          <button
            className="primary-btn"
            onClick={() => setPage("recognition")}
          >
            <Hand size={18} /> Start Recognition
          </button>
        </div>

        <div className="welcome-icon">
          <Hand size={85} />
        </div>
      </div>

      {renderWorkspace()}
    </>
  );

  const renderRecognition = () => (
    <>
      <div className="page-heading">
        <div>
          <h1>Gesture Recognition</h1>
          <p>Recognize your hand gestures in real time.</p>
        </div>
      </div>

      {renderWorkspace()}
    </>
  );

  const renderHistory = () => (
    <>
      <div className="page-heading">
        <div>
          <h1>Recognition History</h1>
          <p>View your previously recognized gestures.</p>
        </div>

        <button
          className="danger-btn"
          onClick={clearHistory}
          disabled={history.length === 0}
        >
          <Trash2 size={17} /> Clear History
        </button>
      </div>

      <div className="panel history-panel">
        <div className="panel-header">
          <div>
            <h3>
              <History size={19} /> Gesture Records
            </h3>
            <p>{history.length} recognized gestures</p>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="empty-state">
            <History size={42} />
            <h3>No history available</h3>
            <p>Start recognizing gestures to see your records here.</p>

            <button
              className="primary-btn"
              onClick={() => setPage("recognition")}
            >
              Start Recognition
            </button>
          </div>
        ) : (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Gesture</th>
                  <th>Confidence</th>
                  <th>Date & Time</th>
                </tr>
              </thead>

              <tbody>
                {history.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td>
                      <span className="gesture-badge">
                        {item.gesture}
                      </span>
                    </td>
                    <td>{(item.confidence * 100).toFixed(1)}%</td>
                    <td>{item.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );

  const renderSettings = () => (
    <>
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
          <p>Customize your voice and recognition preferences.</p>
        </div>
      </div>

      <div className="settings-grid">
        <div className="panel settings-panel">
          <div className="panel-header">
            <div>
              <h3>
                <Volume2 size={19} /> Voice Settings
              </h3>
              <p>Customize speech output</p>
            </div>
          </div>

          <div className="setting-item">
            <label htmlFor="voice-select">Select Voice</label>

            <select
              id="voice-select"
              value={selectedVoice}
              onChange={(event) => setSelectedVoice(event.target.value)}
            >
              {voices.map((voice) => (
                <option key={voice.name} value={voice.name}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>

            <small>
              Female voices are preferred when available on your system.
            </small>
          </div>

          <div className="setting-item">
            <div className="setting-label-row">
              <label htmlFor="speech-rate">Speech Rate</label>
              <strong>{Number(speechRate).toFixed(1)}x</strong>
            </div>

            <input
              id="speech-rate"
              type="range"
              min="0.5"
              max="1.5"
              step="0.1"
              value={speechRate}
              onChange={(event) => setSpeechRate(event.target.value)}
            />

            <small>Adjust how quickly the voice speaks.</small>
          </div>

          <button className="primary-btn" onClick={testVoice}>
            <Play size={17} /> Test Voice
          </button>
        </div>

        <div className="panel settings-panel">
          <div className="panel-header">
            <div>
              <h3>
                <Settings size={19} /> Recognition Settings
              </h3>
              <p>Adjust prediction sensitivity</p>
            </div>
          </div>

          <div className="setting-item">
            <div className="setting-label-row">
              <label htmlFor="confidence">
                Confidence Threshold
              </label>
              <strong>
                {(confidenceThreshold * 100).toFixed(0)}%
              </strong>
            </div>

            <input
              id="confidence"
              type="range"
              min="0.4"
              max="0.95"
              step="0.05"
              value={confidenceThreshold}
              onChange={(event) =>
                setConfidenceThreshold(Number(event.target.value))
              }
            />

            <small>
              Predictions below this confidence level will not be added
              to your text.
            </small>
          </div>

          <div className="setting-note">
            <Hand size={20} />
            <p>
              Recognition requires three consecutive matching predictions
              before a gesture is added to the output.
            </p>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="app-container">
      {renderNavigation()}

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="topbar-label">GESTURE2VOICE /</span>
            <strong>
              {page.charAt(0).toUpperCase() + page.slice(1)}
            </strong>
          </div>

          <div className="topbar-right">
            <span className="status-dot active" />
            <span>AI System</span>
          </div>
        </header>

        <div className="page-content">
          {page === "dashboard" && renderDashboard()}
          {page === "recognition" && renderRecognition()}
          {page === "history" && renderHistory()}
          {page === "settings" && renderSettings()}
        </div>
      </main>
    </div>
  );
}

export default App;
