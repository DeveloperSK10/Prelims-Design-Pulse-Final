// ============================
// Imports & Setup
// ============================
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config();
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// ============================
// MongoDB Connection
// ============================
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error("❌ MongoDB Error:", err));

// ============================
// Schemas & Models
// ============================

// 👉 DesignPulse Question Schema
const designPulseQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    answers: [
      {
        text: { type: String, required: true },
        isCorrect: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);
const DesignPulseQuestion = mongoose.model(
  "DesignPulseQuestion",
  designPulseQuestionSchema
);

// 👉 DesignPulse Team Schema (2 members per team)
const designPulseTeamSchema = new mongoose.Schema(
  {
    teamName: { type: String, required: true, unique: true },
    college: { type: String, required: true },
    department: { type: String },
    member1: {
      name: { type: String, required: true },
      mobile: { type: String, required: true },
    },
    member2: {
      name: { type: String, required: true },
      mobile: { type: String, required: true },
    },
    // ✅ Add quiz lock flag
    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);
designPulseTeamSchema.index({ teamName: 1 }, { unique: true });
designPulseTeamSchema.index({ "member1.mobile": 1 });
designPulseTeamSchema.index({ "member2.mobile": 1 });

const DesignPulseTeam = mongoose.model("DesignPulseTeam", designPulseTeamSchema);

// 👉 DesignPulse Quiz Status Schema
const designPulseQuizStatusSchema = new mongoose.Schema(
  {
    isActive: { type: Boolean, default: false },
    updatedBy: { type: String },
  },
  { timestamps: true }
);
const DesignPulseQuizStatus = mongoose.model(
  "DesignPulseQuizStatus",
  designPulseQuizStatusSchema
);

// 👉 DesignPulse Quiz Record Schema
const designPulseQuizRecordSchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DesignPulseTeam",
      required: true,
      unique: true,
    },
    teamName: { type: String, required: true },
    college: { type: String, required: true },
    department: { type: String },
    member1: {
      name: { type: String, required: true },
      mobile: { type: String, required: true },
    },
    member2: {
      name: { type: String, required: true },
      mobile: { type: String, required: true },
    },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
  },
  { timestamps: true }
);
designPulseQuizRecordSchema.index({ score: -1, createdAt: 1 });
const DesignPulseQuizRecord = mongoose.model(
  "DesignPulseQuizRecord",
  designPulseQuizRecordSchema
);

// ============================
// Routes
// ============================

