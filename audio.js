export class AudioManager {
    constructor() {
        this.context = new (window.AudioContext || window.webkitAudioContext)();
        this.buffers = {};
        this.musicNode = null;
        this.ambienceNode = null;
    }

    async loadSound(name, url) {
        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await this.context.decodeAudioData(arrayBuffer);
            this.buffers[name] = audioBuffer;
        } catch (e) {
            console.error(`Failed to load sound: ${name}`, e);
        }
    }

    playSound(name, loop = false, volume = 1.0) {
        if (!this.buffers[name]) return;
        
        const source = this.context.createBufferSource();
        source.buffer = this.buffers[name];
        source.loop = loop;
        
        const gainNode = this.context.createGain();
        gainNode.gain.value = volume;
        
        source.connect(gainNode);
        gainNode.connect(this.context.destination);
        source.start(0);
        return { source, gainNode };
    }

    playMusic(name, volume = 0.5) {
        if (this.musicNode) {
            // Crossfade could go here, but hard stop for now
            this.musicNode.source.stop();
        }
        this.musicNode = this.playSound(name, true, volume);
    }
    
    playAmbience(name, volume = 0.3) {
        if (this.ambienceNode) return; // Already playing
        this.ambienceNode = this.playSound(name, true, volume);
    }

    resume() {
        if (this.context.state === 'suspended') {
            this.context.resume();
        }
    }
}