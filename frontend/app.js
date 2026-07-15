// ================= STATE AND INITIALIZATION =================
const BASE_URL = 'http://localhost:5000/api';
let currentUser = null;
let token = null;
let activeMuscleFilter = null; // State for interactive skeleton filter

async function customFetch(url, options = {}) {
    const res = await fetch(url, options);
    if (res.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
        localStorage.clear();
        token = null;
        currentUser = null;
        showHome();
        showToast("Session expired or invalid. Please sign in again.", "error");
        throw new Error("Unauthorized");
    }
    return res;
}


// SVG Circumference for steps circle
const STEPS_CIRCUMFERENCE = 2 * Math.PI * 70; // r=70 -> ~440

// Predefined workouts database mapped to target muscle groups
const PREDEFINED_WORKOUTS = {
    beginner: [
        { name: "Walking / Fast Pace walk", category: "Cardio", duration: 20, cals: 100, muscle: "Full Body" },
        { name: "Bodyweight Squats", category: "Strength", duration: 10, cals: 60, muscle: "Legs" },
        { name: "Wall Push-ups", category: "Strength", duration: 8, cals: 45, muscle: "Chest" },
        { name: "Beginner Abs (Planks & Bird-Dog)", category: "Strength", duration: 10, cals: 50, muscle: "Core" },
        { name: "Glute Bridges", category: "Strength", duration: 10, cals: 55, muscle: "Legs" }
    ],
    intermediate: [
        { name: "Jogging / Treadmill Run", category: "Cardio", duration: 25, cals: 220, muscle: "Full Body" },
        { name: "Dumbbell Goblet Squats", category: "Strength", duration: 15, cals: 110, muscle: "Legs" },
        { name: "Standard Floor Push-ups", category: "Strength", duration: 12, cals: 90, muscle: "Chest" },
        { name: "Dumbbell Rows", category: "Strength", duration: 12, cals: 85, muscle: "Back" },
        { name: "Bicycle Crunches & Mountain Climbers", category: "Cardio", duration: 10, cals: 75, muscle: "Core" }
    ],
    advanced: [
        { name: "HIIT Sprint Interval Training", category: "Cardio", duration: 20, cals: 280, muscle: "Full Body" },
        { name: "Barbell Squats", category: "Strength", duration: 20, cals: 180, muscle: "Legs" },
        { name: "Weighted Pull-ups", category: "Strength", duration: 15, cals: 140, muscle: "Back" },
        { name: "Barbell Bench Press", category: "Strength", duration: 15, cals: 130, muscle: "Chest" },
        { name: "Decline Push-ups to Hanging Leg Raise", category: "Strength", duration: 12, cals: 100, muscle: "Core" }
    ]
};

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

// ================= APP BOOTSTRAP =================
function initApp() {
    setupEventListeners();
    checkExistingSession();
    startHydrationReminders();
    
    // Initialize circular progress ring baseline
    const stepsRing = document.getElementById('steps-ring');
    if (stepsRing) {
        stepsRing.style.strokeDasharray = `${STEPS_CIRCUMFERENCE} ${STEPS_CIRCUMFERENCE}`;
        stepsRing.style.strokeDashoffset = STEPS_CIRCUMFERENCE;
    }
}

// Check if token exists in localStorage
function checkExistingSession() {
    const savedToken = localStorage.getItem('aurafit_token');
    const savedUser = localStorage.getItem('aurafit_user');
    
    if (savedToken && savedUser) {
        token = savedToken;
        currentUser = JSON.parse(savedUser);
        showApp();
    } else {
        showHome();
    }
}

// ================= ROUTING & SHELL CONTROLS =================
function showHome() {
    const home = document.getElementById('home-container');
    if (home) home.classList.remove('hidden');
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('main-container').classList.add('hidden');
}

function resetRegisterWizard() {
    const regForm = document.getElementById('register-form');
    if (regForm) regForm.reset();
    
    const step1 = document.getElementById('signup-step-1');
    const step2 = document.getElementById('signup-step-2');
    const dot1 = document.getElementById('step-dot-1');
    const dot2 = document.getElementById('step-dot-2');
    const authErr = document.getElementById('auth-error');
    
    if (step1) {
        step1.classList.remove('hidden');
        step1.classList.add('active');
    }
    if (step2) {
        step2.classList.remove('active');
        step2.classList.add('hidden');
    }
    if (dot1) dot1.classList.add('active');
    if (dot2) dot2.classList.remove('active');
    if (authErr) authErr.classList.add('hidden');
}

function showAuth(mode = 'login') {
    document.getElementById('auth-container').classList.remove('hidden');
    
    if (mode === 'login') {
        document.getElementById('login-form').classList.add('active');
        document.getElementById('register-form').classList.remove('active');
    } else {
        document.getElementById('register-form').classList.add('active');
        document.getElementById('login-form').classList.remove('active');
        resetRegisterWizard();
    }
    document.getElementById('auth-error').classList.add('hidden');
}

function closeAuth() {
    document.getElementById('auth-container').classList.add('hidden');
}

