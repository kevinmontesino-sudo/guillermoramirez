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

        // Add scrolled class for glassmorphic transition
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                navBar.classList.add('scrolled');
            } else {
                navBar.classList.remove('scrolled');
            }
        });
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

    // 4. PREMIUM SCROLL PROGRESS TRACKER
    const progressIndicator = document.querySelector('.scroll-progress');
    if (progressIndicator) {
        window.addEventListener('scroll', () => {
            const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
            if (totalHeight > 0) {
                const progress = (window.scrollY / totalHeight) * 100;
                progressIndicator.style.width = `${progress}%`;
            }
        });
    }

});
