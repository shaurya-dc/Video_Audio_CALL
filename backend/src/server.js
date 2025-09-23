import express from 'express';
import bodyParser from 'body-parser';
import { Server } from 'socket.io';

const io = new Server(5000,{
    cors:true
});

const emailToSocketIDMap = new Map();
const socketIdToEmailMap = new Map();

io.on('connection', (socket) => {
    console.log('Socket connected', socket.id);
    socket.on('room:joined',(data)=>{
        const {email,room} = data;
        emailToSocketIDMap.set(email,socket.id);
        socketIdToEmailMap.set(socket.id,email);
        io.to(room).emit('user:joined',{email,id:socket.id})
        socket.join(room)
        io.to(socket.id).emit('room:joined',data)
    })

    socket.on("user:call",({to,offer})=>{
        io.to(to).emit("Incoming-Call",{from:socket.id,offer})
    })

    socket.on("call:accepted",({to,ans})=>{
        io.to(to).emit("call:accepted",{from:socket.id,ans})
    })

    socket.on("call:rejected", ({ to }) => {
        io.to(to).emit("call:rejected", { from: socket.id });
    });

    socket.on('peer:nego:offer',({to,offer}) => {
        io.to(to).emit("peer:nego:offer",{from:socket.id,offer})
    })

    socket.on('peer:nego:answer',({to,ans}) => {
        io.to(to).emit("peer:nego:answer",{from:socket.id,ans})
    })
})

const app = express();

app.use(bodyParser.json());

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Http Server is running on port ${PORT}`);
})
