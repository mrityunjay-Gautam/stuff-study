require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const qnaRoutes = require('./routes/qna');
const competitiveRoutes = require('./routes/competitive');
const uploadRoutes = require('./routes/upload');
const scorecardsRoutes = require('./routes/scorecards');
const exportRoutes = require('./routes/export');

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// API routes
app.use('/api/qna', qnaRoutes);
app.use('/api/competitive', competitiveRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/scorecards', scorecardsRoutes); // GET/DELETE scorecards
app.use('/api/export', exportRoutes);

// Serve frontend static files
app.use(express.static(FRONTEND_DIR));
app.get('/', (req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));

// Connect to MongoDB
// Connect to MongoDB
const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb+srv://mrityunjay:Jay123%40gautam@cluster0.8cplkxs.mongodb.net/stuff-study?retryWrites=true&w=majority&appName=Cluster0";

mongoose
  .connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

app.listen(PORT, () =>
  console.log(`🚀 Server listening on http://localhost:${PORT}`)
);
