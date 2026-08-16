import { useEffect, useRef } from 'react';

/**
 * Replicates the terminal typewriter effect from main.js exactly.
 * Clears the terminal body and types commands character-by-character,
 * then shows instant output lines, looping forever with an 8s pause.
 */
export default function useTerminalTypewriter(terminalRef) {
  const timeoutsRef = useRef([]);

  useEffect(() => {
    const terminalBody = terminalRef.current;
    if (!terminalBody) return;

    // Clear static content (same as original)
    terminalBody.innerHTML = '';

    const steps = [
      { type: 'command', text: 'analizar tareas repetitivas' },
      { type: 'instant', html: '<div class="terminal-line t-success">✓ Encontramos puntos donde un sistema puede ahorrar tiempo.</div>' },
      { type: 'pause', duration: 400 },
      { type: 'command', text: 'ver resumen' },
      {
        type: 'instant',
        html: `<div class="terminal-code">{
  <span class="t-key">"tarea_manual"</span>: <span class="t-val">"cargar datos a mano"</span>,
  <span class="t-key">"se_puede_automatizar"</span>: <span class="t-val">"muy probable"</span>,
  <span class="t-key">"tiempo_estimado"</span>: <span class="t-val">"a definir con vos"</span>,
  <span class="t-key">"forma_de_hacerlo"</span>: <span class="t-val">"a medida, según tu caso"</span>
}</div>`,
      },
      { type: 'pause', duration: 500 },
      { type: 'command', text: 'siguiente paso' },
      { type: 'instant', html: '<div class="terminal-line t-success">● charlar 15 minutos para ver qué te conviene.</div>' },
      { type: 'pause', duration: 1500 },
    ];

    let currentStep = 0;
    let cancelled = false;

    function addTimeout(fn, delay) {
      const id = setTimeout(fn, delay);
      timeoutsRef.current.push(id);
      return id;
    }

    function runNextStep() {
      if (cancelled) return;
      if (currentStep >= steps.length) {
        addTimeout(() => {
          if (cancelled) return;
          terminalBody.innerHTML = '';
          currentStep = 0;
          runNextStep();
        }, 8000);
        return;
      }

      const step = steps[currentStep];

      if (step.type === 'command') {
        const lineDiv = document.createElement('div');
        lineDiv.className = 'terminal-line';

        const promptSpan = document.createElement('span');
        promptSpan.className = 't-prompt';
        promptSpan.textContent = '$ ';
        lineDiv.appendChild(promptSpan);

        const textSpan = document.createElement('span');
        textSpan.className = 'typing-text';
        lineDiv.appendChild(textSpan);

        const cursorSpan = document.createElement('span');
        cursorSpan.className = 'terminal-cursor';
        lineDiv.appendChild(cursorSpan);

        terminalBody.appendChild(lineDiv);
        terminalBody.scrollTop = terminalBody.scrollHeight;

        let charIndex = 0;
        const textToType = step.text;

        function typeChar() {
          if (cancelled) return;
          if (charIndex < textToType.length) {
            textSpan.textContent += textToType.charAt(charIndex);
            charIndex++;
            const delay = 35 + Math.random() * 40;
            addTimeout(typeChar, delay);
          } else {
            cursorSpan.remove();
            currentStep++;
            addTimeout(runNextStep, 400);
          }
        }

        addTimeout(typeChar, 200);
      } else if (step.type === 'instant') {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = step.html;
        while (tempDiv.firstChild) {
          terminalBody.appendChild(tempDiv.firstChild);
        }
        terminalBody.scrollTop = terminalBody.scrollHeight;
        currentStep++;
        addTimeout(runNextStep, 500);
      } else if (step.type === 'pause') {
        currentStep++;
        addTimeout(runNextStep, step.duration);
      }
    }

    addTimeout(runNextStep, 1000);

    return () => {
      cancelled = true;
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current = [];
    };
  }, [terminalRef]);
}
