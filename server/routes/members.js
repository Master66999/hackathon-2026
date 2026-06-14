const express = require('express');
const router = express.Router();
const Member = require('../models/Member');

// GET all members
router.get('/', async (req, res) => {
  try {
    const members = await Member.find().sort({ createdAt: -1 });
    res.json(members);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET single member
router.get('/:id', async (req, res) => {
  try {
    const member = await Member.findById(req.params.id).populate('attendedEvents');
    if (!member) return res.status(404).json({ error: 'Member not found' });
    res.json(member);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create member
router.post('/', async (req, res) => {
  try {
    const member = new Member(req.body);
    await member.save();
    res.status(201).json(member);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// PUT update member
router.put('/:id', async (req, res) => {
  try {
    const member = await Member.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!member) return res.status(404).json({ error: 'Member not found' });
    res.json(member);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE member
router.delete('/:id', async (req, res) => {
  try {
    await Member.findByIdAndDelete(req.params.id);
    res.json({ message: 'Member deleted successfully' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET leaderboard
router.get('/stats/leaderboard', async (req, res) => {
  try {
    const leaders = await Member.find({ status: 'active' })
      .sort({ engagementScore: -1, completedTasks: -1 })
      .limit(10)
      .select('name role engagementScore completedTasks badges avatar');
    res.json(leaders);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
