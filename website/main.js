document.addEventListener('DOMContentLoaded', () => {

    // 1. HIGH-PERFORMANCE REVEAL ENGINE (Masked Animations)
    // We observe both .reveal-mask (for text) and .reveal-image (for photos)
    const revealElements = document.querySelectorAll('.reveal-mask, .reveal-image');

    // Using Intersection Observer to trigger the 'active' class when deeply in view
    const revealOptions = {
        threshold: 0.1, // Trigger when 10% visible
        rootMargin: "0px 0px -100px 0px" // Trigger slightly before it hits the bottom
    };

    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');

                // Optional: Stop observing once revealed to lock it in place
                // Uncomment the line below if we don't want them hiding when scrolling back up
                observer.unobserve(entry.target);
            }
        });
    }, revealOptions);

    revealElements.forEach(el => revealObserver.observe(el));

    // 2. NAVBAR BLEND MODE & SCROLL OPTIMIZATION
    const navBar = document.querySelector('.navbar');
    if (navBar) {
        setTimeout(() => {
            navBar.classList.add('active');
        }, 100); // Slight delay for critical path render

        // Add scrolled class for glassmorphic transition (using passive scroll listener for buttery performance)
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                navBar.classList.add('scrolled');
            } else {
                navBar.classList.remove('scrolled');
            }
        }, { passive: true });
    }

    // 3. SLEEK MOBILE MENU TRIGGER
    const menuToggle = document.querySelector('.menu-toggle');
    const mobileOverlay = document.querySelector('.mobile-menu-overlay');
    const mobileLinks = document.querySelectorAll('.mobile-link');

    if (menuToggle && mobileOverlay) {
        const toggleMenu = () => {
            const isOpen = menuToggle.classList.toggle('active');
            mobileOverlay.classList.toggle('active');
            
            // Toggle body scrolling to prevent double-scroll bugs
            if (isOpen) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = '';
            }
        };

        menuToggle.addEventListener('click', toggleMenu);

        // Close menu when clicking a link
        mobileLinks.forEach(link => {
            link.addEventListener('click', () => {
                menuToggle.classList.remove('active');
                mobileOverlay.classList.remove('active');
                document.body.style.overflow = '';
            });
        });
    }

    // 4. PREMIUM SCROLL PROGRESS TRACKER (using passive scroll listener for performance)
    const progressIndicator = document.querySelector('.scroll-progress');
    if (progressIndicator) {
        window.addEventListener('scroll', () => {
            const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
            if (totalHeight > 0) {
                const progress = (window.scrollY / totalHeight) * 100;
                progressIndicator.style.width = `${progress}%`;
            }
        }, { passive: true });
    }

    // 5. TECH TERMINAL TYPEWRITER EFFECT
    const terminalBody = document.getElementById('hero-terminal-body');
    if (terminalBody) {
        // Clear static content
        terminalBody.innerHTML = '';

        const steps = [
            { type: 'command', text: 'npm run build:infrastructure' },
            { type: 'instant', html: '<div class="terminal-line t-success">✓ Custom ERP Database clusters successfully synced. [12ms]</div>' },
            { type: 'pause', duration: 400 },
            { type: 'command', text: 'cat manifests/optimization.json' },
            { type: 'instant', html: `<div class="terminal-code">{
  <span class="t-key">"empresa"</span>: <span class="t-val">"Escalar y Crecer"</span>,
  <span class="t-key">"estado"</span>: <span class="t-val">"Procesos Automatizados"</span>,
  <span class="t-key">"leads_ia"</span>: <span class="t-val">"100% Autónomos"</span>,
  <span class="t-key">"orden"</span>: <span class="t-val">"Orden absoluto"</span>,
  <span class="t-key">"infraestructura"</span>: <span class="t-val">"Código puro"</span>
}</div>` },
            { type: 'pause', duration: 500 },
            { type: 'command', text: 'systemctl status automated-leads' },
            { type: 'instant', html: '<div class="terminal-line t-success">● active (running) - "Automatizá tus leads con IA. Cada minuto vale."</div>' },
            { type: 'pause', duration: 400 },
            { type: 'command', text: 'tuempresa-engine --optimize' },
            { type: 'instant', html: '<div class="terminal-line t-success">✓ INFRASTRUCTURE UPGRADE: "Subí a otro nivel. Automatizá y ganá." [Success]</div>' },
            { type: 'pause', duration: 1500 }
        ];

        let currentStep = 0;

        function runNextStep() {
            if (currentStep >= steps.length) {
                // Keep it on screen for 8 seconds, then restart typing loop
                setTimeout(() => {
                    terminalBody.innerHTML = '';
                    currentStep = 0;
                    runNextStep();
                }, 8000);
                return;
            }

            const step = steps[currentStep];

            if (step.type === 'command') {
                // Create a line for the command with prompt and cursor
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
                    if (charIndex < textToType.length) {
                        textSpan.textContent += textToType.charAt(charIndex);
                        charIndex++;
                        // Natural keyboard-like typing speed variation
                        const delay = 35 + Math.random() * 40; 
                        setTimeout(typeChar, delay);
                    } else {
                        // Typing finished, remove active cursor from this line
                        cursorSpan.remove();
                        currentStep++;
                        setTimeout(runNextStep, 400);
                    }
                }

                // Small delay before typing the command
                setTimeout(typeChar, 200);

            } else if (step.type === 'instant') {
                // Append the HTML directly
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = step.html;
                while (tempDiv.firstChild) {
                    terminalBody.appendChild(tempDiv.firstChild);
                }
                terminalBody.scrollTop = terminalBody.scrollHeight;
                currentStep++;
                setTimeout(runNextStep, 500);

            } else if (step.type === 'pause') {
                currentStep++;
                setTimeout(runNextStep, step.duration);
            }
        }

        // Start typing!
        setTimeout(runNextStep, 1000);
    }

});
