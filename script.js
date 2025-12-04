const siteLoader = document.getElementById('site-loader');
        const sectionLoader = document.getElementById('section-loader');
        const navLinks = document.querySelectorAll('.nav-link');
        const body = document.body;
        
        // --- GEMINI API UTILITIES (New) ---

        // Utility for exponential backoff
        async function fetchWithRetry(url, options, maxRetries = 3) {
            for (let i = 0; i < maxRetries; i++) {
                try {
                    const response = await fetch(url, options);
                    if (!response.ok) {
                        // Throw error to trigger retry logic on HTTP failure
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }
                    return response;
                } catch (error) {
                    if (i < maxRetries - 1) {
                        const delay = Math.pow(2, i) * 1000;
                        console.warn(`Request failed. Retrying in ${delay / 1000}s...`, error);
                        await new Promise(resolve => setTimeout(resolve, delay));
                    } else {
                        throw new Error(`Failed after ${maxRetries} attempts: ${error.message}`);
                    }
                }
            }
        }

        // Core function to call the Gemini API
        async function callGeminiApi(userQuery, systemPrompt) {
            const apiKey = ""; // Canvas environment will provide the API key
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

            const payload = {
                contents: [{ parts: [{ text: userQuery }] }],
                systemInstruction: { parts: [{ text: systemPrompt }] },
            };

            try {
                const response = await fetchWithRetry(apiUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const result = await response.json();
                const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

                if (text) {
                    return text;
                } else {
                    console.error('Gemini API response missing generated text:', result);
                    return 'Error: Could not generate content. Please try again.';
                }
            } catch (error) {
                console.error('Error calling Gemini API:', error);
                return 'Error: API call failed. Check console for details.';
            }
        }


        // --- 1. SITE-WIDE PRE-LOADER LOGIC ---
        // Runs once the page is fully loaded.
        window.addEventListener('load', () => {
            // Re-enable scrolling
            body.style.overflow = 'auto';

            // Simulate a brief minimum load time (e.g., 500ms) for visual effect
            setTimeout(() => {
                // 1. Add 'hidden' class to trigger the CSS fade-out transition
                siteLoader.classList.add('hidden');

                // 2. Remove the loader completely after the transition ends
                siteLoader.addEventListener('transitionend', (e) => {
                    if (e.propertyName === 'opacity') {
                        siteLoader.style.display = 'none';
                    }
                }, { once: true });
            }, 500); // Minimum time the loader is shown
        });

        // --- 2. SECTION-SPECIFIC LOADER LOGIC ---
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault(); // Prevent instant jump
                
                // Remove active class from all links
                navLinks.forEach(l => l.classList.remove('active'));
                // Add active class to the clicked link
                link.classList.add('active');

                // Show the full-screen section loader
                sectionLoader.style.display = 'flex';
                
                const targetId = link.getAttribute('href').substring(1);
                const targetElement = document.getElementById(targetId);

                // Simulate content loading delay (e.g., 500ms)
                setTimeout(() => {
                    // Hide the loader
                    sectionLoader.style.display = 'none';

                    // Scroll to the target section smoothly
                    if (targetElement) {
                        const offset = 80; // Height of the fixed header
                        const elementPosition = targetElement.getBoundingClientRect().top;
                        const offsetPosition = elementPosition + window.pageYOffset - offset;

                        window.scrollTo({
                            top: offsetPosition,
                            behavior: "smooth"
                        });
                    }

                    // Close mobile menu if open
                    const mobileNav = document.querySelector('.nav-links');
                    const menuToggle = document.querySelector('.menu-toggle');
                    if (mobileNav.classList.contains('active')) {
                        mobileNav.classList.remove('active');
                        menuToggle.querySelector('i').classList.remove('fa-times');
                        menuToggle.querySelector('i').classList.add('fa-bars');
                    }

                }, 500); // Time the section loader is visible
            });
        });

        // 3. Mobile Navigation Toggle
        const menuToggle = document.querySelector('.menu-toggle');
        const mobileNavLinks = document.querySelector('.nav-links');

        menuToggle.addEventListener('click', () => {
            mobileNavLinks.classList.toggle('active');
            // Toggle icon
            const icon = menuToggle.querySelector('i');
            if(mobileNavLinks.classList.contains('active')) {
                icon.classList.remove('fa-bars');
                icon.classList.add('fa-times');
            } else {
                icon.classList.remove('fa-times');
                icon.classList.add('fa-bars');
            }
        });

        // 4. Portfolio Filtering (Existing logic)
        const filterBtns = document.querySelectorAll('.filter-btn');
        const portfolioItems = document.querySelectorAll('.portfolio-item');

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const filterValue = btn.getAttribute('data-filter');

                portfolioItems.forEach(item => {
                    if(filterValue === 'all' || item.classList.contains(filterValue)) {
                        item.style.display = 'block';
                        setTimeout(() => {
                            item.style.opacity = '1';
                            item.style.transform = 'scale(1)';
                        }, 50);
                    } else {
                        item.style.opacity = '0';
                        item.style.transform = 'scale(0.8)';
                        setTimeout(() => {
                            item.style.display = 'none';
                        }, 300); 
                    }
                });
            });
        });

        // 5. Simple Form Handling (Visual feedback only - Existing logic)
        function handleFormSubmit() {
            const btn = document.querySelector('.contact-form button[type="submit"]');
            const originalText = btn.innerHTML;
            
            btn.innerHTML = '<i class="fas fa-check"></i> Sent Successfully!';
            btn.style.backgroundColor = 'var(--secondary-color)';
            btn.style.color = 'var(--bg-color)';
            btn.disabled = true;

            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.style.backgroundColor = 'var(--primary-color)';
                btn.style.color = 'var(--bg-color)';
                btn.disabled = false;
                document.querySelector('.contact-form').reset();
            }, 3000);
        }

        // 6. Gemini API Integration: Project Pitch Draft Generator (New Feature)
        async function generatePitchDraft(buttonElement) {
            const textarea = document.getElementById('projectDescription');
            const loadingIndicator = document.getElementById('draftLoadingIndicator');
            const rawNotes = textarea.value.trim();

            if (rawNotes.length < 20) {
                // Simple visual feedback for not enough detail
                const originalText = buttonElement.innerHTML;
                buttonElement.innerHTML = "<i class='fas fa-exclamation-triangle'></i> Please write a bit more (min 20 chars)";
                buttonElement.style.borderColor = '#ff3333';
                setTimeout(() => {
                    buttonElement.innerHTML = originalText;
                    buttonElement.style.borderColor = 'var(--border-color)';
                }, 3000);
                return;
            }

            const originalButtonHtml = buttonElement.innerHTML;
            
            // Disable button and show loading
            buttonElement.disabled = true;
            buttonElement.style.opacity = '0.5';
            loadingIndicator.style.display = 'block';

            const systemPrompt = "You are a professional marketing consultant. Your task is to take a client's brief notes and transform them into a formal, clear, and compelling project pitch suitable for a Senior Digital Designer. The output must be in a polite, structured paragraph format suitable for an email body. Start with a professional greeting.";
            
            const userQuery = `Refine the following project notes into a formal pitch for a designer:\n\n---\n\n${rawNotes}`;

            try {
                const generatedText = await callGeminiApi(userQuery, systemPrompt);
                
                // Replace current content with the generated draft
                textarea.value = generatedText;

            } catch (error) {
                console.error('Pitch generation failed:', error);
                textarea.value = `[Error generating pitch draft: ${error.message}]. Please check your connection or try again.`;
            } finally {
                // Re-enable button and hide loading
                loadingIndicator.style.display = 'none';
                buttonElement.innerHTML = originalButtonHtml;
                buttonElement.disabled = false;
                buttonElement.style.opacity = '1';
                
                // Scroll to the generated text for visibility
                textarea.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }


        // 7. Header Scroll Effect (Existing logic)
        window.addEventListener('scroll', () => {
            const header = document.querySelector('header');
            if(window.scrollY > 50) {
                header.style.boxShadow = '0 5px 20px rgba(0,0,0,0.5)';
                header.style.background = 'rgba(26, 26, 46, 0.98)';
            } else {
                header.style.boxShadow = 'none';
                header.style.background = 'rgba(26, 26, 46, 0.9)';
            }
        });

        // 8. Initial Active Link Setter (to ensure correct initial state)
        // This sets the Home link as active on initial load
        document.addEventListener('DOMContentLoaded', () => {
            const homeLink = document.querySelector('[data-section="home"]');
            navLinks.forEach(l => l.classList.remove('active'));
            if (homeLink) homeLink.classList.add('active');
        });