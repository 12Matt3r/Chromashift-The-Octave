// Manages the global game state (Keys, progress)
export class GameState {
    constructor() {
        this.storageKey = 'chromashift_save_data';
        this.state = this.load();
    }

    load() {
        const data = localStorage.getItem(this.storageKey);
        if (data) {
            return JSON.parse(data);
        }
        return {
            KEYS_COLLECTED: [],
            CHAPTERS_COMPLETED: 0,
            FINAL_GATE_OPEN: false
        };
    }

    save() {
        // Update derived state
        if (this.state.KEYS_COLLECTED.length === 7) {
            this.state.FINAL_GATE_OPEN = true;
        }
        localStorage.setItem(this.storageKey, JSON.stringify(this.state));
        this.updateUI();
    }

    addKey(color) {
        if (!this.state.KEYS_COLLECTED.includes(color)) {
            this.state.KEYS_COLLECTED.push(color);
            this.state.CHAPTERS_COMPLETED++;
            this.save();
            return true;
        }
        return false;
    }

    hasKey(color) {
        return this.state.KEYS_COLLECTED.includes(color);
    }

    updateUI() {
        const slots = document.querySelectorAll('.key-slot');
        slots.forEach(slot => {
            const color = slot.dataset.color;
            if (this.state.KEYS_COLLECTED.includes(color)) {
                slot.classList.add('active');
                slot.style.color = this.getColorHex(color);
                slot.style.boxShadow = `0 0 10px ${this.getColorHex(color)}`;
                slot.style.backgroundColor = this.getColorHex(color);
            }
        });
    }

    getColorHex(colorName) {
        const colors = {
            'gold': '#FFD700',
            'red': '#FF0000',
            'green': '#00FF00',
            'blue': '#0000FF',
            'cyan': '#00FFFF',
            'orange': '#FFA500',
            'violet': '#EE82EE'
        };
        return colors[colorName] || '#FFFFFF';
    }
}