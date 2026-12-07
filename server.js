const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

const rooms = {};

io.on('connection', (socket) => {
    socket.on('createRoom', ({ playerName, vsBot, preferredColor }) => {
        const roomId = Math.floor(1000 + Math.random() * 9000).toString();
        const whiteColor = preferredColor === 'b' ? 'b' : 'w';

        rooms[roomId] = {
            id: roomId,
            vsBot: Boolean(vsBot),
            started: false,
            players: [
                {
                    id: socket.id,
                    name: playerName || 'Player 1',
                    color: whiteColor,
                    isBot: false
                }
            ]
        };

        socket.join(roomId);

        if (vsBot) {
            const botColor = whiteColor === 'w' ? 'b' : 'w';
            rooms[roomId].players.push({
                id: `bot-${Date.now()}`,
                name: 'বট গ্র্যান্ডমাস্টার',
                color: botColor,
                isBot: true
            });
            rooms[roomId].started = true;
            io.to(roomId).emit('gameStart', {
                roomId,
                vsBot: true,
                players: rooms[roomId].players
            });
        } else {
            socket.emit('roomCreated', {
                roomId,
                players: rooms[roomId].players
            });
        }
    });

    socket.on('joinRoom', ({ roomId, playerName }) => {
        const room = rooms[roomId];
        if (!room) return socket.emit('errorMsg', 'রুম খুঁজে পাওয়া যায়নি!');
        if (room.started) return socket.emit('errorMsg', 'গেম ইতিমধ্যে শুরু হয়ে গেছে!');
        if (room.players.length >= 2) return socket.emit('errorMsg', 'এই রুমে ইতিমধ্যে ২ জন প্লেয়ার আছে!');

        const hostColor = room.players[0].color;
        const guestColor = hostColor === 'w' ? 'b' : 'w';

        room.players.push({
            id: socket.id,
            name: playerName || 'Player 2',
            color: guestColor,
            isBot: false
        });

        room.started = true;
        socket.join(roomId);

        io.to(roomId).emit('gameStart', {
            roomId,
            vsBot: false,
            players: room.players
        });
    });

    socket.on('makeMove', ({ roomId, move }) => {
        const room = rooms[roomId];
        if (!room || !room.started) return;
        socket.to(roomId).emit('opponentMove', move);
    });

    socket.on('restartGame', ({ roomId }) => {
        const room = rooms[roomId];
        if (!room) return;
        io.to(roomId).emit('gameRestarted');
    });

    socket.on('disconnect', () => {
        for (const roomId in rooms) {
            const room = rooms[roomId];
            const idx = room.players.findIndex((p) => p.id === socket.id);
            if (idx !== -1) {
                socket.to(roomId).emit('playerLeft', 'অপর প্লেয়ার গেম থেকে বেরিয়ে গেছেন।');
                delete rooms[roomId];
                break;
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Chess server running on port ${PORT}`));
