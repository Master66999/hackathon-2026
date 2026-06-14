const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const Member = require('../models/Member');

// GET all tasks
router.get('/', async (req, res) => {
  try {
    const tasks = await Task.find().populate('assignedTo', 'name role').sort({ createdAt: -1 });
    res.json(tasks);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create task
router.post('/', async (req, res) => {
  try {
    const task = new Task(req.body);
    await task.save();
    res.status(201).json(task);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// PUT update task
router.put('/:id', async (req, res) => {
  try {
    if (req.body.status === 'completed' && !req.body.completedAt) {
      req.body.completedAt = new Date();
      req.body.progress = 100;
      // Award engagement score to assigned members
      const task = await Task.findById(req.params.id);
      if (task) {
        for (const memberId of task.assignedTo) {
          await Member.findByIdAndUpdate(memberId, { $inc: { completedTasks: 1 } });
        }
      }
    }
    const task = await Task.findByIdAndUpdate(req.params.id, req.body, { new: true }).populate('assignedTo', 'name');
    res.json(task);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE task
router.delete('/:id', async (req, res) => {
  try {
    await Task.findByIdAndDelete(req.params.id);
    res.json({ message: 'Task deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
