const express = require('express');
const router = express.Router();
const Event = require('../models/Event');
const Member = require('../models/Member');

// GET all events
router.get('/', async (req, res) => {
  try {
    const events = await Event.find().populate('attendees', 'name email role').sort({ date: -1 });
    res.json(events);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET single event
router.get('/:id', async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate('attendees');
    if (!event) return res.status(404).json({ error: 'Event not found' });
    
    // Fetch registered teams for this event
    const Team = require('../models/Team');
    const teams = await Team.find({ eventId: event._id }).populate('allocatedProblem');
    
    const eventObj = event.toObject();
    eventObj.teams = teams;
    
    res.json(eventObj);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create event
router.post('/', async (req, res) => {
  try {
    const event = new Event(req.body);
    await event.save();
    res.status(201).json(event);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// PUT update event
router.put('/:id', async (req, res) => {
  try {
    const event = await Event.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!event) return res.status(404).json({ error: 'Event not found' });
    res.json(event);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE event
router.delete('/:id', async (req, res) => {
  try {
    await Event.findByIdAndDelete(req.params.id);
    res.json({ message: 'Event deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST mark attendance for a member
router.post('/:id/attend/:memberId', async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    const member = await Member.findById(req.params.memberId);
    if (!event || !member) return res.status(404).json({ error: 'Not found' });

    if (!event.attendees.includes(req.params.memberId)) {
      event.attendees.push(req.params.memberId);
      await event.save();
      // Update member attended events & engagement score
      if (!member.attendedEvents.includes(req.params.id)) {
        member.attendedEvents.push(req.params.id);
        member.engagementScore = Math.min(100, (member.attendedEvents.length * 10) + (member.completedTasks * 5));
        await member.save();
      }
    }
    res.json({ message: 'Attendance marked!', event });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET monthly attendance stats for charts
router.get('/stats/monthly', async (req, res) => {
  try {
    const events = await Event.find({ status: 'completed' }).select('date attendees title');
    const Team = require('../models/Team');
    const teams = await Team.find();

    const monthlyData = {};
    events.forEach(ev => {
      const month = new Date(ev.date).toLocaleString('default', { month: 'short', year: '2-digit' });
      if (!monthlyData[month]) monthlyData[month] = { month, count: 0, attendees: 0 };
      
      monthlyData[month].count++;
      
      let attendeesCount = ev.attendees ? ev.attendees.length : 0;
      
      // Count team members who checked in for this event
      const eventTeams = teams.filter(t => t.eventId.toString() === ev._id.toString());
      eventTeams.forEach(t => {
        attendeesCount += t.members.filter(m => m.attended).length;
      });

      monthlyData[month].attendees += attendeesCount;
    });
    res.json(Object.values(monthlyData).slice(-6));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
