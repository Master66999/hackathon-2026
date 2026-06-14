const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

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

    // Get registration stats to combine if needed
    const teams = await Team.find();
    let participantCount = 0;
    teams.forEach(t => participantCount += t.members.length);

    // Monthly attendance calculation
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

// Serve HTML pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, '../public/index.html')));
app.get('/members', (req, res) => res.sendFile(path.join(__dirname, '../public/members.html')));
app.get('/events', (req, res) => res.sendFile(path.join(__dirname, '../public/events.html')));
app.get('/analytics', (req, res) => res.sendFile(path.join(__dirname, '../public/analytics.html')));
app.get('/reports', (req, res) => res.sendFile(path.join(__dirname, '../public/reports.html')));
app.get('/participants', (req, res) => res.sendFile(path.join(__dirname, '../public/participants.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, '../public/register.html')));
app.get('/attend', (req, res) => res.sendFile(path.join(__dirname, '../public/attend.html')));
app.get('/scan', (req, res) => res.sendFile(path.join(__dirname, '../public/scan.html')));
app.get('/problems', (req, res) => res.sendFile(path.join(__dirname, '../public/problems.html')));

app.listen(PORT, () => {
  console.log(`🚀 Smart Club Dashboard running at http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`👥 Members:   http://localhost:${PORT}/members`);
  console.log(`📅 Events:    http://localhost:${PORT}/events`);
  console.log(`📈 Analytics: http://localhost:${PORT}/analytics`);
  console.log(`🤖 AI Reports:http://localhost:${PORT}/reports`);
});