function showApp() {
    const home = document.getElementById('home-container');
    if (home) home.classList.add('hidden');
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('main-container').classList.remove('hidden');
    
    // Set Header Info
    document.getElementById('user-display-name').textContent = currentUser.username;
    document.getElementById('user-avatar-initial').textContent = currentUser.username.charAt(0).toUpperCase();
    document.getElementById('greeting-text').textContent = `Tracking your goal: ${currentUser.fitness_goal}`;
    
    // Default to Dashboard tab
    switchTab('dashboard');
}

function switchTab(tabId) {
    // Toggle active panels
    document.querySelectorAll('.tab-panel').forEach(panel => {
        panel.classList.remove('active');
    });
    const targetPanel = document.getElementById(tabId);
    if (targetPanel) targetPanel.classList.add('active');
    
    // Toggle sidebar menu items highlight
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-tab') === tabId) {
            item.classList.add('active');
        }
    });

    // Update Header title
    const headerTitle = document.getElementById('page-title');
    headerTitle.textContent = tabId.charAt(0).toUpperCase() + tabId.slice(1).replace('-', ' ');

    // Load data specific to the tab
    loadTabSpecificData(tabId);
}

function loadTabSpecificData(tabId) {
    if (!token) return;
    
    switch (tabId) {
        case 'dashboard':
            fetchDashboardMetrics();
            fetchHabitsToday();
            break;
        case 'workouts':
            fetchWorkoutsToday();
            renderPredefinedWorkouts('beginner');
            break;
        case 'ai-coach':
            fetchAICoachStats();
            break;
        case 'meals':
            fetchMealsToday();
            break;
        case 'habits':
            fetchHabitsFullList();
            break;
        case 'profile':
            populateProfileFields();
            break;
    }
}

