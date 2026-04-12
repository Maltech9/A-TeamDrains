import './style.css';

console.log('A-Team Drains website loaded');

// Mobile menu toggle logic (to be implemented if needed)

document.addEventListener('DOMContentLoaded', () => {
    // Add active class to current nav link
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.nav-link');

    navLinks.forEach(link => {
        if (link.getAttribute('href') === currentPath || (currentPath === '/' && link.getAttribute('href') === '/index.html')) {
            link.classList.add('active');
        }
    });

    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-links');

    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            const isOpen = navMenu.classList.toggle('open');
            navToggle.setAttribute('aria-expanded', String(isOpen));
            document.body.classList.toggle('nav-open', isOpen);
        });

        navMenu.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navMenu.classList.remove('open');
                navToggle.setAttribute('aria-expanded', 'false');
                document.body.classList.remove('nav-open');
            });
        });
    }

    const contactForm = document.querySelector('#contact-form');
    if (contactForm) {
        const statusEl = document.querySelector('#form-status');
        const submitBtn = contactForm.querySelector('button[type="submit"]');
        const contactConsent = contactForm.querySelector('#contact-consent');

        if (!statusEl || !submitBtn) {
            console.warn('Contact form status elements missing.');
            return;
        }

        contactForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            statusEl.textContent = 'Sending your message...';
            submitBtn.disabled = true;

            const formData = new FormData(contactForm);
            const payload = {
                name: formData.get('name')?.toString().trim() || '',
                phone: formData.get('phone')?.toString().trim() || '',
                message: formData.get('message')?.toString().trim() || ''
            };

            if (!payload.name || !payload.phone || !payload.message) {
                statusEl.textContent = 'Please fill in all fields.';
                submitBtn.disabled = false;
                return;
            }

            if (!contactConsent?.checked) {
                statusEl.textContent = 'Please agree to receive text updates before submitting.';
                submitBtn.disabled = false;
                return;
            }

            try {
                const response = await fetch('/api/send-sms', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result?.error || 'Unable to send message.');
                }

                contactForm.reset();
                statusEl.textContent =
                    'Thanks! We received your note and will text or call you shortly.';
            } catch (error) {
                console.error('Contact form error:', error);
                statusEl.textContent =
                    error.message || 'Something went wrong. Please call us instead.';
            } finally {
                submitBtn.disabled = false;
            }
        });
    }

    const scheduleForm = document.querySelector('#schedule-form');
    if (scheduleForm) {
        const statusEl = document.querySelector('#schedule-status');
        const submitBtn = scheduleForm.querySelector('button[type="submit"]');
        const consentCheckbox = scheduleForm.querySelector('#sms-consent');

        if (!statusEl || !submitBtn) {
            console.warn('Schedule form status elements missing.');
        } else {
            scheduleForm.addEventListener('submit', async (event) => {
                event.preventDefault();

                if (!consentCheckbox?.checked) {
                    statusEl.textContent = 'Please agree to receive text updates so we can confirm your appointment.';
                    return;
                }

                statusEl.textContent = 'Sending your request...';
                submitBtn.disabled = true;

                const formData = new FormData(scheduleForm);
                const name = formData.get('name')?.toString().trim() || '';
                const address = formData.get('address')?.toString().trim() || '';
                const phone = formData.get('phone')?.toString().trim() || '';

                if (!name || !address || !phone) {
                    statusEl.textContent = 'Please complete all required fields.';
                    submitBtn.disabled = false;
                    return;
                }

                const payload = {
                    name,
                    phone,
                    message: `New schedule request for ${address}.`
                };

                try {
                    const response = await fetch('/api/send-sms', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(result?.error || 'Unable to submit request.');
                    }

                    scheduleForm.reset();
                    statusEl.textContent =
                        'Thanks! We received your request and will text or call you with the next available appointment.';
                } catch (error) {
                    console.error('Schedule form error:', error);
                    statusEl.textContent =
                        error.message || 'Something went wrong. Please call us to schedule.';
                } finally {
                    submitBtn.disabled = false;
                }
            });
        }
    }

    // Scroll Animations
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.section, .hero, .card').forEach(el => {
        el.classList.add('fade-in');
        observer.observe(el);
    });

    document.querySelectorAll('[data-review-widget]').forEach((container) => {
        const iframe = container.querySelector('iframe');
        if (!iframe) return;

        const baseSrc = iframe.dataset.baseSrc;
        if (!baseSrc) return;

        const getPageSizeForWidth = (width) => {
            if (width < 450) return 1;
            if (width < 675) return 2;
            if (width < 918) return 3;
            if (width < 1144) return 4;
            return 5;
        };

        const updateSrc = () => {
            const pageSize = getPageSizeForWidth(container.offsetWidth || window.innerWidth);
            const nextSrc = `${baseSrc}${baseSrc.includes('?') ? '&' : '?'}pageSize=${pageSize}`;
            if (iframe.src !== nextSrc) {
                iframe.src = nextSrc;
            }
        };

        updateSrc();

        if (typeof ResizeObserver !== 'undefined') {
            const resizeObserver = new ResizeObserver(updateSrc);
            resizeObserver.observe(container);
        } else {
            window.addEventListener('resize', updateSrc);
        }
    });

    document.querySelectorAll('[data-carousel]').forEach((carousel) => {
        const track = carousel.querySelector('[data-carousel-track]');
        const slides = Array.from(carousel.querySelectorAll('[data-carousel-slide]'));
        const prevBtn = carousel.querySelector('[data-carousel-prev]');
        const nextBtn = carousel.querySelector('[data-carousel-next]');
        const dotsWrap = carousel.querySelector('[data-carousel-dots]');

        if (!track || slides.length === 0) return;

        const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const scrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

        const scrollToSlide = (index) => {
            const clamped = Math.max(0, Math.min(index, slides.length - 1));
            const target = slides[clamped];
            if (!target) return;

            track.scrollTo({ left: target.offsetLeft - track.offsetLeft, behavior: scrollBehavior });
        };

        const stopOtherVideos = (activeIndex) => {
            slides.forEach((slide, idx) => {
                if (idx === activeIndex) return;
                slide.querySelectorAll('video').forEach(video => video.pause());
            });
        };

        const setCurrent = (index) => {
            dotsWrap?.querySelectorAll('button').forEach((dot, dotIdx) => {
                dot.setAttribute('aria-current', String(dotIdx === index));
            });

            if (prevBtn) prevBtn.disabled = index <= 0;
            if (nextBtn) nextBtn.disabled = index >= slides.length - 1;
            stopOtherVideos(index);
        };

        if (dotsWrap) {
            dotsWrap.innerHTML = '';
            slides.forEach((_, idx) => {
                const dot = document.createElement('button');
                dot.type = 'button';
                dot.className = 'carousel-dot';
                dot.setAttribute('aria-label', `Go to video ${idx + 1}`);
                dot.setAttribute('aria-current', String(idx === 0));
                dot.addEventListener('click', () => scrollToSlide(idx));
                dotsWrap.appendChild(dot);
            });
        }

        const getClosestIndex = () => {
            const trackLeft = track.scrollLeft;
            let bestIndex = 0;
            let bestDistance = Infinity;

            slides.forEach((slide, idx) => {
                const left = slide.offsetLeft - track.offsetLeft;
                const distance = Math.abs(left - trackLeft);
                if (distance < bestDistance) {
                    bestDistance = distance;
                    bestIndex = idx;
                }
            });

            return bestIndex;
        };

        let rafId = 0;
        const onScroll = () => {
            cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => setCurrent(getClosestIndex()));
        };

        track.addEventListener('scroll', onScroll, { passive: true });

        prevBtn?.addEventListener('click', () => scrollToSlide(getClosestIndex() - 1));
        nextBtn?.addEventListener('click', () => scrollToSlide(getClosestIndex() + 1));

        carousel.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                scrollToSlide(getClosestIndex() - 1);
            }
            if (event.key === 'ArrowRight') {
                event.preventDefault();
                scrollToSlide(getClosestIndex() + 1);
            }
        });

        setCurrent(0);
    });
});
