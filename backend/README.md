# ClubPulse Standalone Backend Service

This directory packages the Node.js/Express application into an isolated backend stack. It is ready to deploy on any Node cloud platform such as Render, Heroku, or Fly.io.

---

## 🚀 Quick Start (Local Setup)

1. **Navigate to the Backend Directory**:
   ```bash
   cd backend
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and fill in your details:
   ```bash
   cp .env.example .env
   ```
   At minimum, set `MONGODB_URI` to your MongoDB connection string (local or Atlas cluster).

4. **Launch the Server**:
   * For production:
     ```bash
     npm start
     ```
   * For development (with nodemon reload):
     ```bash
     npm run dev
     ```

---

## 📦 Deployment Guide

### Option 1: Headless API Mode (Recommended)
You can deploy this backend as a headless API service, and deploy your frontend HTML files separately (e.g. to Vercel, Netlify, or Github Pages).

1. Push your repository to GitHub.
2. In **Render** or **Heroku**, create a new Web Service.
3. Point to this repository and set the **Root Directory** to `backend`.
4. Configure your environment variables inside the dashboard of your hosting provider:
   - `MONGODB_URI`
   - `OPENAI_API_KEY` (Optional)
5. Set build command to `npm install` and start command to `npm start`.

### Option 2: Full-Stack Mode
If you prefer a single unified deployment:
1. Copy the frontend `public` directory into this folder (`backend/public`).
2. The server will dynamically detect the directory on startup and serve the static files on the root `/` route.