// ================= EVENT LISTENERS SYSTEM =================
function setupEventListeners() {
    // 1. Auth Forms Toggle
    document.getElementById('to-register').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('login-form').classList.remove('active');
        document.getElementById('register-form').classList.add('active');
        document.getElementById('auth-error').classList.add('hidden');
        resetRegisterWizard();
    });
    
    document.getElementById('to-login').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('register-form').classList.remove('active');
        document.getElementById('login-form').classList.add('active');
        document.getElementById('auth-error').classList.add('hidden');
    });

    // 1b. Registration Wizard Navigation
    document.getElementById('reg-next-btn').addEventListener('click', () => {
        const age = document.getElementById('reg-age').value;
        const weight = document.getElementById('reg-weight').value;
        const height = document.getElementById('reg-height').value;
        
        if (!age || !weight || !height) {
            showAuthError("Please fill in all physical parameters.");
            return;
        }
        
        const ageVal = parseInt(age);
        const weightVal = parseFloat(weight);
        const heightVal = parseFloat(height);
        
        if (isNaN(ageVal) || ageVal <= 0 || ageVal > 120) {
            showAuthError("Please enter a valid age (1-120).");
            return;
        }
        if (isNaN(weightVal) || weightVal < 20 || weightVal > 300) {
            showAuthError("Please enter a valid weight (20-300 kg).");
            return;
        }
        if (isNaN(heightVal) || heightVal < 80 || heightVal > 250) {
            showAuthError("Please enter a valid height (80-250 cm).");
            return;
        }
        
        // Hide Step 1, Show Step 2
        document.getElementById('signup-step-1').classList.add('hidden');
        document.getElementById('signup-step-1').classList.remove('active');
        document.getElementById('signup-step-2').classList.remove('hidden');
        document.getElementById('signup-step-2').classList.add('active');
        
        // Update Dots
        document.getElementById('step-dot-1').classList.remove('active');
        document.getElementById('step-dot-2').classList.add('active');
        
        // Clear errors
        document.getElementById('auth-error').classList.add('hidden');
    });

    document.getElementById('reg-back-btn').addEventListener('click', () => {
        // Show Step 1, Hide Step 2
        document.getElementById('signup-step-1').classList.remove('hidden');
        document.getElementById('signup-step-1').classList.add('active');
        document.getElementById('signup-step-2').classList.add('hidden');
        document.getElementById('signup-step-2').classList.remove('active');
        
        // Update Dots
        document.getElementById('step-dot-1').classList.add('active');
        document.getElementById('step-dot-2').classList.remove('active');
        
        // Clear errors
        document.getElementById('auth-error').classList.add('hidden');
    });

    // Autofill saved/demo credentials on click or focus of the email field
    const loginEmailInput = document.getElementById('login-email');
    if (loginEmailInput) {
        const autofillHandler = () => {
            if (!loginEmailInput.value || !loginEmailInput.value.includes('@')) {
                const savedEmail = localStorage.getItem('saved_email') || 'testuser@gmail.com';
                const savedPassword = localStorage.getItem('saved_password') || 'password123';
                loginEmailInput.value = savedEmail;
                const loginPasswordInput = document.getElementById('login-password');
                if (loginPasswordInput) {
                    loginPasswordInput.value = savedPassword;
                }
                showToast("Autofilled saved credentials!", "info");
            }
        };
        loginEmailInput.addEventListener('click', autofillHandler);
        loginEmailInput.addEventListener('focus', autofillHandler);
    }

    // 2. Login Submit
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        try {
            const res = await customFetch(`${BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            
            if (res.ok) {
                token = data.token;
                currentUser = data.user;
                localStorage.setItem('aurafit_token', token);
                localStorage.setItem('aurafit_user', JSON.stringify(currentUser));
                // Save credentials for subsequent autofill
                localStorage.setItem('saved_email', email);
                localStorage.setItem('saved_password', password);
                showApp();
                showToast("Welcome back!", "success");
            } else {
                showAuthError(data.message || "Failed to log in.");
            }
        } catch (err) {
            showAuthError("Connection error. Is the server running?");
        }
    });

    // 3. Register Submit
    document.getElementById('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-username').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const age = document.getElementById('reg-age').value;
        const weight = document.getElementById('reg-weight').value;
        const height = document.getElementById('reg-height').value;
        
        if (password.length < 8) {
            showAuthError("Password must be at least 8 characters long.");
            return;
        }

        try {
            const res = await customFetch(`${BASE_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    username, 
                    email, 
                    password,
                    age,
                    weight,
                    height
                })
            });
            const data = await res.json();
            
            if (res.ok) {
                showToast("Account created! Logging in...", "success");
                try {
                    const loginRes = await customFetch(`${BASE_URL}/auth/login`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, password })
                    });
                    const loginData = await loginRes.json();
                    
                    if (loginRes.ok) {
                        token = loginData.token;
                        currentUser = loginData.user;
                        localStorage.setItem('aurafit_token', token);
                        localStorage.setItem('aurafit_user', JSON.stringify(currentUser));
                        // Save credentials for subsequent autofill
                        localStorage.setItem('saved_email', email);
                        localStorage.setItem('saved_password', password);
                        showApp();
                        showToast("Welcome to AuraFit!", "success");
                        resetRegisterWizard();
                    } else {
                        document.getElementById('to-login').click();
                        showToast("Account created! Please sign in.", "success");
                    }
                } catch (loginErr) {
                    document.getElementById('to-login').click();
                    showToast("Account created! Please sign in.", "success");
                }
            } else {
                showAuthError(data.message || "Failed to register.");
            }
        } catch (err) {
            showAuthError("Connection error.");
        }
    });

    // 4. Logout Action
    document.getElementById('logout-btn').addEventListener('click', () => {
        localStorage.clear();
        token = null;
        currentUser = null;
        showHome();
        showToast("Signed out successfully.", "info");
    });

    // 4b. Landing Page Event Listeners
    document.getElementById('nav-login-btn').addEventListener('click', () => showAuth('login'));
    document.getElementById('nav-register-btn').addEventListener('click', () => showAuth('register'));
    document.getElementById('hero-get-started-btn').addEventListener('click', () => showAuth('register'));
    document.getElementById('close-auth-btn').addEventListener('click', closeAuth);

    // 5. Sidebar Navigation Clicking
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = item.getAttribute('data-tab');
            switchTab(tabId);
        });
    });

    // 5b. Header Profile Click Navigation
    document.getElementById('header-profile-trigger').addEventListener('click', () => {
        switchTab('profile');
    });

    // 5c. Reset Steps Button click trigger
    document.getElementById('reset-steps-btn').addEventListener('click', async () => {
        if (confirm("Are you sure you want to reset today's steps count to 0?")) {
            await logDashboardMetric({ reset_steps: true });
            showToast("Steps count reset to 0.", "info");
        }
    });

    // Reset Water Button click trigger
    document.getElementById('reset-water-btn').addEventListener('click', async () => {
        if (confirm("Are you sure you want to reset today's water intake to 0?")) {
            await logDashboardMetric({ reset_water: true });
            showToast("Water intake reset to 0.", "info");
        }
    });

    // 6. Theme Switching Action
    const themeBtn = document.getElementById('theme-toggle');
    themeBtn.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        
        // Update Icon
        themeBtn.innerHTML = newTheme === 'light' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        showToast(`Switched to ${newTheme} mode.`, "info");
    });

    // 7. Dashboard Event Clicks (Quick Add Logs)
    document.getElementById('custom-steps-trigger').addEventListener('click', () => openModal('modal-steps'));
    document.getElementById('add-cal-burned-trigger').addEventListener('click', () => openModal('modal-cal-burned'));
    document.getElementById('update-heart-trigger').addEventListener('click', () => openModal('modal-heart'));
    document.getElementById('update-sleep-trigger').addEventListener('click', () => openModal('modal-sleep'));
    document.getElementById('log-meal-btn').addEventListener('click', () => openModal('modal-meal'));
    document.getElementById('log-custom-workout-btn').addEventListener('click', () => openModal('modal-workout'));

    // Dashboard Quick steps logging
    document.querySelectorAll('.quick-steps-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const stepsToAdd = parseInt(btn.getAttribute('data-steps'));
            await logDashboardMetric({ steps: stepsToAdd });
            showToast(`Added ${stepsToAdd} steps!`, "success");
        });
    });

    // Water Cup logs
    document.querySelectorAll('.water-cup-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const waterToAdd = parseInt(btn.getAttribute('data-water'));
            await logDashboardMetric({ water_intake: waterToAdd });
            showToast(`Added ${waterToAdd}ml of water!`, "info");
        });
    });

    // 8. Modals Close triggers
    document.querySelectorAll('.close-modal-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const modalId = btn.getAttribute('data-modal');
            closeModal(modalId);
        });
    });

    // 9. Forms Inside Modals
    document.getElementById('form-log-steps').addEventListener('submit', async (e) => {
        e.preventDefault();
        const stepsVal = parseInt(document.getElementById('steps-value').value);
        await logDashboardMetric({ steps: stepsVal });
        closeModal('modal-steps');
        document.getElementById('form-log-steps').reset();
    });

    document.getElementById('form-log-cal-burned').addEventListener('submit', async (e) => {
        e.preventDefault();
        const calVal = parseInt(document.getElementById('cal-burned-value').value);
        await logDashboardMetric({ calories_burned: calVal });
        closeModal('modal-cal-burned');
        document.getElementById('form-log-cal-burned').reset();
    });

    document.getElementById('form-log-heart').addEventListener('submit', async (e) => {
        e.preventDefault();
        const hrVal = parseInt(document.getElementById('heart-value').value);
        await logDashboardMetric({ heart_rate: hrVal });
        closeModal('modal-heart');
        document.getElementById('form-log-heart').reset();
    });

    document.getElementById('form-log-sleep').addEventListener('submit', async (e) => {
        e.preventDefault();
        const sleepVal = parseFloat(document.getElementById('sleep-value').value);
        await logDashboardMetric({ sleep_hours: sleepVal });
        closeModal('modal-sleep');
        document.getElementById('form-log-sleep').reset();
    });

    // Log Meal Submit
    document.getElementById('form-log-meal').addEventListener('submit', async (e) => {
        e.preventDefault();
        const meal_type = document.getElementById('meal-category').value;
        const food_name = document.getElementById('meal-food-name').value;
        const calories = parseInt(document.getElementById('meal-calories').value);
        const protein = parseFloat(document.getElementById('meal-protein').value || 0);
        const carbs = parseFloat(document.getElementById('meal-carbs').value || 0);
        const fat = parseFloat(document.getElementById('meal-fat').value || 0);

        try {
            const res = await customFetch(`${BASE_URL}/meals`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ meal_type, food_name, calories, protein, carbs, fat })
            });
            if (res.ok) {
                showToast("Meal food item logged!", "success");
                closeModal('modal-meal');
                document.getElementById('form-log-meal').reset();
                fetchMealsToday();
            }
        } catch (err) {
            showToast("Failed to log food.", "error");
        }
    });

    // Log Workout Submit
    document.getElementById('form-log-workout').addEventListener('submit', async (e) => {
        e.preventDefault();
        const exercise_name = document.getElementById('work-name').value;
        const category = document.getElementById('work-category').value;
        const duration = parseInt(document.getElementById('work-duration').value);
        const calories_burned = parseInt(document.getElementById('work-cals').value);

        try {
            const res = await customFetch(`${BASE_URL}/workouts`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ exercise_name, category, duration, calories_burned })
            });
            if (res.ok) {
                showToast("Workout added to schedule!", "success");
                closeModal('modal-workout');
                document.getElementById('form-log-workout').reset();
                fetchWorkoutsToday();
            }
        } catch (err) {
            showToast("Failed to log workout.", "error");
        }
    });

    // 10. Dashboard shortcut to habits
    document.getElementById('dash-to-habits').addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('habits');
    });

    // 11. Workout Planner Difficulty Subtab Buttons
    document.querySelectorAll('.diff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const level = btn.getAttribute('data-level');
            renderPredefinedWorkouts(level);
        });
    });

    // 12. AI Coach Subtab toggling
    document.querySelectorAll('.ai-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.ai-tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const subtabId = btn.getAttribute('data-subtab');
            document.querySelectorAll('.ai-subtab-panel').forEach(p => p.classList.remove('active'));
            document.getElementById(subtabId).classList.add('active');
        });
    });

    // Load AI Workout Routine to User Calendar
    document.getElementById('import-ai-workouts-btn').addEventListener('click', async () => {
        if (!currentUser) return;
        try {
            // Fetch the recommended list first
            const res = await customFetch(`${BASE_URL}/ai/recommendations`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const recData = await res.json();
            
            if (recData && recData.workouts) {
                // Post all workouts sequentially
                for (let workout of recData.workouts) {
                    await customFetch(`${BASE_URL}/workouts`, {
                        method: 'POST',
                        headers: { 
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            exercise_name: workout.exercise,
                            category: workout.category,
                            duration: workout.duration,
                            calories_burned: workout.duration * 6 // Estimate burn
                        })
                    });
                }
                showToast("Loaded AI Workout plan to your dashboard!", "success");
                switchTab('workouts');
            }
        } catch (err) {
            showToast("Failed to load recommendation list.", "error");
        }
    });


    // 14. Profile Update Submit
    document.getElementById('profile-edit-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const gender = document.getElementById('prof-gender').value;
        const age = parseInt(document.getElementById('prof-age').value);
        const weight = parseFloat(document.getElementById('prof-weight').value);
        const height = parseFloat(document.getElementById('prof-height').value);
        const fitness_goal = document.getElementById('prof-goal').value;

        try {
            const res = await customFetch(`${BASE_URL}/user/profile`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ gender, age, weight, height, fitness_goal })
            });
            const data = await res.json();
            
            if (res.ok) {
                currentUser = data;
                localStorage.setItem('aurafit_user', JSON.stringify(currentUser));
                document.getElementById('greeting-text').textContent = `Tracking your goal: ${currentUser.fitness_goal}`;
                showToast("Profile parameters successfully saved!", "success");
            }
        } catch (err) {
            showToast("Failed to update profile.", "error");
        }
    });

    // 16. Target Muscle Visualizer Clicks (Human View)
    document.querySelectorAll('.muscle-group').forEach(el => {
        el.addEventListener('click', () => {
            const muscle = el.getAttribute('data-muscle');
            
            // Toggle filter selection
            if (activeMuscleFilter === muscle) {
                // Clicking again clears the filter
                activeMuscleFilter = null;
                document.querySelectorAll('.muscle-group').forEach(m => m.classList.remove('active-muscle'));
                document.getElementById('current-muscle-filter').textContent = "All Groups";
            } else {
                activeMuscleFilter = muscle;
                
                // Highlight the selected element in both front/back SVG if present
                document.querySelectorAll('.muscle-group').forEach(m => {
                    if (m.getAttribute('data-muscle') === muscle) {
                        m.classList.add('active-muscle');
                    } else {
                        m.classList.remove('active-muscle');
                    }
                });
                document.getElementById('current-muscle-filter').textContent = muscle;
            }
            
            // Get currently active difficulty level
            const activeLevelBtn = document.querySelector('.diff-btn.active');
            const level = activeLevelBtn ? activeLevelBtn.getAttribute('data-level') : 'beginner';
            renderPredefinedWorkouts(level);
        });
    });

    // Reset muscle filter button
    document.getElementById('clear-muscle-filter').addEventListener('click', () => {
        activeMuscleFilter = null;
        document.querySelectorAll('.muscle-group').forEach(m => m.classList.remove('active-muscle'));
        document.getElementById('current-muscle-filter').textContent = "All Groups";
        
        // Re-render
        const activeLevelBtn = document.querySelector('.diff-btn.active');
        const level = activeLevelBtn ? activeLevelBtn.getAttribute('data-level') : 'beginner';
        renderPredefinedWorkouts(level);
    });
}

