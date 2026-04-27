document.addEventListener('DOMContentLoaded', () => {
    const addSubjectForm = document.getElementById('add-subject-form');
    const subjectsContainer = document.getElementById('subjects-container');
    const subjectModal = document.getElementById('subject-modal');
    const assessmentModal = document.getElementById('assessment-modal');
    const addAssessmentForm = document.getElementById('add-assessment-form');
    const modalSubjectId = document.getElementById('modal-subject-id');
    const themeToggle = document.getElementById('theme-toggle');

    // Dashboard Toggle Logic
    const dashToggle = document.getElementById('dashboard-toggle');
    const dashPanel = document.getElementById('dashboard-panel');
    
    // Automatically open dashboard initially
    dashToggle.classList.add('open');
    dashPanel.classList.add('active');

    dashToggle.addEventListener('click', () => {
        dashToggle.classList.toggle('open');
        dashPanel.classList.toggle('active');
    });

    // Theme Toggle Logic
    themeToggle.addEventListener('click', () => {
        const html = document.documentElement;
        const currentTheme = html.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        html.setAttribute('data-theme', newTheme);
        themeToggle.querySelector('.icon').textContent = newTheme === 'light' ? '🕸️' : '🕷️';
    });

    // Modals Logic
    document.getElementById('open-add-subject').addEventListener('click', () => {
        subjectModal.classList.add('active');
    });

    document.querySelectorAll('.close-modal-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            subjectModal.classList.remove('active');
            assessmentModal.classList.remove('active');
        });
    });

    // Fetch and display subjects
    fetchSubjects();

    // Add Subject
    addSubjectForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('subject-name').value;
        const target_grade = document.getElementById('target-grade').value;

        try {
            const res = await fetch('/api/subjects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, target_grade })
            });
            if (res.ok) {
                subjectModal.classList.remove('active');
                addSubjectForm.reset();
                fetchSubjects();
            }
        } catch (error) {
            console.error('Error adding subject:', error);
        }
    });

    // Add Assessment
    addAssessmentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const subject_id = modalSubjectId.value;
        const name = document.getElementById('assessment-name').value;
        const weight = document.getElementById('assessment-weight').value;
        const score = document.getElementById('assessment-score').value;

        try {
            const res = await fetch('/api/assessments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subject_id, name, weight, score })
            });
            if (res.ok) {
                assessmentModal.classList.remove('active');
                addAssessmentForm.reset();
                fetchSubjects();
            }
        } catch (error) {
            console.error('Error adding assessment:', error);
        }
    });

    function getGradeLetter(score) {
        if (score === null || score === undefined || score === '') return '-';
        if (score >= 97) return 'A+';
        if (score >= 93) return 'A';
        if (score >= 90) return 'A-';
        if (score >= 87) return 'B+';
        if (score >= 83) return 'B';
        if (score >= 80) return 'B-';
        if (score >= 77) return 'C+';
        if (score >= 73) return 'C';
        if (score >= 70) return 'C-';
        if (score >= 60) return 'D';
        return 'F';
    }

    function calculateDashboard(subjects) {
        if (subjects.length === 0) {
            document.getElementById('dash-avg').textContent = 'N/A';
            document.getElementById('dash-anomalies').textContent = '0';
            document.getElementById('dash-gpa').textContent = 'N/A';
            document.getElementById('velocity-chart').innerHTML = '<p style="color:var(--text-muted); font-weight:700;">No dimensional data to chart.</p>';
            return;
        }

        let totalCurrent = 0;
        let countedSubjects = 0;
        let anomalies = 0;
        let chartHtml = '';

        subjects.forEach(sub => {
            let current = sub.current_grade !== null ? sub.current_grade : 0;
            if (sub.current_grade !== null) {
                totalCurrent += sub.current_grade;
                countedSubjects++;
            }
            
            // Flag anomaly if remaining weight is 0 and target not met
            if (sub.remaining_weight <= 0 && sub.current_grade < sub.target_grade) {
                anomalies++;
            } else if (sub.required_average !== null && sub.required_average > 100) {
                anomalies++; // It's impossible to reach target
            }

            // Chart bar
            let heightPercent = Math.min(Math.max(current, 5), 100); 
            chartHtml += `
                <div class="velocity-bar-container">
                    <div class="velocity-bar" style="height: ${heightPercent}%" title="${sub.name}: ${current.toFixed(1)}%"></div>
                    <span class="velocity-label">${sub.name.substring(0,8)}</span>
                </div>
            `;
        });

        let avg = countedSubjects > 0 ? (totalCurrent / countedSubjects) : 0;
        document.getElementById('dash-avg').textContent = `${avg.toFixed(1)}%`;
        document.getElementById('dash-anomalies').textContent = anomalies;
        
        // Simple 4.0 scale predictor based on average
        let gpa = (avg / 100) * 4.0;
        if (gpa > 4.0) gpa = 4.0;
        document.getElementById('dash-gpa').textContent = countedSubjects > 0 ? gpa.toFixed(2) : 'N/A';

        document.getElementById('velocity-chart').innerHTML = chartHtml;
    }

    async function fetchSubjects() {
        try {
            const res = await fetch('/api/subjects');
            const subjects = await res.json();
            renderSubjects(subjects);
            calculateDashboard(subjects);
        } catch (error) {
            console.error('Error fetching subjects:', error);
        }
    }

    function renderSubjects(subjects) {
        subjectsContainer.innerHTML = '';
        
        subjects.forEach((subject, index) => {
            const section = document.createElement('div');
            section.className = 'subject-section perspective-box';
            
            const currentGrade = subject.current_grade !== null ? `${subject.current_grade}%` : 'N/A';
            
            let predictorMessage = 'Add an assessment to see predictions.';
            
            if (subject.required_average !== null) {
                if (subject.required_average <= 0) {
                    predictorMessage = 'Target achieved! Excellent work.';
                } else if (subject.required_average > 100) {
                    predictorMessage = `To hit your target, you need <span class="highlight">${subject.required_average}%</span>, which is impossible.`;
                } else {
                    predictorMessage = `To hit your target, you need an average of <span class="highlight">${subject.required_average}%</span> on remaining tasks.`;
                }
            } else if (subject.remaining_weight <= 0) {
                if (subject.current_grade >= subject.target_grade) {
                    predictorMessage = 'Target Met! Multiverse stabilized.';
                } else {
                    predictorMessage = 'Target Missed. Anomaly detected.';
                }
            }

            let assessmentsHtml = '';
            if (subject.assessments.length === 0) {
                assessmentsHtml = '<p style="color: var(--text-muted); font-weight: 600; margin-bottom: 1rem;">No assessments logged yet. Enter the multiverse.</p>';
            } else {
                subject.assessments.forEach(a => {
                    const isUpcoming = a.score === null;
                    const scoreDisplay = isUpcoming ? 'Upcoming' : `${a.score}`;
                    const outOf = isUpcoming ? '' : ' / 100';
                    const gradeClass = isUpcoming ? 'upcoming' : '';
                    const letter = getGradeLetter(a.score);
                    
                    assessmentsHtml += `
                        <div class="assessment-card brutal-box brutal-shadow perspective-box">
                            <div class="assessment-info">
                                <span class="assessment-name">${a.name}</span>
                                <span class="assessment-meta">⚖️ Weight: ${a.weight}%</span>
                            </div>
                            <div class="assessment-score-area">
                                <div class="score-display">
                                    <div class="score-label">SCORE</div>
                                    <div class="score-value ${gradeClass}">${scoreDisplay}<span style="font-size: 1.2rem; color: var(--text-muted)">${outOf}</span></div>
                                </div>
                                <div class="grade-letter brutal-box ${gradeClass}">${letter}</div>
                                <button class="delete-assessment-btn" data-id="${a.id}">×</button>
                            </div>
                        </div>
                    `;
                });
            }

            const momentumValue = subject.current_grade !== null ? Math.min(subject.current_grade, 100) : 0;

            section.innerHTML = `
                <div class="subject-header">
                    <div class="subject-badge brutal-box">SUBJ-${subject.id}</div>
                    <h2 class="subject-title glitch-text" data-text="${subject.name}">${subject.name}</h2>
                    <p class="subject-desc">Target Grade: ${subject.target_grade}%</p>
                    <button class="delete-subject-btn" data-id="${subject.id}">&times;</button>
                </div>
                
                <div class="subject-grid">
                    <div class="assessments-col">
                        <h3>Assessments</h3>
                        <div class="assessments-list">
                            ${assessmentsHtml}
                        </div>
                        <button class="btn secondary-btn add-assessment-trigger brutal-shadow" style="width: 100%;" data-id="${subject.id}">
                            + ADD ASSESSMENT
                        </button>
                    </div>
                    
                    <div class="predictor-col">
                        <div class="stat-cards-row">
                            <div class="stat-card brutal-box brutal-shadow">
                                <div class="stat-label">CURRENT GRADE</div>
                                <div class="stat-value">${currentGrade}</div>
                            </div>
                            <div class="stat-card brutal-box brutal-shadow">
                                <div class="stat-label">REMAINING WT.</div>
                                <div class="stat-value" style="color: var(--text-main);">${subject.remaining_weight}%</div>
                            </div>
                        </div>

                        <div class="predictor-card brutal-box brutal-shadow-accent perspective-box">
                            <h4>🚀 GRADE PREDICTOR</h4>
                            <p>${predictorMessage}</p>
                            <div class="momentum-bar">
                                <div class="momentum-label">
                                    <span>CURRENT MOMENTUM</span>
                                    <span>${momentumValue}%</span>
                                </div>
                                <div class="progress-track brutal-box">
                                    <div class="progress-fill" style="width: ${momentumValue}%;"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            
            subjectsContainer.appendChild(section);
        });

        // Setup Observers for scrolling animation
        setupScrollReveal();
        setup3DEffects();

        // Bind Events
        document.querySelectorAll('.add-assessment-trigger').forEach(btn => {
            btn.addEventListener('click', () => {
                modalSubjectId.value = btn.dataset.id;
                assessmentModal.classList.add('active');
            });
        });

        document.querySelectorAll('.delete-subject-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if (confirm('Delete this subject from the multiverse?')) {
                    await fetch(`/api/subjects/${e.target.dataset.id}`, { method: 'DELETE' });
                    fetchSubjects();
                }
            });
        });

        document.querySelectorAll('.delete-assessment-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if (confirm('Delete this assessment?')) {
                    await fetch(`/api/assessments/${e.target.dataset.id}`, { method: 'DELETE' });
                    fetchSubjects();
                }
            });
        });
    }

    function setupScrollReveal() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, { threshold: 0.1 });

        document.querySelectorAll('.subject-section').forEach(section => {
            observer.observe(section);
        });
    }

    function setup3DEffects() {
        document.querySelectorAll('.perspective-box').forEach(box => {
            box.addEventListener('mousemove', (e) => {
                const rect = box.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;
                
                // Rotation intensity factor
                const factor = box.classList.contains('predictor-card') ? 6 : 3;
                
                const rotateX = ((y - centerY) / centerY) * -factor;
                const rotateY = ((x - centerX) / centerX) * factor;
                
                // Add base rotation if it's the predictor card
                const baseRotateZ = box.classList.contains('predictor-card') ? 2 : 0;
                
                box.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${baseRotateZ}deg)`;
            });
            
            box.addEventListener('mouseleave', () => {
                const baseRotateZ = box.classList.contains('predictor-card') ? 2 : 0;
                box.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) rotateZ(${baseRotateZ}deg)`;
            });
        });
    }
});
