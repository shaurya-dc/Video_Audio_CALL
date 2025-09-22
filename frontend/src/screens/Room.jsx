import React, { useCallback, useEffect, useState } from 'react'
import { useSocket } from '../context/SocketProvider.jsx'
import ReactPlayer from 'react-player'
import peer from '../service/peer.jsx';
import { useNavigate } from 'react-router-dom';

function Room() {

  const navigate = useNavigate();

  const [remoteSocketId, setRemoteSocketId] = useState(null);
  const [mystream, setStream] = useState();
  const [remoteStream, setRemoteStream] = useState();
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);

  // ---- Audio toggle ----
  const toggleAudio = useCallback(() => {
    if (mystream) {
      mystream.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled; // enable/disable audio
      });
      setIsAudioMuted(prev => !prev);
    }
  }, [mystream]);

  // ---- Video toggle ----
  const toggleVideo = useCallback(() => {
    if (mystream) {
      mystream.getVideoTracks().forEach(track => {
        track.enabled = !track.enabled; // enable/disable video
      });
      setIsVideoOff(prev => !prev);
    }
  }, [mystream]);

  const socket = useSocket();

  const handleUserJoined = useCallback((data) => {
    console.log('New User Joined', data);
    setRemoteSocketId(data.id)
  },[])

  const handleCall = useCallback(async () => {
    const offer = await peer.getOffer();
    socket.emit("user:call", { to: remoteSocketId, offer });
  }, [remoteSocketId, socket]);



  const handleIncomingCall = useCallback(async ({ from, offer }) => {
  setRemoteSocketId(from);

  console.log("Incoming call", from, offer);

  const ans = await peer.getAnswer(offer);
  socket.emit("call:accepted", { to: from, ans });
}, [socket]);


  const handleCallAccept = useCallback(async({from, ans}) => {
    await peer.setAnswer(ans); // should set remote description
    console.log("Call Accepted");
  }, [socket]);

  const handleNegoNeeded = useCallback(async() => {
    const offer = await peer.getOffer();
    socket.emit('peer:nego:needed',{offer,to:remoteSocketId})
  },[socket])

  const handleNegoNeedIncoming = useCallback(async ({from,offer}) => {
    const ans = await peer.getAnswer(offer);
    socket.emit('peer:nego:done',{to:from, ans})
  },[socket])

  const handleNegoFinal = useCallback(async({ans}) => {
    await peer.setAnswer(ans);
  },[socket])

  const handleHangUp = useCallback(() => {
    // 1. Stop my media
    if (mystream) {
      mystream.getTracks().forEach(track => track.stop());
      setStream(null);
    }

    // 2. Close peer connection
    peer.peer.close();

    // (Optional) Reinitialize a fresh peer if user wants to call again
    peer.peer = new RTCPeerConnection({
      iceServers: [
        { urls: ["stun:stun.l.google.com:19302", "stun:global.stun.twilio.com:3478"] }
      ]
    });
    
    navigate('/hungUp')
    socket.emit("user:hangup", { to: remoteSocketId });

    // 4. Reset UI state
    setRemoteSocketId(null);
    setRemoteStream(null);
  }, [mystream, remoteSocketId, socket]);

  useEffect(() => {
    const startStream = async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setStream(stream);

      stream.getTracks().forEach(track => peer.peer.addTrack(track, stream));
    };

    startStream();
  }, []);

  useEffect(()=> {
    peer.peer.addEventListener('negotiationneeded',handleNegoNeeded)

    return ()=>{
      peer.peer.removeEventListener('negotiationneeded',handleNegoNeeded)
    }
  },[handleNegoNeeded])

  useEffect(() => {
    peer.peer.addEventListener('track',async ev => {
      const remotestream = ev.streams
      setRemoteStream(remotestream[0])
    })
  },[])

  useEffect(() => {
    socket.on('user:joined', handleUserJoined)
    socket.on('Incoming-Call', handleIncomingCall)
    socket.on("call:accepted", handleCallAccept)
    socket.on('peer:nego:needed',handleNegoNeedIncoming)
    socket.on('peer:nego:final',handleNegoFinal)
    socket.on("user:hangup",handleHangUp)

    return () => {
      socket.off('user:joined', handleUserJoined)
      socket.off('Incoming-Call', handleIncomingCall)
      socket.off("call:accepted", handleCallAccept)
      socket.off('peer:nego:final',handleNegoFinal)
      socket.off("user:hangup",handleHangUp)
    }
  },[socket, handleUserJoined, handleIncomingCall, handleNegoNeedIncoming, handleNegoFinal,handleHangUp])

  return (
    <div>
      <h1>Room</h1>
      <h2>{!remoteSocketId?'No One in Room':'Connected'}</h2>
      {remoteSocketId && <button onClick={handleCall}>CALL</button>}
      
      {mystream && (
        <div style={{ marginTop: "10px" }}>
          <button onClick={toggleAudio}>
            {isAudioMuted ? "Unmute" : "Mute"}
          </button>
          <button onClick={toggleVideo}>
            {isVideoOff ? "Turn Video On" : "Turn Video Off"}
          </button>
        </div>
      )}

      My Stream
      {mystream && (<video
        autoPlay
        playsInline
        
        ref={(videoEl) => {
          if (videoEl) {
            videoEl.srcObject = mystream;
          }
        }}
        style={{ width: "400px", height: "300px", backgroundColor: "black" }}
        />
      )}<br />
      Remote Stream
      {remoteStream && (<video
        autoPlay
        playsInline
        muted
        ref={(videoEl) => {
          if (videoEl) {
            videoEl.srcObject = remoteStream;
          }
        }}
        style={{ width: "400px", height: "300px", backgroundColor: "black" }}
        />
      )}
      {remoteStream && <button onClick={handleHangUp}>Hung Up</button>}
    </div>
  )
}

export default Room