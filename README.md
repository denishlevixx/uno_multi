# Rush Club

Multiplayer card game for 2–8 players. Run with Node 22+ using npm start and open http://localhost:4174.

Create a room, copy its invite link, and wait for friends to join before starting. Quick play adds four bots. Players retain their finishing ranks while others keep playing. A bot takes over after 10 seconds offline or 30 seconds without a move. Return in the same tab to reclaim your seat.

Deploy as one Node web service with PORT supplied by the host. State is held in memory. Restarting the service clears rooms.