// ================= MODAL OPEN/CLOSE HELPER =================
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('hidden');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('hidden');
    }
}

function showAuthError(msg) {
    const errorBox = document.getElementById('auth-error');
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
}

// ================= TOAST NOTIFICATION CREATION =================
function showToast(message, type = "info") {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = '<i class="fa-solid fa-circle-info"></i>';
    if (type === "success") icon = '<i class="fa-solid fa-circle-check"></i>';
    if (type === "error") icon = '<i class="fa-solid fa-circle-exclamation"></i>';
    
    toast.innerHTML = `${icon} <span>${message}</span>`;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ================= BACKEND METRICS SYNCRONIZATION =================
async function logDashboardMetric(params) {
    try {
        const res = await customFetch(`${BASE_URL}/metrics`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(params)
        });
        const data = await res.json();
        if (res.ok) {
            updateDashboardUI(data);
        }
    } catch (err) {
        console.error("Error logging metrics", err);
    }
}

async function fetchDashboardMetrics() {
    try {
        const res = await customFetch(`${BASE_URL}/metrics`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (res.ok && data.length > 0) {
            updateDashboardUI(data[0]);
        }
    } catch (err) {
        console.error(err);
    }
}

function updateDashboardUI(metrics) {
    // 1. Steps dial progress calculation
    const stepsCount = metrics.steps || 0;
    const targetSteps = 10000;
    document.getElementById('dash-steps-number').textContent = stepsCount.toLocaleString();
    
    const stepsRing = document.getElementById('steps-ring');
    const percent = Math.min(100, (stepsCount / targetSteps) * 100);
    const offset = STEPS_CIRCUMFERENCE - (percent / 100) * STEPS_CIRCUMFERENCE;
    stepsRing.style.strokeDashoffset = offset;

    // 2. Stats values
    document.getElementById('dash-cals').textContent = metrics.calories_burned || 0;
    document.getElementById('dash-heart').textContent = metrics.heart_rate || 72;
    document.getElementById('dash-sleep').textContent = metrics.sleep_hours || 0.0;
    
    const weightVal = metrics.weight || currentUser.weight;
    const bmiVal = metrics.bmi || 24.2;
    
    document.getElementById('dash-weight').textContent = weightVal;
    document.getElementById('dash-bmi').textContent = bmiVal;
    
    // BMI classification badge
    const badge = document.getElementById('dash-bmi-badge');
    badge.className = 'badge';
    if (bmiVal < 18.5) {
        badge.textContent = "Underweight";
        badge.classList.add('badge-warn');
    } else if (bmiVal < 25.0) {
        badge.textContent = "Healthy";
        badge.classList.add('badge-normal');
    } else if (bmiVal < 30.0) {
        badge.textContent = "Overweight";
        badge.classList.add('badge-warn');
    } else {
        badge.textContent = "Obese";
        badge.classList.add('badge-danger');
    }

    // 3. Hydration Cup updates
    const waterAmt = metrics.water_intake || 0;
    document.getElementById('dash-water').textContent = waterAmt;
    const waterPercent = Math.min(100, (waterAmt / 3000) * 100);
    document.getElementById('water-fill').style.height = `${waterPercent}%`;
}

// ================= HABITS FUNCTIONALITY =================
async function fetchHabitsToday() {
    try {
        const res = await customFetch(`${BASE_URL}/habits`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const habits = await res.json();
        
        if (res.ok) {
            const listContainer = document.getElementById('dash-habits-list');
            listContainer.innerHTML = '';
            
            if (habits.length === 0) {
                listContainer.innerHTML = '<div class="habit-snapshot-item">No habits created.</div>';
                return;
            }
            
            let completedCount = 0;
            // Display first 3 habits in dashboard snapshot
            habits.slice(0, 3).forEach(habit => {
                const isDone = habit.completed === 1;
                if (isDone) completedCount++;
                
                const item = document.createElement('div');
                item.className = `habit-snapshot-item ${isDone ? 'done' : ''}`;
                item.innerHTML = `
                    <span>${habit.habit_name}</span>
                    <input type="checkbox" ${isDone ? 'checked' : ''} onclick="toggleHabit('${habit.habit_name}', ${isDone ? 0 : 1})">
                `;
                listContainer.appendChild(item);
            });
            
            // Calculate total completed percentage
            const allCompleted = habits.filter(h => h.completed === 1).length;
            const percentage = Math.round((allCompleted / habits.length) * 100);
            
            document.getElementById('dash-habit-progress').style.width = `${percentage}%`;
            document.getElementById('dash-habit-pct').textContent = `${percentage}% Completed`;
        }
    } catch (err) {
        console.error(err);
    }
}

async function fetchHabitsFullList() {
    try {
        const res = await customFetch(`${BASE_URL}/habits`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const habits = await res.json();
        
        if (res.ok) {
            const fullContainer = document.getElementById('habits-list-full');
            fullContainer.innerHTML = '';
            
            const completedCount = habits.filter(h => h.completed === 1).length;
            const percentage = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;
            
            document.getElementById('habit-percentage-completion').textContent = `${percentage}% Complete`;
            
            habits.forEach(habit => {
                const isDone = habit.completed === 1;
                const row = document.createElement('div');
                row.className = `habit-row-full ${isDone ? 'done' : ''}`;
                row.innerHTML = `
                    <div class="habit-row-full-left">
                        <input type="checkbox" ${isDone ? 'checked' : ''}>
                        <span>${habit.habit_name}</span>
                    </div>
                    <span class="badge ${isDone ? 'badge-normal' : 'badge-warn'}">${isDone ? 'Completed' : 'Pending'}</span>
                `;
                
                // Toggle when row is clicked
                row.querySelector('input').addEventListener('click', (e) => {
                    e.stopPropagation(); // Avoid double toggle
                    toggleHabit(habit.habit_name, isDone ? 0 : 1, true);
                });
                row.addEventListener('click', () => {
                    toggleHabit(habit.habit_name, isDone ? 0 : 1, true);
                });
                
                fullContainer.appendChild(row);
            });
        }
    } catch (err) {
        console.error(err);
    }
}

async function toggleHabit(name, targetState, reloadFull = false) {
    try {
        const res = await customFetch(`${BASE_URL}/habits`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ habit_name: name, completed: targetState })
        });
        if (res.ok) {
            showToast("Habit updated!", "success");
            if (reloadFull) {
                fetchHabitsFullList();
            } else {
                fetchHabitsToday();
            }
        }
    } catch (err) {
        console.error(err);
    }
}

