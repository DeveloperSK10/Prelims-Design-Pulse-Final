import React, { useEffect, useState } from "react";
import "./Dashboard.css"; // Import CSS

export default function Dashboard() {
  const [participantsCount, setParticipantsCount] = useState(0);
  const [questionsCount, setQuestionsCount] = useState(0);
  const [quizStatus, setQuizStatus] = useState("Inactive");

  useEffect(() => {
    // Fetch DesignPulse participants count
    fetch("http://localhost:5000/api/designpulse/teams")
      .then((res) => res.json())
      .then((data) => setParticipantsCount(data.length))
      .catch((err) => console.error("❌ Error fetching participants:", err));

    // Fetch DesignPulse questions count
    fetch("http://localhost:5000/api/designpulse/questions")
      .then((res) => res.json())
      .then((data) => setQuestionsCount(data.length))
      .catch((err) => console.error("❌ Error fetching questions:", err));

    // Fetch DesignPulse quiz status
    fetch("http://localhost:5000/api/designpulse/quizstatus")
      .then((res) => res.json())
      .then((data) => setQuizStatus(data.isActive ? "Active" : "Inactive"))
      .catch((err) => console.error("❌ Error fetching quiz status:", err));
  }, []);

  return (
    <div className="dashboard">
      <h2 className="dashboard-title">📊 DesignPulse Dashboard</h2>
      <div className="card-container">
        <div className="card">
          <h3>Teams</h3>
          <p>{participantsCount}</p>
        </div>
        <div className="card">
          <h3>Questions</h3>
          <p>{questionsCount}</p>
        </div>
        <div className={`card ${quizStatus === "Active" ? "active" : "inactive"}`}>
          <h3>Quiz Status</h3>
          <p>{quizStatus}</p>
        </div>
      </div>
    </div>
  );
}
