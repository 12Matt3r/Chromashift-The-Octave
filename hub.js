import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class HubScene {
    constructor(canvas, gameState, onDoorSelect) {
        this.canvas = canvas;
        this.gameState = gameState;
        this.onDoorSelect = onDoorSelect;
        
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.raycaster = new THREE.Raycaster();
        this.move = { forward: false, backward: false, left: false, right: false };
        this.doors = [];
        this.interactable = null; // Currently hovered object
        this.keysGroup = new THREE.Group();
        this.finaleTriggered = false;

        this.init();
    }

    init() {
        if (!this.canvas) {
            console.error("HubScene: Canvas element missing");
            return;
        }

        // Scene Setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xdddddd);
        this.scene.fog = new THREE.FogExp2(0xdddddd, 0.02);

        // Camera
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 1.7, 5); // Start slightly back

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;

        // Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(5, 10, 7);
        dirLight.castShadow = true;
        this.scene.add(dirLight);

        // Floor
        const planeGeometry = new THREE.PlaneGeometry(100, 100);
        const planeMaterial = new THREE.MeshStandardMaterial({ 
            color: 0xffffff, 
            roughness: 0.1, 
            metalness: 0.1 
        });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        plane.rotation.x = -Math.PI / 2;
        plane.receiveShadow = true;
        this.scene.add(plane);

        // Controls
        this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
        this.scene.add(this.controls.getObject());
        
        // Input Listeners
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
        
        // Use a click handler on the canvas/renderer specifically to avoid UI conflict
        this.renderer.domElement.addEventListener('click', () => {
            const terminalHidden = document.getElementById('terminal-overlay').classList.contains('hidden');
            if (!this.controls.isLocked && terminalHidden) {
                this.controls.lock();
            } else if (this.controls.isLocked && this.interactable && terminalHidden) {
                // Click interaction
                this.onDoorSelect(this.interactable.userData);
            }
        });

        // Key Press for Interaction
        document.addEventListener('keydown', (e) => {
            const terminalHidden = document.getElementById('terminal-overlay').classList.contains('hidden');
            if (e.code === 'KeyE' && this.controls.isLocked && this.interactable && terminalHidden) {
                this.onDoorSelect(this.interactable.userData);
            }
        });

        // Load Textures
        const loader = new THREE.TextureLoader();
        this.doorTexture = loader.load('door_texture.png');

        // Build World
        this.buildDoors();
        this.buildPedestal();
        this.buildParticles();

        // Start Loop
        this.animate();

        // Handle Resize
        window.addEventListener('resize', () => this.onWindowResize());
    }

    buildDoors() {
        const doorGeo = new THREE.BoxGeometry(1.2, 2.5, 0.1);
        const radius = 6;
        
        // Colors corresponding to distortions
        const chapters = [
            { id: 1, color: 0xFFD700, name: "PRIDE", theme: "Ancient Egypt", promptFile: "CHAPTER_1_EGYPT_PROMPT.md" },
            { id: 2, color: 0xFF0000, name: "WRATH", theme: "WWII", promptFile: "CHAPTER_2_WWII_PROMPT.md" },
            { id: 3, color: 0x00FF00, name: "GREED", theme: "Vice City", promptFile: "CHAPTER_3_VICE_CITY_PROMPT.md" },
            { id: 4, color: 0x0000FF, name: "GLUTTONY", theme: "The Ark", promptFile: "CHAPTER_4_NOAH_PROMPT.md" },
            { id: 5, color: 0x00FFFF, name: "ENVY", theme: "Atlantis", promptFile: "CHAPTER_5_ATLANTIS_PROMPT.md" },
            { id: 6, color: 0xFFA500, name: "LUST", theme: "The Outbreak", promptFile: "CHAPTER_6_ZOMBIE_PROMPT.md" },
            { id: 7, color: 0xEE82EE, name: "SLOTH", theme: "The Butterfly", promptFile: "CHAPTER_7_INCEPTION_PROMPT.md" }
        ];

        chapters.forEach((chap, i) => {
            // Distribute in a semi-circle in front of the player (Player at z=5 looking at 0)
            // We want the doors to be at negative Z or low Z.
            // Angle range: Starts at roughly -120 deg to +120 deg relative to front?
            // Let's place them on the far side of the circle (PI)
            
            // Offset PI so the loop starts from the "back" of the room relative to center, facing player
            const totalWidth = Math.PI * 1.5; // 270 degrees
            const startAngle = Math.PI - (totalWidth / 2);
            const theta = startAngle + (i / (chapters.length - 1)) * totalWidth;
            
            const x = Math.sin(theta) * radius;
            const z = Math.cos(theta) * radius;

            const material = new THREE.MeshStandardMaterial({ 
                color: 0x111111,
                map: this.doorTexture,
                emissive: chap.color,
                emissiveIntensity: 0.5,
                roughness: 0.2
            });

            const door = new THREE.Mesh(doorGeo, material);
            door.position.set(x, 1.25, z);
            door.lookAt(0, 1.25, 0); // Face center
            
            door.userData = { 
                type: 'door', 
                ...chap
            };
            
            this.doors.push(door);
            this.scene.add(door);

            // Add Text Label above door (Canvas texture)
            this.addLabel(door, chap.name, chap.color);
        });
    }

    addLabel(parent, text, color) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(0,0,0,0)';
        ctx.fillRect(0,0, 256, 128);
        ctx.font = 'bold 40px Courier New';
        ctx.fillStyle = '#' + new THREE.Color(color).getHexString();
        ctx.textAlign = 'center';
        ctx.fillText(text, 128, 70);

        const tex = new THREE.CanvasTexture(canvas);
        const spriteMat = new THREE.SpriteMaterial({ map: tex });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.position.set(0, 1.8, 0);
        sprite.scale.set(2, 1, 1);
        parent.add(sprite);
    }

    buildPedestal() {
        // Center pedestal
        const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
        const mat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.8 });
        const pedestal = new THREE.Mesh(geo, mat);
        pedestal.position.set(0, 0.5, 0);
        this.scene.add(pedestal);

        // Glass cover effect
        const glassGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.8, 32);
        const glassMat = new THREE.MeshPhysicalMaterial({ 
            color: 0xffffff, 
            transparent: true, 
            opacity: 0.1, 
            roughness: 0, 
            transmission: 0.9, 
            thickness: 1 
        });
        const glass = new THREE.Mesh(glassGeo, glassMat);
        glass.position.set(0, 1.2, 0);
        this.scene.add(glass);

        // Keys Container
        this.keysGroup.position.set(0, 1.3, 0);
        this.scene.add(this.keysGroup);
        
        this.updateKeysDisplay();
    }

    buildParticles() {
        // Floating "Data" particles
        const particlesGeometry = new THREE.BufferGeometry();
        const particlesCount = 2000;
        
        const posArray = new Float32Array(particlesCount * 3);
        
        for(let i = 0; i < particlesCount * 3; i++) {
            // Spread around the room
            posArray[i] = (Math.random() - 0.5) * 50; 
        }
        
        particlesGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
        
        const particlesMaterial = new THREE.PointsMaterial({
            size: 0.05,
            color: 0x00ffff,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending
        });
        
        this.particleSystem = new THREE.Points(particlesGeometry, particlesMaterial);
        this.scene.add(this.particleSystem);
    }

    updateKeysDisplay() {
        // Clear existing
        while(this.keysGroup.children.length > 0){ 
            this.keysGroup.remove(this.keysGroup.children[0]); 
        }

        const collected = this.gameState.state.KEYS_COLLECTED;
        const total = 7;
        const radius = 0.3;

        collected.forEach((colorName, i) => {
            // Map color name to hex
            const map = {
                "Gold": 0xFFD700, "Red": 0xFF0000, "Green": 0x00FF00,
                "Blue": 0x0000FF, "Cyan": 0x00FFFF, "Orange": 0xFFA500,
                "Violet": 0xEE82EE
            };
            const hex = map[colorName] || 0xFFFFFF;

            const geo = new THREE.OctahedronGeometry(0.08);
            const mat = new THREE.MeshStandardMaterial({ 
                color: hex, 
                emissive: hex,
                emissiveIntensity: 0.8
            });
            const mesh = new THREE.Mesh(geo, mat);

            // Arrange in circle
            // If all 7, arrange nicely. If partial, just stack or circle?
            // Let's do a floating circle
            const angle = (i / collected.length) * Math.PI * 2;
            mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * 0.1, Math.sin(angle) * radius);
            
            this.keysGroup.add(mesh);
        });

        // Check for finale visual effect
        if (this.gameState.state.FINAL_GATE_OPEN && !this.finaleTriggered) {
            this.finaleTriggered = true;
            // Maybe turn the light red or something
            this.scene.fog.color.setHex(0x000000);
            this.scene.background.setHex(0x000000);
            // Change floor to black
            // This happens via update loop smoothly ideally, but sudden shift is okay for "Distortion"
        }
    }

    onKeyDown(event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW': this.move.forward = true; break;
            case 'ArrowLeft':
            case 'KeyA': this.move.left = true; break;
            case 'ArrowDown':
            case 'KeyS': this.move.backward = true; break;
            case 'ArrowRight':
            case 'KeyD': this.move.right = true; break;
        }
    }

    onKeyUp(event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW': this.move.forward = false; break;
            case 'ArrowLeft':
            case 'KeyA': this.move.left = false; break;
            case 'ArrowDown':
            case 'KeyS': this.move.backward = false; break;
            case 'ArrowRight':
            case 'KeyD': this.move.right = false; break;
        }
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    handleMobileLook(deltaX, deltaY) {
        const sensitivity = 0.002;
        // PointerLockControls wrapper object (Yaw)
        this.controls.getObject().rotation.y -= deltaX * sensitivity;
        
        // Pitch (X axis) is usually on the camera itself if standard implementation, 
        // or we rotate the camera inside the object.
        // For simplicity with this library version, we'll try rotating the camera directly 
        // or the pitch object if accessible. 
        // Standard PointerLockControls adds camera to a pitch object. 
        // But since we can't easily access the private pitch object, we'll try a safe approach:
        
        // Only modify Pitch if we can access it, otherwise just Yaw is acceptable for mobile MVP.
        // However, we can access rotation directly if we treat it as a free camera when unlocked.
        // But let's try to rotate the camera x.
        this.camera.rotation.x -= deltaY * sensitivity;
        this.camera.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.camera.rotation.x));
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        // Allow movement if locked (desktop) or if inputs active (mobile)
        if (this.controls.isLocked || this.move.forward || this.move.backward || this.move.left || this.move.right) {
            const speed = 0.1;
            if (this.move.forward) this.controls.moveForward(speed);
            if (this.move.backward) this.controls.moveForward(-speed);
            if (this.move.right) this.controls.moveRight(speed);
            if (this.move.left) this.controls.moveRight(-speed);
        }

        // Rotate Keys
        if (this.keysGroup) {
            this.keysGroup.rotation.y += 0.02;
            this.keysGroup.children.forEach((child, i) => {
                child.position.y = Math.sin((Date.now() * 0.002) + i) * 0.1;
            });
        }

        // Particles rotation
        if (this.particleSystem) {
            this.particleSystem.rotation.y += 0.0005;
        }

        // Animate Doors (Float effect)
        const time = Date.now() * 0.001;
        this.doors.forEach((door, i) => {
            door.position.y = 1.25 + Math.sin(time + i) * 0.05;
        });

        // Interaction Raycast
        this.raycaster.setFromCamera(new THREE.Vector2(0,0), this.camera);
        const intersects = this.raycaster.intersectObjects(this.doors);
        
        if (intersects.length > 0) {
            const obj = intersects[0].object;
            // Check distance
            if (intersects[0].distance < 4) {
                this.interactable = obj;
                const prompt = document.getElementById('interaction-prompt');
                if (prompt) {
                    prompt.classList.add('visible');
                    prompt.innerText = `ENTER ${obj.userData.name}`;
                }
            } else {
                this.interactable = null;
                const prompt = document.getElementById('interaction-prompt');
                if (prompt) prompt.classList.remove('visible');
            }
        } else {
            this.interactable = null;
            const prompt = document.getElementById('interaction-prompt');
            if (prompt) prompt.classList.remove('visible');
        }

        this.renderer.render(this.scene, this.camera);
    }
}