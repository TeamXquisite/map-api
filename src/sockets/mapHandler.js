// --- 1. THE SPATIAL MATH ---
// The Haversine formula calculates the distance between two lat/lng points in miles.
function getDistanceInMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8; // Radius of the Earth in miles
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2); 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
  return R * c;
}

function fuzzLocation(lat, lng) {
  const offsetAmount = 0.0005; 
  return {
    lat: lat + (Math.random() * offsetAmount * 2) - offsetAmount,
    lng: lng + (Math.random() * offsetAmount * 2) - offsetAmount
  };
}

// --- 2. THE MEMORY BANK ---
// This temporary Map holds the exact GPS coordinates of everyone currently online
const activeUserLocations = new Map();

module.exports = (io, socket) => {
  console.log(`🔌 User connected: ${socket.id}`);

  socket.on('location_update', async (data) => {
    const { userId, lat, lng } = data;
    
    // Store their exact location tied to their unique socket ID
    activeUserLocations.set(socket.id, { lat, lng, userId });

    const fuzzed = fuzzLocation(lat, lng);
    socket.broadcast.emit('map_sync', {
      userId,
      fuzzed_location: fuzzed,
      is_moving: true
    });
  });

  // --- 3. THE GEOFENCED CHAT ROUTER ---
  socket.on('send_message', (data) => {
    const { username, text, tier, lat, lng } = data;
    const RADIUS_MILES = 5.0; // The Geofence Threshold!

    const messagePayload = {
      id: Math.random().toString(36).substr(2, 9),
      username: username,
      text: text,
      tier: tier,
      timestamp: new Date().toISOString()
    };

    // Iterate through every single person online
    for (let [targetSocketId, targetLoc] of activeUserLocations.entries()) {
      // Calculate the distance from the sender to this specific target
      const distance = getDistanceInMiles(lat, lng, targetLoc.lat, targetLoc.lng);
      
      // If they are inside the 5-mile bubble, route the message directly to them
      if (distance <= RADIUS_MILES) {
        io.to(targetSocketId).emit('receive_message', messagePayload);
      }
    }
  });

  socket.on('disconnect', () => {
    console.log(`🔌 User disconnected: ${socket.id}`);
    // Wipe their location from memory when they leave
    activeUserLocations.delete(socket.id); 
  });
};