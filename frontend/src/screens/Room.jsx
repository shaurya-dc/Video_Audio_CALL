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
  const [incomingCall, setIncomingCall] = useState(null);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState(null);
  const [screenTrack, setScreenTrack] = useState(null);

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


  const handleIncomingCall = useCallback(({ from, offer }) => {
    console.log("Incoming call from", from);
    setIncomingCall({ from, offer });
  }, []);


  const acceptCall = useCallback(async () => {
    if (!incomingCall) return;
    const { from, offer } = incomingCall;
    const ans = await peer.getAnswer(offer);
    socket.emit("call:accepted", { to: from, ans });
    setRemoteSocketId(from);
    setIncomingCall(null);
  }, [incomingCall, socket]);

  const rejectCall = useCallback(() => {
    if (!incomingCall) return;
    const { from } = incomingCall;
    socket.emit("call:rejected", { to: from });
    setIncomingCall(null);
  }, [incomingCall, socket]);



  const handleCallAccept = useCallback(async({from, ans}) => {
    await peer.setAnswer(ans); // should set remote description
    console.log("Call Accepted");
  }, [socket]);

  const handleNegoNeeded = useCallback(async() => {
    const offer = await peer.getOffer();
    socket.emit('peer:nego:offer',{offer,to:remoteSocketId})
  },[socket,remoteSocketId])


  const handleNegoNeedIncoming = useCallback(async ({ from, offer }) => {
    const ans = await peer.getAnswer(offer);
    socket.emit("peer:nego:answer", { to: from, ans });
  }, [socket]);


  const handleNegoFinal = useCallback(async({ans}) => {
    await peer.peer.setRemoteDescription(ans);
    const remoteTracks = peer.peer.getReceivers()
    .map(r => r.track)
    .filter(Boolean);

    setRemoteStream(new MediaStream(remoteTracks));
  },[])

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





   const handleStopScreenShare = useCallback(async () => {
  if (!screenTrack) return;

  screenTrack.stop(); // stop the screen track

  // Get camera track
  const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
  const camTrack = camStream.getVideoTracks()[0];

  // Replace video track in peer connection
  const sender = peer.peer.getSenders().find(s => s.track && s.track.kind === "video");
  if (sender) {
    sender.replaceTrack(camTrack);
  }

  // Update local stream for preview
  setStream(prevStream => {
    if (!prevStream) return camStream;
    const newStream = new MediaStream([
      ...prevStream.getAudioTracks(),
      camTrack
    ]);
    return newStream;
  });

  setScreenTrack(null);
  setIsScreenSharing(false);
}, [screenTrack]);







const handleScreenShare = useCallback(async () => {
  try {
    const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const screenTrack = screenStream.getVideoTracks()[0];

    // Replace the video track in peer connection
    const sender = peer.peer.getSenders().find(s => s.track && s.track.kind === "video");
    if (sender) {
      await sender.replaceTrack(screenTrack);
    }

    // Update local preview
    setStream(prevStream => {
      if (!prevStream) return screenStream;
      const newStream = new MediaStream([
        ...prevStream.getAudioTracks(),
        screenTrack
      ]);
      return newStream;
    });

    setScreenTrack(screenTrack);
    setIsScreenSharing(true);

    // Auto-stop handler
    screenTrack.onended = () => handleStopScreenShare();

    const offer = await peer.getOffer();
    socket.emit("peer:nego:offer", { offer, to: remoteSocketId });
  } catch (err) {
    console.error("Error sharing screen:", err);
  }
}, [handleStopScreenShare,socket,remoteSocketId]);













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
    // This is the core function that will update the remote stream state
    const updateRemoteStream = () => {
        const remoteTracks = [];
        // Iterate through all receivers and collect their tracks
        peer.peer.getReceivers().forEach(receiver => {
            if (receiver.track) {
                remoteTracks.push(receiver.track);
            }
        });
        
        // Only update the state if there are tracks to display
        if (remoteTracks.length > 0) {
            // Create a new MediaStream to ensure React detects a state change
            const newRemoteStream = new MediaStream(remoteTracks);
            setRemoteStream(newRemoteStream);
        } else {
            // If no tracks, clear the remote stream
            setRemoteStream(null);
        }
    };

    // Listen for the 'track' event
    const handleTrackEvent = (ev) => {
        console.log("Track event received:", ev);
        // We call our unified update function
        updateRemoteStream();
    };

    // Listen for the final negotiation answer from the initiator
    const handleNegoFinal = async ({ ans }) => {
        console.log("Final negotiation answer received:", ans);
        await peer.peer.setRemoteDescription(ans);
        // After setting the remote description, update the stream
        updateRemoteStream();
    };

    // Attach all necessary event listeners
    peer.peer.addEventListener('track', handleTrackEvent);
    socket.on('peer:nego:answer', handleNegoFinal);

    return () => {
        // Clean up listeners on component unmount
        peer.peer.removeEventListener('track', handleTrackEvent);
        socket.off('peer:nego:answer', handleNegoFinal);
    };
}, [socket, setRemoteStream]); // Add setRemoteStream to the dependency array


  useEffect(() => {
    socket.on('user:joined', handleUserJoined)
    socket.on("Incoming-Call", handleIncomingCall);
    socket.on("call:rejected", ({ from }) => {
      console.log("Call rejected by", from);
      alert("Your call was rejected");
      setRemoteSocketId(null);
    });
    socket.on("call:accepted", handleCallAccept)
    socket.on('peer:nego:offer', handleNegoNeedIncoming);
    socket.on('peer:nego:answer', handleNegoFinal);
    socket.on("user:hangup",handleHangUp)

    return () => {
      socket.off('user:joined', handleUserJoined)
      socket.off("Incoming-Call", handleIncomingCall);
      socket.off("call:rejected");
      socket.off("call:accepted", handleCallAccept)
      socket.off('peer:nego:offer', handleNegoNeedIncoming);
      socket.off('peer:nego:answer', handleNegoFinal);
      socket.off("user:hangup",handleHangUp)
    }
  },[socket, handleUserJoined, handleIncomingCall, handleNegoNeedIncoming, handleNegoFinal,handleHangUp])

  return (
    <div>
      <h1>Room</h1>
      <h2>{!remoteSocketId?'No One in Room':'Connected'}</h2>

      My Stream
      {mystream && (<video
        autoPlay
        playsInline
        muted
        ref={(videoEl) => {
          if (videoEl) {
            videoEl.srcObject = mystream;
          }
        }}
        style={{ width: "400px", height: "300px", backgroundColor: "black" }}
        />
      )}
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

      {incomingCall && (
        <div style={{ border: "1px solid black", padding: "10px", marginTop: "10px" }}>
          <p>Incoming call from {incomingCall.from}</p>
          <button onClick={acceptCall}>Accept</button>
          <button onClick={rejectCall}>Reject</button>
        </div>
      )}

      {mystream && (
        <div>
          {!isScreenSharing
            ? <button onClick={handleScreenShare}>Share Screen</button>
            : <button onClick={handleStopScreenShare}>Stop Screen Share</button>}
        </div>
      )}
      {remoteStream && <button onClick={handleHangUp}>Hung Up</button>}
    </div>
  )
}

export default Room