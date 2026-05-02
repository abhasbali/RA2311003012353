const express = require('express');
const axios = require('axios');
const { getTopNPriorityNotifications } = require('./stage6/priority_inbox');

const app = express();
app.use(express.json());

const BASE_URL = 'http://20.207.122.201/evaluation-service';
const API_KEY = process.env.API_KEY || '';
const headers = { 'x-api-key': API_KEY };

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// GET /notifications - Fetch all notifications from evaluation service
app.get('/notifications', async (req, res) => {
  try {
    const response = await axios.get(`${BASE_URL}/notifications`, { headers });
    return res.status(200).json(response.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// GET /notifications/priority - Priority inbox (Stage 6)
app.get('/notifications/priority', async (req, res) => {
  try {
    const topN = parseInt(req.query.n) || 10;
    const top = await getTopNPriorityNotifications(topN);
    return res.status(200).json({ topNotifications: top });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// GET /notifications/:id - Fetch single notification by ID
app.get('/notifications/:id', async (req, res) => {
  try {
    const response = await axios.get(`${BASE_URL}/notifications`, { headers });
    const notifications = response.data.notifications;
    const found = notifications.find(n => n.ID === req.params.id);
    if (!found) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    return res.status(200).json(found);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`Campus Notifications Microservice running on port ${PORT}`);
});

module.exports = app;
