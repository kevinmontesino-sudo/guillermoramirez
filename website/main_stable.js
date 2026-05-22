document.addEventListener('DOMContentLoaded', () => {
    // 1. Reveal Animation Engine
    const revealElements = document.querySelectorAll('.reveal');
    const animatedLines = document.querySelectorAll('.animated-line');

    const revealOptions = {
        threshold: 0.1,
        rootMargin: "0px 0px -100px 0px" // Trigger slightly before it comes into view
    };

    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                observer.unobserve(entry.target);
            }
        });
    }, revealOptions);

    revealElements.forEach(el => revealObserver.observe(el));
    animatedLines.forEach(line => revealObserver.observe(line));

    // 2. Parallax Effect for Images
    const parallaxImages = document.querySelectorAll('.parallax-img');

    window.addEventListener('scroll', () => {
        let scrollY = window.pageYOffset;

        parallaxImages.forEach(img => {
            // Speed factor
            let speed = 0.15;
            // Get element position
            let rect = img.parentElement.getBoundingClientRect();
            let elementVisible = rect.top < window.innerHeight && rect.bottom > 0;

            if (elementVisible) {
                // Calculate parallax offset
                let yPos = (rect.top - window.innerHeight / 2) * speed;
                // Move the image inside its masking container
                img.style.transform = `translateY(${yPos}px)`;
            }
        });
    });

    // 3. Dark Mode Frame Border Detection
    const darkSections = document.querySelectorAll('.bg-dark');

    window.addEventListener('scroll', () => {
        let isDark = false;
        let viewportMiddle = window.innerHeight / 2;

        darkSections.forEach(section => {
            let rect = section.getBoundingClientRect();
            // If the middle of the screen is over a dark section
            if (rect.top <= viewportMiddle && rect.bottom >= viewportMiddle) {
                isDark = true;
            }
        });

        if (isDark) {
            document.body.classList.add('dark-mode-active');
        } else {
            document.body.classList.remove('dark-mode-active');
        }
    });
});
