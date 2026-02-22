// Text Adventure Engine using WebSim AI

export async function startChapterSimulation(chapterData, terminalElements, onComplete) {
    const { output, input, container } = terminalElements;
    
    // Clear previous
    output.innerHTML = "";
    input.value = "";
    input.disabled = false;
    input.focus();

    // Context setup
    let history = [];
    
    // Construct the System Prompt
    // If chapterData.promptText is provided (loaded from MD), use it.
    // Otherwise fallback to generic (should not happen if assets are loaded).
    let basePrompt = chapterData.promptText || `
    You are the Simulation Engine for CHROMASHIFT. 
    Current Chapter: ${chapterData.name} (${chapterData.color}).
    Theme: ${chapterData.theme}.
    Setting: ${chapterData.setting}.
    Start immediately by describing the scene.
    `;

    // Inject the Game Engine Protocol (JSON Handshake)
    const systemPrompt = `
${basePrompt}

---
### SYSTEM OVERRIDE: GAME ENGINE PROTOCOL
You are running inside a Javascript Game Engine. You MUST follow these output rules:

1. **Conciseness:** Keep responses atmospheric but concise (2-4 sentences max per turn).
2. **JSON Signal:** When the player achieves the specific WIN CONDITION described in the prompt above, you MUST append a JSON object to the very end of your response.
   Format: {"status": "complete", "key": "${chapterData.color}"}
   
   Example:
   "...The ghost fades away. You are safe.
   {"status": "complete", "key": "${chapterData.color}"}"

3. **Fail State:** If the player fails/dies (Sin condition), describe the failure and restart the loop immediately.
4. **Initialization:** Start the simulation immediately based on the "INITIALIZATION COMMAND" in the prompt.
    `;

    // Append message helper
    const appendMessage = (role, text) => {
        const div = document.createElement('div');
        div.className = `msg-${role}`;
        div.style.marginBottom = "10px";
        div.style.color = role === 'user' ? '#fff' : 'inherit';
        
        // Check for JSON completion token in AI response
        let displayText = text;
        let completionData = null;
        
        // Robust JSON extraction
        // Look for JSON object at the end of the string, even if slightly malformed
        const jsonMatch = text.match(/(\{[\s\S]*?"status":\s*"complete"[\s\S]*?\})\s*$/) || 
                          text.match(/(\{[\s\S]*?"key":\s*"[\w]+"[\s\S]*?\})\s*$/);

        if (jsonMatch) {
            displayText = text.replace(jsonMatch[0], '').trim(); 
            try {
                // Sanitize potential markdown code blocks if AI wraps JSON in ```json ... ```
                let jsonStr = jsonMatch[0].replace(/```json/g, '').replace(/```/g, '');
                completionData = JSON.parse(jsonStr);
            } catch(e) { 
                console.error("JSON Parse error", e);
                // Fallback attempt to extract key if rigid parsing fails
                const keyMatch = text.match(/"key":\s*"([^"]+)"/);
                if (keyMatch) {
                    completionData = { status: "complete", key: keyMatch[1] };
                }
            }
        }

        div.innerText = role === 'user' ? `> ${displayText}` : displayText;
        output.appendChild(div);
        container.scrollTop = container.scrollHeight;

        return completionData;
    };

    // Initial AI Call
    const callAI = async (userText = null) => {
        input.disabled = true;
        
        const messages = [{ role: "system", content: systemPrompt }];
        // Keep context window manageable
        const recentHistory = history.slice(-10);
        recentHistory.forEach(h => messages.push(h));
        
        if (userText) {
            messages.push({ role: "user", content: userText });
            history.push({ role: "user", content: userText });
        } else {
            // First run trigger
            messages.push({ role: "user", content: "Initialize simulation." });
        }

        try {
            const completion = await websim.chat.completions.create({
                messages: messages
            });
            
            const aiText = completion.content;
            history.push({ role: "assistant", content: aiText });
            
            const success = appendMessage("assistant", aiText);
            
            if (success && success.status === "complete") {
                input.disabled = true;
                setTimeout(() => {
                    appendMessage("system", `\n[SYSTEM]: DISTORTION CORRECTED. ${success.key.toUpperCase()} KEY ACQUIRED.`);
                    setTimeout(() => {
                        onComplete(success.key);
                    }, 2000);
                }, 1000);
                return;
            }

        } catch (err) {
            appendMessage("system", "ERROR: CONNECTION LOST. RETRYING...");
            console.error(err);
        }
        
        input.disabled = false;
        input.focus();
    };

    // Start
    await callAI(null);

    // Input handler
    const handleInput = async (e) => {
        if (e.key === 'Enter' && input.value.trim() !== "") {
            const val = input.value.trim();
            appendMessage("user", val);
            input.value = "";
            await callAI(val);
        }
    };

    // Attach listener (ensure we don't duplicate)
    input.onkeydown = handleInput;
}