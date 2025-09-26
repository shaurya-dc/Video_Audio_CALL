import React from 'react'
import { useState,useCallback, useEffect } from 'react'
import { useSocket } from '../context/SocketProvider';
import { useNavigate } from 'react-router-dom';

function Lobby() {

  const [email,setEmail] = useState('');
  const [room,setRoom] = useState('');

  const socket = useSocket();
  const navigate = useNavigate();

  const handleRoom = useCallback((e) => {
    const {email, room} = e;
    navigate(`room/${room}`)
  },[])

  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    socket.emit('room:joined',{email,room})
  },[email,room, socket])

  useEffect(() => {
    socket.on('room:joined', handleRoom)
    return () => {
      socket.off('room:joined', handleRoom
    )}
  },[socket,handleRoom])

  return (
    <div className='lobby'>
      <h1>LOBBY</h1>
      <form action="" className='lobby-form' onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input type="email"  value={email} onChange={(e) => setEmail(e.target.value)}/>
        <br />
        <label htmlFor="">Room</label>
        <input type="text" value={room} onChange={(e) => setRoom(e.target.value)}/>
        <br />
        <button>JOIN</button>
      </form>
    </div>
  )
}

export default Lobby