// ================= WORKOUT PLANNER HUB =================
async function fetchWorkoutsToday() {
    try {
        const res = await customFetch(`${BASE_URL}/workouts`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const workouts = await res.json();
        
        if (res.ok) {
            const listContainer = document.getElementById('today-workout-list');
            listContainer.innerHTML = '';
            
            if (workouts.length === 0) {
                listContainer.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-dumbbell"></i>
                        <p>No workouts active for today. Add custom sets or load the AI training plan below.</p>
                    </div>`;
                return;
            }
            
            workouts.forEach(work => {
                const isCompleted = work.completed === 1;
                const row = document.createElement('div');
                row.className = `workout-item-row ${isCompleted ? 'completed' : 'pending'}`;
                
                row.innerHTML = `
                    <div class="workout-item-info">
                        <h4>${work.exercise_name}</h4>
                        <p>
                            <span><i class="fa-solid fa-tag"></i> ${work.category}</span>
                            <span><i class="fa-solid fa-clock"></i> ${work.duration} min</span>
                            <span><i class="fa-solid fa-fire"></i> ${work.calories_burned} kcal</span>
                        </p>
                    </div>
                    <div class="workout-item-actions">
                        ${!isCompleted ? `
                            <button class="btn btn-xs btn-primary complete-work-btn" data-id="${work.id}">
                                <i class="fa-solid fa-check"></i> Complete
                            </button>
                        ` : `
                            <span class="badge badge-normal"><i class="fa-solid fa-circle-check"></i> Done</span>
                        `}
                        <button class="btn btn-xs btn-outline delete-work-btn" data-id="${work.id}">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                `;
                
                // Complete triggers
                const compBtn = row.querySelector('.complete-work-btn');
                if (compBtn) {
                    compBtn.addEventListener('click', async () => {
                        await toggleWorkoutStatus(work.id, 1);
                    });
                }
                
                // Delete triggers
                row.querySelector('.delete-work-btn').addEventListener('click', async () => {
                    await deleteWorkout(work.id);
                });
                
                listContainer.appendChild(row);
            });
        }
    } catch (err) {
        console.error(err);
    }
}

async function toggleWorkoutStatus(id, state) {
    try {
        const res = await customFetch(`${BASE_URL}/workouts`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ id, completed: state })
        });
        if (res.ok) {
            showToast("Good job completing your exercise! Calories logged.", "success");
            fetchWorkoutsToday();
        }
    } catch (err) {
        console.error(err);
    }
}

async function deleteWorkout(id) {
    try {
        const res = await customFetch(`${BASE_URL}/workouts?id=${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            showToast("Workout deleted.", "info");
            fetchWorkoutsToday();
        }
    } catch (err) {
        console.error(err);
    }
}

// Predefined Workouts renderer
function renderPredefinedWorkouts(level) {
    const container = document.getElementById('predefined-exercises');
    container.innerHTML = '';
    
    let list = PREDEFINED_WORKOUTS[level] || [];
    if (activeMuscleFilter) {
        list = list.filter(item => item.muscle === activeMuscleFilter);
    }
    
    if (list.length === 0) {
        container.innerHTML = `<div class="empty-state" style="padding:20px; text-align:center;"><p>No exercises for <strong>${activeMuscleFilter}</strong> in ${level} level.</p></div>`;
        return;
    }
    
    list.forEach(item => {
        const row = document.createElement('div');
        row.className = 'predefined-item';
        row.innerHTML = `
            <div class="predefined-item-header">
                <h4>${item.name}</h4>
                <button class="btn btn-xs btn-primary add-pre-btn"><i class="fa-solid fa-plus"></i></button>
            </div>
            <p>${item.category} • ${item.duration} minutes • ~${item.cals} kcal burn</p>
        `;
        
        row.querySelector('.add-pre-btn').addEventListener('click', async () => {
            await addPredefinedWorkout(item.name, item.category, item.duration, item.cals);
        });
        
        container.appendChild(row);
    });
}

async function addPredefinedWorkout(name, category, dur, cals) {
    try {
        const res = await customFetch(`${BASE_URL}/workouts`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                exercise_name: name,
                category: category,
                duration: dur,
                calories_burned: cals
            })
        });
        if (res.ok) {
            showToast(`Added ${name} to your fitness routine!`, "success");
            fetchWorkoutsToday();
        }
    } catch (err) {
        console.error(err);
    }
}

