const express = require('express');
const http = require('http');
const cors = require('cors');
require('dotenv').config();
const { Server } = require('socket.io');

const mapHandler = require('./sockets/mapHandler'); 
const authRoutes = require('./routes/auth'); 
const { router: stripeRouter, stripeWebhook } = require('./routes/stripe');

const app = express();
app.use(cors({ origin: '*' }));

// Webhook must see the raw body for signature verification (not express.json).
app.post(
  '/api/stripe/webhook',
  express.raw({ type: 'application/json' }),
  stripeWebhook
);

app.use(express.json());

app.use('/api/stripe', stripeRouter);

// Auth Routes
app.use('/api/auth', authRoutes);
// ------------------------------------------------

const server = http.createServer(app);

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// A simple test route just to make sure Express is alive
app.get('/api/health', (req, res) => {
  res.json({ status: 'API is alive.' });
});

// THIS IS THE CRITICAL LINK! Every time a user connects, hand them to the mapHandler
io.on('connection', (socket) => {
  mapHandler(io, socket);
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});