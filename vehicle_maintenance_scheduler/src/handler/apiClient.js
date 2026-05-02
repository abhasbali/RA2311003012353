const axios = require('axios');
const { Log } = require('../../logging_middleware/logger');

const BASE_URL = 'http://20.207.122.201/evaluation-service';

async function getAccessToken() {
  const token = process.env.ACCESS_TOKEN;
  if (token) {
    Log('backend', 'debug', 'handler', 'Using ACCESS_TOKEN from environment');
    return token;
  }
  Log('backend', 'info', 'handler', 'Fetching Bearer token from auth endpoint');
  try {
    const response = await axios.post(`${BASE_URL}/auth`, {
      email: process.env.EMAIL,
      name: process.env.NAME,
      rollNo: process.env.ROLL_NO,
      accessCode: process.env.ACCESS_CODE,
      clientID: process.env.CLIENT_ID,
      clientSecret: process.env.CLIENT_SECRET,
    });
    Log('backend', 'info', 'handler', 'Successfully obtained Bearer token');
    return response.data.access_token;
  } catch (err) {
    Log('backend', 'fatal', 'handler', `Failed to obtain Bearer token: ${err.response?.status || ''} ${err.message}`);
    throw err;
  }
}

async function getAuthHeaders() {
  if (!process.env.CLIENT_ID || !process.env.CLIENT_SECRET) {
    Log('backend', 'fatal', 'handler', 'CLIENT_ID or CLIENT_SECRET missing');
    throw new Error('Missing CLIENT_ID or CLIENT_SECRET in environment');
  }
  const token = await getAccessToken();
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function fetchDepots() {
  Log('backend', 'info', 'handler', `Fetching depots from ${BASE_URL}/depots`);
  try {
    const headers = await getAuthHeaders();
    const response = await axios.get(`${BASE_URL}/depots`, { headers });
    const depots = response.data.depots;
    Log('backend', 'info', 'handler', `Successfully fetched ${depots.length} depots`);
    return depots;
  } catch (err) {
    Log('backend', 'error', 'handler', `Failed to fetch depots: ${err.response?.status || ''} ${err.message}`);
    throw err;
  }
}

async function fetchVehicles() {
  Log('backend', 'info', 'handler', `Fetching vehicles from ${BASE_URL}/vehicles`);
  try {
    const headers = await getAuthHeaders();
    const response = await axios.get(`${BASE_URL}/vehicles`, { headers });
    const vehicles = response.data.vehicles;
    Log('backend', 'info', 'handler', `Successfully fetched ${vehicles.length} vehicle tasks`);
    return vehicles;
  } catch (err) {
    Log('backend', 'error', 'handler', `Failed to fetch vehicles: ${err.response?.status || ''} ${err.message}`);
    throw err;
  }
}

module.exports = { fetchDepots, fetchVehicles };