// ================= AI COACH RECOMMENDATIONS =================
async function fetchAICoachStats() {
    try {
        const res = await customFetch(`${BASE_URL}/ai/recommendations`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        
        if (res.ok) {
            // Render targets
            document.getElementById('ai-target-calories').textContent = data.calorie_target;
            document.getElementById('ai-bmr-val').textContent = data.bmr;
            document.getElementById('ai-tdee-val').textContent = data.tdee;
            
            // Macro grams and progress bars
            document.getElementById('ai-p-g').textContent = data.macros.protein;
            document.getElementById('ai-c-g').textContent = data.macros.carbs;
            document.getElementById('ai-f-g').textContent = data.macros.fat;
            
            document.getElementById('ai-p-bar').style.width = '35%'; // Visual indicator
            document.getElementById('ai-c-bar').style.width = '45%';
            document.getElementById('ai-f-bar').style.width = '25%';

            // Render meals recommendations
            const mealsContainer = document.getElementById('ai-meal-recommendations');
            mealsContainer.innerHTML = '';
            data.meals.forEach(m => {
                const card = document.createElement('div');
                card.className = 'ai-item-card';
                card.innerHTML = `
                    <div class="ai-item-header">
                        <h4>${m.type}</h4>
                        <span class="ai-tag">${m.calories} kcal</span>
                    </div>
                    <p>${m.food}</p>
                    <div class="ai-item-macros">
                        <span>P: ${m.protein}g</span>
                        <span>C: ${m.carbs}g</span>
                        <span>F: ${m.fat}g</span>
                    </div>
                `;
                mealsContainer.appendChild(card);
            });

            // Render workouts recommendations
            const workoutsContainer = document.getElementById('ai-workout-recommendations');
            workoutsContainer.innerHTML = '';
            data.workouts.forEach(w => {
                const card = document.createElement('div');
                card.className = 'ai-item-card';
                card.innerHTML = `
                    <div class="ai-item-header">
                        <h4>${w.exercise}</h4>
                        <span class="ai-tag">${w.category}</span>
                    </div>
                    <p>${w.instructions}</p>
                    <div class="ai-item-macros">
                        <span><i class="fa-solid fa-clock"></i> Est: ${w.duration} min</span>
                    </div>
                `;
                workoutsContainer.appendChild(card);
            });
        }
    } catch (err) {
        console.error(err);
    }
}

// ================= MEAL DIET PLANNER =================
async function fetchMealsToday() {
    try {
        const res = await customFetch(`${BASE_URL}/meals`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const meals = await res.json();
        
        if (res.ok) {
            const container = document.getElementById('logged-meals-list');
            container.innerHTML = '';
            
            if (meals.length === 0) {
                container.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-utensils"></i>
                        <p>No food logged for today. Use the log button above to add snacks or meals.</p>
                    </div>`;
                
                document.getElementById('meal-total-cals').textContent = 0;
                document.getElementById('meal-left-cals').textContent = currentUser.fitness_goal === "Weight Loss" ? 1700 : 2500;
                document.getElementById('total-protein-val').textContent = '0g';
                document.getElementById('total-carbs-val').textContent = '0g';
                document.getElementById('total-fat-val').textContent = '0g';
                return;
            }
            
            let totalCals = 0;
            let totalP = 0;
            let totalC = 0;
            let totalF = 0;

            meals.forEach(m => {
                totalCals += m.calories;
                totalP += m.protein;
                totalC += m.carbs;
                totalF += m.fat;

                const row = document.createElement('div');
                row.className = 'meal-item-row';
                row.innerHTML = `
                    <div class="meal-item-left">
                        <span class="meal-badge ${m.meal_type.toLowerCase()}">${m.meal_type}</span>
                        <div class="meal-name">
                            <h4>${m.food_name}</h4>
                            <p>Protein: ${m.protein}g • Carbs: ${m.carbs}g • Fat: ${m.fat}g</p>
                        </div>
                    </div>
                    <div class="meal-item-right">
                        <span class="meal-cals">${m.calories} kcal</span>
                        <button class="btn btn-xs btn-outline delete-meal-btn" data-id="${m.id}">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                `;
                
                row.querySelector('.delete-meal-btn').addEventListener('click', async () => {
                    await deleteMeal(m.id);
                });
                
                container.appendChild(row);
            });

            // Update Summaries
            document.getElementById('meal-total-cals').textContent = totalCals;
            
            // Assume default standard dynamic calories from AI, or fallback
            const targetCal = 2200; // Average
            const remaining = Math.max(0, targetCal - totalCals);
            document.getElementById('meal-left-cals').textContent = remaining;

            document.getElementById('total-protein-val').textContent = `${Math.round(totalP)}g`;
            document.getElementById('total-carbs-val').textContent = `${Math.round(totalC)}g`;
            document.getElementById('total-fat-val').textContent = `${Math.round(totalF)}g`;
        }
    } catch (err) {
        console.error(err);
    }
}

async function deleteMeal(id) {
    try {
        const res = await customFetch(`${BASE_URL}/meals?id=${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            showToast("Meal item deleted.", "info");
            fetchMealsToday();
        }
    } catch (err) {
        console.error(err);
    }
}


// ================= PROFILE AND FIELDS =================
function populateProfileFields() {
    if (!currentUser) return;
    document.getElementById('prof-gender').value = currentUser.gender || 'Male';
    document.getElementById('prof-age').value = currentUser.age || 25;
    document.getElementById('prof-weight').value = currentUser.weight || 70.0;
    document.getElementById('prof-height').value = currentUser.height || 170.0;
    document.getElementById('prof-goal').value = currentUser.fitness_goal || 'Maintain Fitness';
}

// ================= NOTIFICATION LOOPS =================
function startHydrationReminders() {
    // Notify user to drink water or stretching every 45 seconds (mock intervals for demonstration)
    setInterval(() => {
        if (currentUser) {
            const messages = [
                "Time to drink water! Stay hydrated. 💧",
                "Have you walked 200 steps in the last hour? Take a break! 🚶‍♂️",
                "Align your posture and stretch your neck. 🧘‍♀️",
                "Update your calorie logs for lunch! 🍎"
            ];
            const randomMsg = messages[Math.floor(Math.random() * messages.length)];
            
            showToast(randomMsg, "info");
            
            // Try standard Web Notification API if permitted
            if (Notification.permission === "granted") {
                new Notification("AuraFit Notification Reminder", {
                    body: randomMsg,
                    icon: "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/svgs/solid/heart-pulse.svg"
                });
            }
        }
    }, 45000); // 45 seconds reminder interval

    // Request permissions on startup
    if ("Notification" in window) {
        if (Notification.permission !== "granted" && Notification.permission !== "denied") {
            Notification.requestPermission();
        }
    }
}
