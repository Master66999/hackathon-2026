const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const QRCode = require('qrcode');
const Team = require('../models/Team');
const Event = require('../models/Event');

// Helper function to generate a unique team ID (e.g., TEAM-A3F9)
async function generateUniqueTeamId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let isUnique = false;
  let teamId = '';
  
  while (!isUnique) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    teamId = `TEAM-${code}`;
    const existing = await Team.findOne({ teamId });
    if (!existing) {
      isUnique = true;
    }
  }
  return teamId;
}

// Helper function to configure email transporter
async function getEmailTransporter() {
  if (process.env.CLUB_EMAIL && process.env.CLUB_EMAIL_PASS) {
    console.log(`✉️ Using configured Gmail SMTP with ${process.env.CLUB_EMAIL}`);
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.CLUB_EMAIL,
        pass: process.env.CLUB_EMAIL_PASS
      }
    });
  } else {
    // Ethereal fallback for local development/testing without real credentials
    console.log('✉️ No email credentials found in .env. Creating test Ethereal account...');
    const testAccount = await nodemailer.createTestAccount();
    return nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
  }
}

// POST: Register a team
router.post('/register', async (req, res) => {
  try {
    const { teamName, eventId, leader, members } = req.body;

    if (!teamName || !eventId || !leader || !leader.name || !leader.email) {
      return res.status(400).json({ error: 'Missing required registration details.' });
    }

    // Check if event exists
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Selected event not found.' });
    }

    // Generate Unique Team ID
    const teamId = await generateUniqueTeamId();

    // Prepare full member list (automatically add leader if not already in members)
    const allMembers = [];
    
    // Add leader
    allMembers.push({
      name: leader.name,
      email: leader.email,
      phone: leader.phone || '',
      attended: false
    });

    // Add other members
    if (Array.isArray(members)) {
      members.forEach(m => {
        if (m.name && m.email && m.email.toLowerCase() !== leader.email.toLowerCase()) {
          allMembers.push({
            name: m.name,
            email: m.email,
            phone: m.phone || '',
            attended: false
          });
        }
      });
    }

    // Create Team Document
    const newTeam = new Team({
      teamId,
      teamName,
      eventId,
      leader: {
        name: leader.name,
        email: leader.email,
        phone: leader.phone || ''
      },
      members: allMembers
    });

    await newTeam.save();

    // Setup Nodemailer transporter and send emails
    try {
      const transporter = await getEmailTransporter();

      // Send confirmation email with QR code to each member
      const emailPromises = allMembers.map(async (member) => {
        // Create attendance link that will be embedded in QR code
        const host = req.get('host');
        const protocol = req.secure ? 'https' : 'http';
        const checkinUrl = `${protocol}://${host}/attend?teamId=${teamId}&email=${encodeURIComponent(member.email)}&eventId=${eventId}`;
        
        // Generate QR Code Buffer
        const qrBuffer = await QRCode.toBuffer(checkinUrl, {
          color: {
            dark: '#03140a',  // Dark forest green for maximum contrast
            light: '#FFFFFF' // White background
          },
          width: 300,
          margin: 2
        });

        const emailHtml = `
          <div style="background-color: #010603; padding: 20px; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #e0f2e9; text-align: center;">
            <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 580px; margin: 0 auto; background-color: #03140a; border: 2px solid #00ff66; border-radius: 16px; box-shadow: 0 0 20px rgba(0, 255, 102, 0.25); overflow: hidden; border-collapse: collapse;">
              <tr>
                <!-- TICKET STUB (LEFT) -->
                <td width="75" valign="middle" style="background-color: #051f10; border-right: 2px dashed #00ff66; text-align: center; padding: 20px 0; vertical-align: middle;">
                  <div style="color: #00ff66; font-size: 11px; font-weight: bold; letter-spacing: 2px; line-height: 1.5;">
                    ✦<br><br>
                    G<br>A<br>T<br>E<br><br>P<br>A<br>S<br>S<br><br>
                    ✦
                  </div>
                </td>
                <!-- MAIN TICKET (RIGHT) -->
                <td valign="top" style="padding: 25px 25px 20px 25px; text-align: left; background-color: #03140a;">
                  <!-- Brand Header -->
                  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                    <tr>
                      <td valign="middle" width="36" style="font-size: 28px; line-height: 1;">
                        💡
                      </td>
                      <td valign="middle" style="padding-left: 8px;">
                        <span style="color: #00ff66; font-size: 20px; font-weight: 800; letter-spacing: 0.5px;">BeaconBuild</span>
                      </td>
                    </tr>
                  </table>

                  <!-- Main Title -->
                  <h1 style="color: #ffffff; font-size: 22px; font-weight: 900; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: 1px;">
                    INNOVATION SPRINT 2026
                  </h1>
                  <p style="color: #a0c4b2; font-size: 11px; margin: 0 0 20px 0; font-weight: 500;">
                    HOSTED BY <span style="color: #ffffff; font-weight: bold;">Beacon Developer Community, RAC GSMCOE, RAC Pune Baner</span>
                  </p>

                  <!-- Team & Participant Badge -->
                  <div style="background-color: rgba(0, 255, 102, 0.05); border: 1px solid rgba(0, 255, 102, 0.2); border-radius: 8px; padding: 12px; margin-bottom: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="padding-bottom: 6px; font-size: 12px; color: #a0c4b2;">
                          <strong>Team Name:</strong> <span style="color: #ffffff;">${teamName}</span>
                        </td>
                        <td style="padding-bottom: 6px; font-size: 12px; color: #a0c4b2; text-align: right;">
                          <strong>Team ID:</strong> <span style="color: #00ff66; font-family: monospace; font-weight: bold;">${teamId}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="font-size: 12px; color: #a0c4b2;">
                          <strong>Participant:</strong> <span style="color: #ffffff;">${member.name}</span>
                        </td>
                        <td style="font-size: 12px; color: #a0c4b2; text-align: right;">
                          <strong>Role:</strong> <span style="color: #ffffff;">${member.email === leader.email ? 'Team Leader' : 'Team Member'}</span>
                        </td>
                      </tr>
                    </table>
                  </div>

                  <!-- Date and Location info -->
                  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px;">
                    <tr>
                      <!-- Date box -->
                      <td width="48%" valign="top" style="background-color: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 10px;">
                        <div style="font-size: 16px; margin-bottom: 4px;">📅</div>
                        <div style="color: #a0c4b2; font-size: 10px; text-transform: uppercase; font-weight: bold;">Date</div>
                        <div style="color: #ffffff; font-size: 13px; font-weight: bold;">20th June 2026</div>
                      </td>
                      <td width="4%"></td>
                      <!-- Time box -->
                      <td width="48%" valign="top" style="background-color: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 10px;">
                        <div style="font-size: 16px; margin-bottom: 4px;">⏱️</div>
                        <div style="color: #a0c4b2; font-size: 10px; text-transform: uppercase; font-weight: bold;">Timing</div>
                        <div style="color: #ffffff; font-size: 12px; font-weight: bold;">9:00 AM - 6:00 PM</div>
                      </td>
                    </tr>
                  </table>

                  <!-- QR Code block -->
                  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px;">
                    <tr>
                      <td align="center">
                        <div style="display: inline-block; background-color: #ffffff; padding: 12px; border-radius: 12px; border: 2px solid #00ff66;">
                          <img src="cid:qrCodePass" alt="Check-in QR Code" style="display: block; width: 160px; height: 160px;" />
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td align="center" style="padding-top: 8px;">
                        <span style="color: #a0c4b2; font-size: 11px;">Scan code at event gate for check-in & attendance</span>
                      </td>
                    </tr>
                  </table>

                  <!-- Important note -->
                  <div style="border-top: 1px solid rgba(0, 255, 102, 0.2); padding-top: 12px; text-align: center;">
                    <div style="color: #00ff66; font-size: 11px; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase;">
                      🎟️ ENTRY IS AVAILABLE ONLY ON SHOWING THIS PASS.
                    </div>
                    <div style="color: #557766; font-size: 10px; margin-top: 4px;">
                      This is an automated gate pass. Do not share or duplicate.
                    </div>
                  </div>
                </td>
              </tr>
            </table>
          </div>
        `;

        const mailOptions = {
          from: process.env.CLUB_EMAIL || '"ClubPulse Events" <events@clubpulse.org>',
          to: member.email,
          subject: `🎟️ Entry Pass for ${event.title} - ${teamName}`,
          html: emailHtml,
          attachments: [{
            filename: 'qr-pass.png',
            content: qrBuffer,
            cid: 'qrCodePass' // same cid value as in the html img src
          }]
        };

        const info = await transporter.sendMail(mailOptions);
        if (!process.env.CLUB_EMAIL) {
          console.log(`✉️ Email sent to ${member.email}. Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
        }
      });

      await Promise.all(emailPromises);
    } catch (mailErr) {
      console.warn('✉️ Email sending failed or Ethereal mail server is down. Logging check-in passes to console:');
      allMembers.forEach(member => {
        const host = req.get('host');
        const protocol = req.secure ? 'https' : 'http';
        const checkinUrl = `${protocol}://${host}/attend?teamId=${teamId}&email=${encodeURIComponent(member.email)}&eventId=${eventId}`;
        console.log(`[PASS GENERATED FOR ${member.name} (${member.email})]:\n👉 Check-in Link: ${checkinUrl}`);
      });
    }

    res.status(201).json({
      success: true,
      message: 'Team successfully registered. Confirmation emails and QR passes sent!',
      team: newTeam
    });

  } catch (err) {
    console.error('Registration Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET: All teams (with populates)
router.get('/', async (req, res) => {
  try {
    const { eventId } = req.query;
    const filter = eventId ? { eventId } : {};
    const teams = await Team.find(filter).populate('eventId', 'title date location').sort({ createdAt: -1 });
    res.json(teams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET: High level registration stats
router.get('/stats', async (req, res) => {
  try {
    const teams = await Team.find();
    let totalParticipants = 0;
    let totalCheckedIn = 0;

    teams.forEach(t => {
      totalParticipants += t.members.length;
      t.members.forEach(m => {
        if (m.attended) {
          totalCheckedIn++;
        }
      });
    });

    res.json({
      totalTeams: teams.length,
      totalParticipants,
      totalCheckedIn,
      attendanceRate: totalParticipants > 0 ? Math.round((totalCheckedIn / totalParticipants) * 100) : 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET: Attendance scanner validation endpoint
router.get('/attend', async (req, res) => {
  try {
    const { teamId, email, eventId } = req.query;

    if (!teamId || !email || !eventId) {
      return res.status(400).json({ error: 'Invalid QR parameters. Missing teamId, email, or eventId.' });
    }

    const team = await Team.findOne({ teamId, eventId });
    if (!team) {
      return res.status(404).json({ error: 'Team not found for this event.' });
    }

    const member = team.members.find(m => m.email.toLowerCase() === email.toLowerCase());
    if (!member) {
      return res.status(404).json({ error: 'Participant not found in this team.' });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    let message = '';
    let alreadyCheckedIn = false;

    if (member.attended) {
      alreadyCheckedIn = true;
      message = 'Attendance was already marked.';
    } else {
      member.attended = true;
      member.attendedAt = new Date();
      await team.save();
      message = 'Attendance marked successfully!';
    }

    res.json({
      success: true,
      message,
      alreadyCheckedIn,
      details: {
        memberName: member.name,
        memberEmail: member.email,
        teamName: team.teamName,
        teamId: team.teamId,
        eventTitle: event.title,
        attendedAt: member.attendedAt
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST: Save evaluation score & notes for a team in Round 1 or Round 2
router.post('/:id/evaluate', async (req, res) => {
  try {
    const { round, score, comments } = req.body;
    if (!round || typeof score === 'undefined') {
      return res.status(400).json({ error: 'Round and score are required.' });
    }

    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found.' });
    }

    const scoreNum = Number(score);
    const commentsStr = comments || '';

    if (round === 1 || round === '1' || round === 'round1') {
      team.evaluationRound1 = {
        score: scoreNum,
        comments: commentsStr,
        evaluated: true
      };
    } else if (round === 2 || round === '2' || round === 'round2') {
      team.evaluationRound2 = {
        score: scoreNum,
        comments: commentsStr,
        evaluated: true
      };
    } else {
      return res.status(400).json({ error: 'Invalid round. Must be 1 or 2.' });
    }

    await team.save();

    // Fetch updated team with populated event and allocated problem
    const updatedTeam = await Team.findById(team._id)
      .populate('eventId', 'title date location')
      .populate('allocatedProblem');

    res.json({
      success: true,
      message: `Successfully saved Round ${round} evaluation.`,
      team: updatedTeam
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
