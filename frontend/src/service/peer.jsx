class PeerService {
  constructor() {
    if (!this.peer) {
      this.peer = new RTCPeerConnection({
        iceServers: [
          {
            urls: [
              "stun:stun.l.google.com:19302",
              "stun:global.stun.twilio.com:3478",
            ],
          },
        ],
      });
    }
  }

  async getOffer() {
    const offer = await this.peer.createOffer();
    await this.peer.setLocalDescription(offer);   // ✅ correct
    return offer; // { type: "offer", sdp: "..." }
  }

  async getAnswer(offer) {
    await this.peer.setRemoteDescription(offer); // ✅ use remote offer
    const ans = await this.peer.createAnswer();
    await this.peer.setLocalDescription(ans);    // ✅ set your answer locally
    return ans; // { type: "answer", sdp: "..." }
  }

  async setAnswer(ans) {
    await this.peer.setRemoteDescription(ans);   // ✅ apply remote answer
  }
}

export default new PeerService();
