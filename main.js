import { GameState } from './state.js';
import { HubScene } from './hub.js';
import { startChapterSimulation } from './adventure.js';
import { AudioManager } from './audio.js';
import nipplejs from 'https://esm.sh/nipplejs';

// --- INITIALIZATION ---
// Wrap in DOMContentLoaded to prevent null references
document.addEventListener('DOMContentLoaded', async () => {
    
    const gameState = new GameState();
    const audioManager = new AudioManager();
    const canvas = document.getElementById('canvas');
    const loadingScreen = document.getElementById('loading-overlay'); // Fixed ID from index.html
    const navigatorText = document.getElementById('interaction-prompt');
    const terminalOverlay = document.getElementById('terminal-overlay');
    const terminalCloseBtn = document.getElementById('close-terminal-btn');
    const terminalLaunchBtn = document.getElementById('launch-sim-btn');
    const mobileControls = document.getElementById('ui-layer'); // Use UI layer for appending mobile controls
    const startBtn = document.getElementById('start-btn');
    const terminalOutput = document.getElementById('terminal-body');
    const terminalInput = document.getElementById('terminal-input');

    // Preload Audio
    async function loadAudioAssets() {
        try {
            await Promise.all([
                audioManager.loadSound('music_hub', 'sound_music_hub.mp3'),
                audioManager.loadSound('door_open', 'sound_door_open.mp3'),
                audioManager.loadSound('success', 'sound_success.mp3'),
                audioManager.loadSound('scan', 'sound_scan.mp3'),
                audioManager.loadSound('typing', 'sound_typing.mp3'),
                audioManager.loadSound('welcome', 'sound_voice_welcome.mp3'),
                audioManager.loadSound('complete', 'sound_voice_keys_complete.mp3'),
                audioManager.loadSound('hover', 'sound_key_hover.mp3'),
                audioManager.loadSound('enter', 'sound_enter_key.mp3')
            ]);
            console.log("Audio Assets Loaded");
        } catch (e) {
            console.warn("Audio load failed", e);
        }
    }
    loadAudioAssets();

    // Ensure UI reflects current state
    gameState.updateUI();

    // --- SCENE SETUP ---
    let hubScene;
    if (canvas) {
        try {
            hubScene = new HubScene(canvas, gameState, handleDoorSelect);
        } catch (e) {
            console.error("Critical Error initializing HubScene:", e);
            document.body.innerHTML += `<div style="color:red;z-index:999;position:absolute;">CRITICAL SYSTEM FAILURE: ${e.message}</div>`;
        }
    } else {
        console.error("Canvas element not found!");
    }

    // Start Button Logic
    if (startBtn) {
        startBtn.addEventListener('click', () => {
            audioManager.resume();
            audioManager.playMusic('music_hub', 0.4);
            audioManager.playSound('welcome');
            
            const startScreen = document.getElementById('start-screen');
            startScreen.classList.add('hidden');
            
            // Remove start screen after fade to allow clicking through
            setTimeout(() => {
                startScreen.style.display = 'none';
            }, 1000);

            if (hubScene && hubScene.controls) {
                hubScene.controls.lock();
            }
        });
    }

    // Handle loading screen
    if (loadingScreen) {
        setTimeout(() => {
            loadingScreen.classList.add('hidden');
        }, 1000);
    }

    // --- MOBILE CONTROLS ---
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile) {
        console.log("Mobile detected, initializing joystick");
        // Create a zone for nipple.js
        const zone = document.createElement('div');
        zone.id = 'joystick-zone';
        zone.style.position = 'absolute';
        zone.style.bottom = '50px';
        zone.style.left = '50px';
        zone.style.width = '150px';
        zone.style.height = '150px';
        zone.style.zIndex = '100';
        zone.style.pointerEvents = 'auto'; // Ensure it captures touch
        document.body.appendChild(zone);

        const manager = nipplejs.create({
            zone: zone,
            mode: 'static',
            position: { left: '50%', top: '50%' },
            color: 'white',
            size: 100
        });
        
        manager.on('move', (evt, data) => {
            if (hubScene) {
                const angle = data.angle.radian;
                const force = Math.min(data.force, 1.0); 
                
                const forward = Math.sin(angle) * force;
                const right = Math.cos(angle) * force;

                hubScene.move.forward = forward > 0.3;
                hubScene.move.backward = forward < -0.3;
                hubScene.move.right = right > 0.3;
                hubScene.move.left = right < -0.3;
            }
        });
        
        manager.on('end', () => {
            if (hubScene) {
                hubScene.move.forward = false;
                hubScene.move.backward = false;
                hubScene.move.right = false;
                hubScene.move.left = false;
            }
        });

        // Touch Look (Right side of screen)
        let lastTouchX = 0;
        let lastTouchY = 0;
        
        document.addEventListener('touchstart', (e) => {
            const touch = e.touches[0];
            // Only capture if on right half and not interacting with UI
            if (touch.clientX > window.innerWidth / 2) {
                lastTouchX = touch.clientX;
                lastTouchY = touch.clientY;
            }
        });

        document.addEventListener('touchmove', (e) => {
            const touch = e.touches[0];
            if (touch.clientX > window.innerWidth / 2) {
                // Prevent scrolling
                e.preventDefault(); 
                
                const deltaX = touch.clientX - lastTouchX;
                const deltaY = touch.clientY - lastTouchY;
                
                if (hubScene) {
                    hubScene.handleMobileLook(deltaX, deltaY);
                }
                
                lastTouchX = touch.clientX;
                lastTouchY = touch.clientY;
            }
        }, { passive: false });
    }

    // --- INTERACTION LOGIC ---
    let currentPendingDoor = null;

    function handleDoorSelect(doorData) {
        audioManager.resume();
        audioManager.playSound('door_open');
        if (hubScene && hubScene.controls) {
            hubScene.controls.unlock();
        }
        
        const colorKey = ["Gold", "Red", "Green", "Blue", "Cyan", "Orange", "Violet"][doorData.id - 1];
        
        if (gameState.hasKey(colorKey)) {
            if (navigatorText) {
                 navigatorText.innerText = `You have already stabilized the ${doorData.name} distortion.`;
                 navigatorText.classList.add('visible');
                 setTimeout(() => navigatorText.classList.remove('visible'), 3000);
            }
            if (!isMobile) hubScene.controls.lock();
            return;
        }

        // Open Terminal
        if (terminalOverlay) {
            terminalOverlay.classList.remove('hidden');
            terminalOutput.innerHTML = `DISTORTION DETECTED: ${doorData.name}\nTHEME: ${doorData.theme}\n\n[SYSTEM]: Connection established.\n[SYSTEM]: Ready to initialize simulation.\n\n> PRESS 'ENTER SIMULATION' TO BEGIN...`;
            terminalInput.value = "";
            currentPendingDoor = doorData;
        }
    }

    // Launch Simulation Button
    if (terminalLaunchBtn) {
        terminalLaunchBtn.addEventListener('click', () => {
            if (!currentPendingDoor) return;
            
            const doorData = currentPendingDoor;
            terminalOutput.innerHTML += "\n\n[SYSTEM]: LOADING SCENARIO DATA...\n";
            
            const terminalElements = {
                output: terminalOutput,
                input: terminalInput,
                container: terminalOutput
            };

            // Load Prompt
            fetch(doorData.promptFile || 'MASTER_GAME_BIBLE.md') 
                .then(res => {
                    if(!res.ok) throw new Error("Prompt file not found");
                    return res.text();
                })
                .then(text => {
                    startChapterSimulation({
                        name: doorData.name,
                        color: ["Gold", "Red", "Green", "Blue", "Cyan", "Orange", "Violet"][doorData.id - 1],
                        theme: doorData.theme,
                        setting: `A distorted version of ${doorData.theme}`,
                        promptText: text
                    }, terminalElements, (earnedKey) => {
                        // SUCCESS CALLBACK
                        audioManager.playSound('success');
                        gameState.addKey(earnedKey);
                        if (hubScene) hubScene.updateKeysDisplay();
                        
                        // Close terminal
                        setTimeout(() => {
                            terminalOverlay.classList.add('hidden');
                            currentPendingDoor = null;
                            if (hubScene && !isMobile) hubScene.controls.lock();
                            
                            // Check for Finale
                            if (gameState.state.KEYS_COLLECTED.length === 7) {
                                launchFinale();
                            }
                        }, 2000);
                    });
                })
                .catch(err => {
                    terminalOutput.innerText += `\nERROR: ${err.message}\nSYSTEM HALTED.`;
                    console.error(err);
                });
        });
    }

    // Debug Button
    const debugBtn = document.getElementById('debug-complete-btn');
    if (debugBtn) {
        debugBtn.addEventListener('click', () => {
            if (currentPendingDoor) {
                const key = ["Gold", "Red", "Green", "Blue", "Cyan", "Orange", "Violet"][currentPendingDoor.id - 1];
                gameState.addKey(key);
                if (hubScene) hubScene.updateKeysDisplay();
                terminalOverlay.classList.add('hidden');
                currentPendingDoor = null;
                if (!isMobile) hubScene.controls.lock();
                 if (gameState.state.KEYS_COLLECTED.length === 7) {
                    launchFinale();
                }
            }
        });
    }

    // Terminal Close Button
    if (terminalCloseBtn) {
        terminalCloseBtn.addEventListener('click', () => {
            terminalOverlay.classList.add('hidden');
            currentPendingDoor = null;
            if (hubScene && !isMobile) hubScene.controls.lock();
        });
    }

    // --- FINALE SEQUENCE ---
    function launchFinale() {
        // Step 1: Warning
        setTimeout(() => {
            if (navigatorText) {
                navigatorText.innerText = "WARNING: CRITICAL SYSTEM FAILURE. THE OCTAVE IS READY.";
                navigatorText.style.color = "red";
                navigatorText.classList.add('visible');
            }
            audioManager.playSound('scan');
        }, 1000);

        // Step 2: Glitch and Audio build up
        setTimeout(() => {
            document.body.classList.add('glitch-active');
            audioManager.playSound('complete');
            if (hubScene) hubScene.scene.background = new THREE.Color(0xff0000); // Visual alarm in 3D
        }, 3000);

        // Step 3: Launch Terminal
        setTimeout(() => {
            document.body.classList.remove('glitch-active');
            
            // White Flash
            const flash = document.getElementById('white-flash');
            if (flash) flash.style.opacity = 1;

            setTimeout(() => {
                terminalOverlay.classList.remove('hidden');
                terminalOutput.innerText = "LOADING FINAL CHANNEL...";
                terminalOutput.style.color = "white";
                terminalInput.style.color = "white";
                terminalInput.style.borderColor = "white";
                document.getElementById('terminal-title').innerText = "SYSTEM CRITICAL";
                document.getElementById('terminal-title').style.color = "red";
                
                // Fade out white flash
                if (flash) flash.style.opacity = 0;

                const terminalElements = { output: terminalOutput, input: terminalInput, container: terminalOutput };

                fetch('CHAPTER_8_THE_STATIC_PROMPT.md')
                    .then(res => res.text())
                    .then(text => {
                        startChapterSimulation({
                            name: "THE STATIC",
                            color: "White",
                            theme: "Finale",
                            setting: "The Glitch",
                            promptText: text
                        }, terminalElements, (key) => {
                            // VICTORY SCREEN
                            document.body.innerHTML = "";
                            const div = document.createElement('div');
                            div.style.cssText = "display:flex;justify-content:center;align-items:center;height:100vh;background:white;color:black;font-family:Courier New;flex-direction:column;text-align:center;animation:fadeIn 2s;";
                            div.innerHTML = `
                                <h1 style="font-size:3rem;margin-bottom:1rem;letter-spacing:5px;">SYSTEM RESTORED</h1>
                                <p style="font-size:1.5rem;">THE OCTAVE IS COMPLETE.</p>
                                <p style="font-size:1rem;margin-top:2rem;">Thank you for playing.</p>
                                <button id="reset-btn" style="margin-top:40px;padding:15px 30px;border:2px solid black;background:transparent;cursor:pointer;font-family:inherit;font-weight:bold;font-size:1.2rem;transition:all 0.3s;">RESET SIMULATION</button>
                            `;
                            document.body.appendChild(div);
                            
                            // Simple fade in animation for victory
                            const style = document.createElement('style');
                            style.innerHTML = `@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }`;
                            document.head.appendChild(style);
                            
                            document.getElementById('reset-btn').onclick = () => {
                                localStorage.removeItem('chromashift_save_data');
                                location.reload();
                            };
                            
                            // Play success sound
                            audioManager.playMusic('music_hub', 0); // Stop music
                            audioManager.playSound('success');
                        });
                    })
                    .catch(err => {
                        console.error(err);
                        terminalOutput.innerText = "ERROR LOADING FINALE. CHECK CONSOLE.";
                    });
            }, 1000);
        }, 7000);
    }

    // Shake Animation Style
    const style = document.createElement('style');
    style.innerHTML = `
    @keyframes shake {
      0% { transform: translate(1px, 1px) rotate(0deg); }
      10% { transform: translate(-1px, -2px) rotate(-1deg); }
      20% { transform: translate(-3px, 0px) rotate(1deg); }
      30% { transform: translate(3px, 2px) rotate(0deg); }
      40% { transform: translate(1px, -1px) rotate(1deg); }
      50% { transform: translate(-1px, 2px) rotate(-1deg); }
      60% { transform: translate(-3px, 1px) rotate(0deg); }
      70% { transform: translate(3px, 1px) rotate(-1deg); }
      80% { transform: translate(-1px, -1px) rotate(1deg); }
      90% { transform: translate(1px, 2px) rotate(0deg); }
      100% { transform: translate(1px, -2px) rotate(-1deg); }
    }
    `;
    document.head.appendChild(style);

});