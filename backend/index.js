const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smartclub')
  .then(async () => {
    console.log('✅ MongoDB Connected: smartclub database');
    try {
      const Event = require('./models/Event');
      const seedEventTitle = 'BeaconBuild Innovation Sprint 2026';
      const existingEvent = await Event.findOne({ title: seedEventTitle });
      if (!existingEvent) {
        const beaconEvent = new Event({
          title: seedEventTitle,
          description: 'Innovation Sprint 2026 hosted by Beacon Developer Community, RAC GSMCOE, RAC Pune Baner.',
          date: new Date('2026-06-20T09:00:00'),
          location: 'RAC GSMCOE, RAC Pune Baner',
          type: 'Competition',
          status: 'upcoming',
          maxCapacity: 100,
          organizer: 'Beacon Developer Community'
        });
        await beaconEvent.save();
        console.log('🌱 Seeded default event: BeaconBuild Innovation Sprint 2026');
      }
    } catch (err) {
      console.error('⚠️ Seeding default event failed:', err.message);
    }
  })
  .catch(err => console.error('❌ MongoDB Error:', err.message));

// Routes
app.use('/api/members', require('./routes/members'));
app.use('/api/events', require('./routes/events'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/teams', require('./routes/teams'));
app.use('/api/problems', require('./routes/problems'));

// Dashboard stats endpoint
app.get('/api/stats', async (req, res) => {
  try {
    const Member = require('./models/Member');
    const Event = require('./models/Event');
    const Task = require('./models/Task');
    const Team = require('./models/Team');

    const totalMembers = await Member.countDocuments();
    const activeMembers = await Member.countDocuments({ status: 'active' });
    const totalEvents = await Event.countDocuments();
    const completedTasks = await Task.countDocuments({ status: 'completed' });
    const totalTasks = await Task.countDocuments();
    const upcomingEvents = await Event.find({ date: { $gte: new Date() } }).sort({ date: 1 }).limit(3);
    const recentMembers = await Member.find().sort({ createdAt: -1 }).limit(5);

    const teams = await Team.find();
    let participantCount = 0;
    teams.forEach(t => participantCount += t.members.length);

    const attendanceRate = totalMembers > 0 ? Math.round((activeMembers / totalMembers) * 100) : 0;

    res.json({
      totalMembers,
      activeMembers,
      totalEvents,
      completedTasks,
      totalTasks,
      attendanceRate,
      taskCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      upcomingEvents,
      recentMembers,
      totalParticipants: participantCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve static UI if 'public' folder exists locally
const publicPath = path.join(__dirname, 'public');
if (fs.existsSync(publicPath)) {
  console.log(`📁 Static serving mode active. Serving files from: ${publicPath}`);
  app.use(express.static(publicPath));
  app.get('/', (req, res) => res.sendFile(path.join(publicPath, 'index.html')));
  app.get('/members', (req, res) => res.sendFile(path.join(publicPath, 'members.html')));
  app.get('/events', (req, res) => res.sendFile(path.join(publicPath, 'events.html')));
  app.get('/analytics', (req, res) => res.sendFile(path.join(publicPath, 'analytics.html')));
  app.get('/reports', (req, res) => res.sendFile(path.join(publicPath, 'reports.html')));
  app.get('/participants', (req, res) => res.sendFile(path.join(publicPath, 'participants.html')));
  app.get('/register', (req, res) => res.sendFile(path.join(publicPath, 'register.html')));
  app.get('/attend', (req, res) => res.sendFile(path.join(publicPath, 'attend.html')));
  app.get('/scan', (req, res) => res.sendFile(path.join(publicPath, 'scan.html')));
  app.get('/problems', (req, res) => res.sendFile(path.join(publicPath, 'problems.html')));
} else {
  console.log('📡 Headless API mode active. Standard endpoints served at /api/...');
  app.get('/', (req, res) => {
    res.json({
      status: "ClubPulse API Server is live",
      db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      endpoints: {
        members: "/api/members",
        events: "/api/events",
        tasks: "/api/tasks",
        teams: "/api/teams",
        problems: "/api/problems",
        ai: "/api/ai",
        stats: "/api/stats"
      }
    });
  });
}

app.listen(PORT, () => {
  console.log(`🚀 Standalone Backend Running at http://localhost:${PORT}`);
});
