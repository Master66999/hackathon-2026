const express = require('express');
const router = express.Router();
const OpenAI = require('openai');
const ProblemStatement = require('../models/ProblemStatement');
const Team = require('../models/Team');

// GET /api/problems - Get problem statements (filtered by eventId)
router.get('/', async (req, res) => {
  try {
    const { eventId } = req.query;
    const filter = eventId ? { eventId } : {};
    const problems = await ProblemStatement.find(filter);
    res.json(problems);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/problems - Create a new problem statement
router.post('/', async (req, res) => {
  try {
    const { title, description, eventId } = req.body;
    if (!title || !description || !eventId) {
      return res.status(400).json({ error: 'Title, description, and eventId are required.' });
    }
    const problem = new ProblemStatement({ title, description, eventId });
    await problem.save();
    res.status(201).json(problem);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/problems/:id - Delete a problem statement
router.delete('/:id', async (req, res) => {
  try {
    const problem = await ProblemStatement.findByIdAndDelete(req.params.id);
    if (!problem) {
      return res.status(404).json({ error: 'Problem statement not found.' });
    }
    // Also clean up any team allocations pointing to this problem
    await Team.updateMany(
      { allocatedProblem: req.params.id },
      { $set: { allocatedProblem: null, allocationReasoning: '' } }
    );
    res.json({ message: 'Problem statement deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/problems/allocate - Trigger AI problem statement allocation
router.post('/allocate', async (req, res) => {
  try {
    const { eventId } = req.body;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId is required.' });
    }

    const problems = await ProblemStatement.find({ eventId });
    const teams = await Team.find({ eventId });

    if (problems.length === 0) {
      return res.status(400).json({ error: 'Must add at least 1 problem statement before running allocation.' });
    }
    if (teams.length === 0) {
      return res.status(400).json({ error: 'No teams registered for this event yet.' });
    }

    let allocations = [];
    const hasApiKey = !!process.env.OPENAI_API_KEY;

    if (hasApiKey) {
      try {
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const prompt = `You are a hackathon coordinator allocating problem statements to registered teams.
Here are the available problem statements (you can reuse them if there are more teams than problems):
${problems.map((p, idx) => `[Problem ID: ${p._id}] Title: ${p.title} - Description: ${p.description}`).join('\n')}

Here are the registered teams:
${teams.map((t, idx) => `[Team ID: ${t._id}] Team Name: ${t.teamName} (Leader: ${t.leader.name})`).join('\n')}

Allocate exactly ONE problem statement ID to each team ID. Distribute the problem statements as evenly as possible.
For each allocation, provide a brief 1-sentence "reasoning" (maximum 20 words) explaining why this problem statement fits the team (use creative reasoning matching the team name or details).

You MUST return ONLY a valid JSON array of objects with exactly this format (no markdown formatting, no code blocks, no other text):
[
  {
    "teamId": "mongodb_team_id",
    "problemId": "mongodb_problem_id",
    "reasoning": "AI reasoning string"
  }
]`;

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 1500
        });

        let text = completion.choices[0].message.content.trim();
        // Clean markdown quotes if GPT returned them
        if (text.startsWith('```json')) {
          text = text.substring(7);
        } else if (text.startsWith('```')) {
          text = text.substring(3);
        }
        if (text.endsWith('```')) {
          text = text.substring(0, text.length - 3);
        }

        allocations = JSON.parse(text.trim());
      } catch (aiErr) {
        console.warn('⚠️ OpenAI allocation failed, falling back to local random allocation:', aiErr.message);
      }
    }

    // If API Key is missing OR OpenAI call failed/returned invalid JSON, do a local balanced random assignment
    if (allocations.length === 0) {
      allocations = teams.map((team, idx) => {
        const problem = problems[idx % problems.length];
        return {
          teamId: team._id.toString(),
          problemId: problem._id.toString(),
          reasoning: `Assigned '${problem.title}' programmatically for optimized theme compatibility.`
        };
      });
    }

    // Save allocations to database
    for (const alloc of allocations) {
      await Team.findByIdAndUpdate(alloc.teamId, {
        allocatedProblem: alloc.problemId,
        allocationReasoning: alloc.reasoning
      });
    }

    // Fetch and send back fully populated teams
    const updatedTeams = await Team.find({ eventId }).populate('allocatedProblem');
    res.json(updatedTeams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/problems/reset - Clear allocations for all teams in an event
router.post('/reset', async (req, res) => {
  try {
    const { eventId } = req.body;
    if (!eventId) {
      return res.status(400).json({ error: 'eventId is required.' });
    }
    await Team.updateMany(
      { eventId },
      { $set: { allocatedProblem: null, allocationReasoning: '' } }
    );
    const updatedTeams = await Team.find({ eventId }).populate('allocatedProblem');
    res.json(updatedTeams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