// --- Questions ---
app.post("/api/designpulse/questions", async (req, res) => {
  try {
    const { question, answers } = req.body;
    if (!question || !Array.isArray(answers) || answers.length === 0) {
      return res
        .status(400)
        .json({ message: "Invalid data: question & answers required" });
    }
    const hasAtLeastOneCorrect = answers.some((a) => a?.isCorrect === true);
    if (!hasAtLeastOneCorrect) {
      return res
        .status(400)
        .json({ message: "At least one correct answer is required" });
    }

    const newQuestion = new DesignPulseQuestion({ question, answers });
    await newQuestion.save();
    res.status(201).json({ message: "Question added", data: newQuestion });
  } catch (err) {
    console.error("❌ Add question error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/designpulse/questions", async (_, res) => {
  try {
    const list = await DesignPulseQuestion.find();
    res.json(list);
  } catch (err) {
    console.error("❌ Fetch questions error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/designpulse/questions/random/:count", async (req, res) => {
  try {
    const size = Number.parseInt(req.params.count, 10) || 1;
    const sample = await DesignPulseQuestion.aggregate([{ $sample: { size } }]);
    res.json(sample);
  } catch (err) {
    console.error("❌ Random questions error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// --- Quiz Status ---
app.get("/api/designpulse/quizstatus", async (_, res) => {
  try {
    let status = await DesignPulseQuizStatus.findOne();
    if (!status) status = await new DesignPulseQuizStatus({ isActive: false }).save();
    res.json(status);
  } catch (err) {
    console.error("❌ Quiz status error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.post("/api/designpulse/quizstatus", async (req, res) => {
  try {
    let status = await DesignPulseQuizStatus.findOne();
    if (!status) status = new DesignPulseQuizStatus(req.body);
    else Object.assign(status, req.body);
    await status.save();
    res.json(status);
  } catch (err) {
    console.error("❌ Set quiz status error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// --- Teams ---
app.post("/api/designpulse/team/register", async (req, res) => {
  try {
    const { teamName, college, department, member1, member2 } = req.body;
    if (!teamName || !college || !member1 || !member2) {
      return res
        .status(400)
        .json({ message: "Team name, college, and 2 members are required" });
    }

    const existing = await DesignPulseTeam.findOne({ teamName });
    if (existing) return res.status(400).json({ message: "Team already exists" });

    const newTeam = new DesignPulseTeam({
      teamName,
      college,
      department,
      member1,
      member2,
    });
    await newTeam.save();
    res.status(201).json({ message: "Team registered", data: newTeam });
  } catch (err) {
    console.error("❌ Team register error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/designpulse/teams", async (_, res) => {
  try {
    res.json(await DesignPulseTeam.find());
  } catch (err) {
    console.error("❌ Fetch teams error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// --- Quiz Records ---
app.post("/api/designpulse/submit", async (req, res) => {
  try {
    const { teamId, answers } = req.body;

    if (!teamId || !Array.isArray(answers)) {
      return res
        .status(400)
        .json({ message: "Bad Request: teamId and answers (array) are required" });
    }

    // Enforce quiz is active
    const status = await DesignPulseQuizStatus.findOne();
    if (!status?.isActive) {
      return res.status(403).json({ message: "Quiz is not active" });
    }

    // Enforce single submission per team
    const already = await DesignPulseQuizRecord.findOne({ teamId });
    if (already) {
      return res.status(400).json({ message: "Quiz already submitted" });
    }

    const team = await DesignPulseTeam.findById(teamId);
    if (!team) return res.status(404).json({ message: "Team not found" });

    // Score calculation
    let score = 0;
    let counted = 0;

    for (const ans of answers) {
      const qId = ans?.questionId;
      const selected = ans?.selectedAnswer;
      if (!qId || typeof selected !== "string") continue;

      const question = await DesignPulseQuestion.findById(qId);
      if (!question) continue;

      const correct = question.answers.find((a) => a.isCorrect);
      if (correct) {
        counted += 1;
        if (correct.text === selected) score += 1;
      }
    }

    const totalQuestions = counted;

    const record = new DesignPulseQuizRecord({
      teamId,
      teamName: team.teamName,
      college: team.college,
      department: team.department,
      member1: team.member1,
      member2: team.member2,
      score,
      totalQuestions,
    });

    await record.save();
    res.json({ message: "Team record saved", record });
  } catch (err) {
    if (err?.code === 11000 && err?.keyPattern?.teamId) {
      return res.status(400).json({ message: "Quiz already submitted" });
    }
    console.error("❌ Submit error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/designpulse/quizrecords", async (_, res) => {
  try {
    const list = await DesignPulseQuizRecord.find().sort({ score: -1, createdAt: 1 });
    res.json(list);
  } catch (err) {
    console.error("❌ Fetch quizrecords error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/designpulse/quizrecords/top10", async (_, res) => {
  try {
    const list = await DesignPulseQuizRecord.find().sort({ score: -1, createdAt: 1 }).limit(10);
    const shaped = list.map((s, i) => ({
      rank: i + 1,
      teamName: s.teamName,
      college: s.college,
      department: s.department,
      member1: s.member1,
      member2: s.member2,
      score: s.score,
      totalQuestions: s.totalQuestions,
    }));
    res.json(shaped);
  } catch (err) {
    console.error("❌ Fetch quizrecords error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/designpulse/quizrecords/exists/:teamId", async (req, res) => {
  try {
    const { teamId } = req.params;
    const rec = await DesignPulseQuizRecord.findOne({ teamId });
    res.json({ exists: !!rec });
  } catch (err) {
    console.error("❌ Exists check error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/designpulse/quizrecords/rank/:teamId", async (req, res) => {
  try {
    const { teamId } = req.params;
    const target = await DesignPulseQuizRecord.findOne({ teamId });
    if (!target) return res.status(404).json({ message: "No submission for this team" });

    const betterCount = await DesignPulseQuizRecord.countDocuments({
      $or: [
        { score: { $gt: target.score } },
        { score: target.score, createdAt: { $lt: target.createdAt } },
      ],
    });

    const rank = betterCount + 1;
    res.json({ rank, record: target });
  } catch (err) {
    console.error("❌ Rank error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// --- Login ---
app.post("/api/designpulse/login", async (req, res) => {
  try {
    const { name, mobile } = req.body;
    if (!name || !mobile) {
      return res.status(400).json({ message: "Name and Mobile are required" });
    }

    const team = await DesignPulseTeam.findOne({
      $or: [
        { "member1.name": new RegExp(`^${name}$`, "i"), "member1.mobile": mobile },
        { "member2.name": new RegExp(`^${name}$`, "i"), "member2.mobile": mobile },
      ],
    });

    if (!team) {
      return res
        .status(404)
        .json({ message: "Team not found. Please register first." });
    }

    res.json({ message: "Login successful", team });
  } catch (err) {
    console.error("❌ Login error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// --- Quiz Lock / Unlock ---
app.post("/api/designpulse/quiz/lock/:teamId", async (req, res) => {
  try {
    const { teamId } = req.params;
    const team = await DesignPulseTeam.findById(teamId);

    if (!team) return res.status(404).json({ message: "Team not found" });

    if (team.isActive) {
      return res.status(403).json({ message: "Quiz already started by another member." });
    }

    team.isActive = true;
    await team.save();

    res.json({ message: "Quiz session started." });
  } catch (err) {
    console.error("❌ Lock error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.post("/api/designpulse/quiz/unlock/:teamId", async (req, res) => {
  try {
    const { teamId } = req.params;
    await DesignPulseTeam.findByIdAndUpdate(teamId, { isActive: false });
    res.json({ message: "Quiz unlocked" });
  } catch (err) {
    console.error("❌ Unlock error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ============================
// Start Server
// ============================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`🚀 DesignPulse Server running on port ${PORT}`)
);
