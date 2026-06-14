const express = require('express');
const router = express.Router();
const OpenAI = require('openai');
const Member = require('../models/Member');
const Event = require('../models/Event');
const Task = require('../models/Task');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// POST generate AI monthly summary
router.post('/generate-report', async (req, res) => {
  try {
    const { testOnly } = req.body;
    
    // Quick test route to confirm key authentication status without firing tokens
    if (testOnly) {
      if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your_openai_api_key_here') {
        return res.status(401).json({ error: 'OpenAI API key missing.' });
      }
      return res.json({ success: true, message: 'Key present.' });
    }

    const totalMembers = await Member.countDocuments();
    const activeMembers = await Member.countDocuments({ status: 'active' });
    const totalEvents = await Event.countDocuments();
    const completedEvents = await Event.countDocuments({ status: 'completed' });
    const totalTasks = await Task.countDocuments();
    const completedTasks = await Task.countDocuments({ status: 'completed' });
    const topMembers = await Member.find().sort({ engagementScore: -1 }).limit(3).select('name role engagementScore');

    const prompt = `You are an AI assistant generating a professional monthly performance report for a student club. Here is the data:

- Total Members: ${totalMembers} (${activeMembers} active)
- Total Events Held: ${completedEvents} out of ${totalEvents} planned
- Task Completion Rate: ${completedTasks} out of ${totalTasks} tasks completed (${totalTasks > 0 ? Math.round((completedTasks/totalTasks)*100) : 0}%)
- Top Performers: ${topMembers.map(m => `${m.name} (${m.role}, Score: ${m.engagementScore})`).join(', ')}

Generate a professional, engaging monthly club performance summary with:
1. Executive Summary (2-3 sentences)
2. Key Achievements (3-4 bullet points)
3. Areas for Improvement (2-3 bullet points)
4. Next Month Goals (3 bullet points)
5. Member Spotlight

Keep it motivational, positive, and professional. Use emojis where appropriate.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 800,
      temperature: 0.7
    });

    const report = completion.choices[0].message.content;
    res.json({
      report,
      stats: { totalMembers, activeMembers, totalEvents, completedEvents, totalTasks, completedTasks, topMembers }
    });
  } catch (err) {
    if (err.code === 'invalid_api_key' || err.status === 401) {
      return res.status(401).json({ error: 'Invalid OpenAI API key. Please update your .env file.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// POST predict performance trends
router.post('/predict', async (req, res) => {
  try {
    const events = await Event.find({ status: 'completed' }).sort({ date: -1 }).limit(6);
    const avgAttendance = events.length > 0
      ? Math.round(events.reduce((sum, e) => sum + e.attendees.length, 0) / events.length)
      : 0;

    const prompt = `Based on a student club with average event attendance of ${avgAttendance} members across ${events.length} recent events, provide a brief 3-sentence performance prediction for next month. Include predicted attendance trend and one actionable recommendation.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 200
    });

    res.json({ prediction: completion.choices[0].message.content });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
