// Base functionality
let currentUser = null;
let allSkills = [];
let currentQuizSkill = null;
let currentQuizQuestions = [];
let currentInternships = []; // cache for roadmap generation

// API helper
async function apiCall(endpoint, method = 'GET', body = null) {
    const options = { method, headers: {} };
    if (body) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }
    const res = await fetch(endpoint, options);
    if (!res.ok) {
        let errData;
        try { errData = await res.json(); } catch(e) { errData = { message: await res.text() }; }
        throw errData;
    }
    return await res.json();
}

// Navigation
function showSection(sectionId, e = null) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById(sectionId).classList.add('active');
    
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    if(e && e.currentTarget) {
        e.currentTarget.classList.add('active');
    } else if (typeof event !== 'undefined' && event && event.currentTarget) {
        event.currentTarget.classList?.add('active');
    }
}

// Auth
document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('name').value;
    const role = document.querySelector('input[name="role"]:checked').value;
    
    try {
        const user = await apiCall('/api/login', 'POST', { name, role });
        localStorage.setItem('user', JSON.stringify(user));
        
        if (role === 'student') window.location.href = 'student.html';
        else if (role === 'academician') window.location.href = 'academician.html';
        else window.location.href = 'recruiter.html';
    } catch (err) {
        alert('Login failed');
    }
});

function requireAuth(expectedRole) {
    const userJson = localStorage.getItem('user');
    if (!userJson) {
        window.location.href = 'index.html';
        return false;
    }
    currentUser = JSON.parse(userJson);
    if (currentUser.role !== expectedRole) {
        window.location.href = 'index.html';
        return false;
    }
    document.getElementById('user-greeting').innerText = `Hello, ${currentUser.name}`;
    loadSkillsList(); 
    return true;
}

function logout() {
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}

async function loadSkillsList() {
    allSkills = await apiCall('/api/skills');
}

// ==========================================
// STUDENT SIDE
// ==========================================

async function loadStudentDashboard() {
    if (allSkills.length === 0) await loadSkillsList();
    
    // 1. Load Skills
    const student = await apiCall(`/api/students/${currentUser.id}`);
    const skillsContainer = document.getElementById('skills-list');
    if (skillsContainer) {
        skillsContainer.innerHTML = '';
        const assessedSkills = Object.keys(student.skills || {});
        
        if (assessedSkills.length === 0) {
            skillsContainer.innerHTML = '<div class="empty-state"><p>No skills assessed yet. Add a skill below to get started.</p></div>';
        }

        assessedSkills.sort((a,b) => student.skills[b] - student.skills[a]).forEach(skill => {
            const score = student.skills[skill];
            skillsContainer.innerHTML += `
                <div style="display:flex; flex-direction:column; gap:var(--space-xs);">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-weight:600;">${skill}</span>
                        <div style="display:flex; align-items:center; gap:var(--space-md);">
                            <span class="text-primary font-bold">${score}%</span>
                            <button class="btn-secondary" style="font-size:0.75rem; padding:0.2rem 0.5rem;" onclick="startAssessment('${skill}')">Retake</button>
                        </div>
                    </div>
                    <div class="progress-container">
                        <div class="progress-bar" style="width: ${score}%"></div>
                    </div>
                </div>
            `;
        });
    }

    // 2. Load Internships
    const intContainer = document.getElementById('internships-list');
    if (intContainer) {
        currentInternships = await apiCall(`/api/internships/for-student/${currentUser.id}`);
        intContainer.innerHTML = '';
        
        if(currentInternships.length === 0) {
            intContainer.innerHTML = '<div class="empty-state"><h3>No Internships</h3><p>Check back later for new opportunities.</p></div>';
        }

        currentInternships.forEach(int => {
            let matchClass = 'badge-neutral';
            if (int.matchPercent >= 70) matchClass = 'badge-success';
            else if (int.matchPercent >= 40) matchClass = 'badge-warning';
            else matchClass = 'badge-danger';

            let eligibilityBadge = int.isEligible 
                ? '<div class="badge badge-success" style="margin-bottom:var(--space-md);">✓ Eligible</div>'
                : '<div class="badge badge-danger" style="margin-bottom:var(--space-md);">✗ Not Eligible</div>';
            
            // Generate detailed skill gap display
            let skillGapHtml = '';
            Object.entries(int.requiredSkills).forEach(([reqSkill, reqData]) => {
                const reqMin = typeof reqData === 'object' ? reqData.minimum : 0;
                const stuScore = student.skills ? (student.skills[reqSkill] || 0) : 0;
                
                let icon = ''; let colorClass = '';
                if (reqData.notAssessed || stuScore === 0) { icon = '❌'; colorClass = 'var(--danger)'; }
                else if (stuScore >= reqMin) { icon = '✓'; colorClass = 'var(--success)'; }
                else { icon = '⚠'; colorClass = 'var(--warning)'; }

                let displayScore = reqData.notAssessed ? 'Not assessed' : `${stuScore}%`;
                skillGapHtml += `
                    <div style="font-size:0.85rem; display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.05);">
                        <span style="color:${colorClass}; font-weight:600;">${icon} ${reqSkill}</span>
                        <span>
                            <span class="text-muted">Req: ${reqMin}%</span> | <span>You: ${displayScore}</span>
                        </span>
                    </div>
                `;
            });

            // Action button logic
            let actionBtn = '';
            if (int.isEligible) {
                if (int.hasCompanyAssessment) {
                    actionBtn = `<button class="btn-primary btn-full" onclick="startCompanyAssessment('${int.id}', null)">Apply & Take Assessment</button>`;
                } else {
                    actionBtn = `<button class="btn-primary btn-full" onclick="applyForInternship('${int.id}')">Apply Now</button>`;
                }
            } else {
                actionBtn = `<button class="btn-secondary btn-full" onclick="generateRoadmap('${int.id}')">View Learning Roadmap</button>`;
            }

            let materialsHtml = '';
            if (int.materials && int.materials.length > 0) {
                materialsHtml = `
                    <div style="margin-bottom:var(--space-md); padding:var(--space-md); background:rgba(0,0,0,0.1); border-radius:var(--radius-md);">
                        <h4 style="font-size:0.85rem; text-transform:uppercase; color:var(--text-light); margin-bottom:var(--space-sm);">📚 Preparation Materials</h4>
                        ${int.materials.map(m => `
                            <div style="margin-bottom:var(--space-sm);">
                                <strong style="display:block; font-size:0.9rem;">${m.title}</strong>
                                <p style="font-size:0.85rem; color:var(--text-muted); margin:0;">${m.description}</p>
                                <a href="${m.url}" target="_blank" style="font-size:0.8rem; color:var(--primary); text-decoration:none;">Open Resource ↗</a>
                            </div>
                        `).join('')}
                    </div>
                `;
            }

            let assessmentHtml = '';
            if (int.hasCompanyAssessment && int.assessmentDetails) {
                assessmentHtml = `
                    <div style="margin-bottom:var(--space-md); padding:var(--space-md); background:rgba(0,0,0,0.1); border-radius:var(--radius-md);">
                        <h4 style="font-size:0.85rem; text-transform:uppercase; color:var(--text-light); margin-bottom:var(--space-sm);">📝 Company Assessment</h4>
                        <p style="font-size:0.9rem; margin-bottom:var(--space-sm); color:var(--text-muted);">
                            ${int.assessmentDetails.numQuestions} Questions &bull; ${int.assessmentDetails.totalMarks} Marks
                        </p>
                        <p style="font-size:0.85rem; color:var(--warning); margin:0;">
                            You must complete this assessment when applying.
                        </p>
                    </div>
                `;
            }

            intContainer.innerHTML += `
                <div class="card">
                    <div class="card-header">
                        <div>
                            <div class="text-primary font-bold" style="font-size:0.85rem; margin-bottom:var(--space-xs);">${int.companyName}</div>
                            <h3 style="margin:0; margin-bottom:var(--space-xs);">${int.title}</h3>
                            <div style="font-size:0.85rem; color:var(--text-muted); display:flex; gap:var(--space-sm); flex-wrap:wrap;">
                                <span>📍 ${int.location || 'Location'}</span>
                                <span>⏱ ${int.duration || 'Duration'}</span>
                                <span>💰 ${int.stipend || 'Stipend'}</span>
                            </div>
                        </div>
                        <div class="badge ${matchClass}">${int.matchPercent}% Match</div>
                    </div>
                    <div class="card-body">
                        ${eligibilityBadge}
                        <p style="font-size: 0.9rem; margin-bottom: var(--space-md); color:var(--text-muted);">${int.description}</p>
                        <div style="margin-bottom:var(--space-md);">
                            <h4 style="font-size:0.85rem; text-transform:uppercase; color:var(--text-muted); margin-bottom:var(--space-sm);">Your Skill Match</h4>
                            ${skillGapHtml}
                        </div>
                        ${materialsHtml}
                        ${assessmentHtml}
                    </div>
                    <div class="card-footer">
                        ${actionBtn}
                    </div>
                </div>
            `;
        });
    }
}

// ROADMAP GENERATION
async function generateRoadmap(internshipId) {
    const int = currentInternships.find(i => i.id === internshipId);
    if (!int || int.roadblocks.length === 0) return;

    const container = document.getElementById('roadmap-container');
    
    let html = `<div style="margin-bottom:var(--space-lg); padding-bottom:var(--space-md); border-bottom:1px solid var(--panel-border);">
                    <div style="font-size:1.5rem; margin-bottom:var(--space-sm);">🎯 Your Goal</div>
                    <h4 style="font-size:1.2rem; color:var(--primary); margin-bottom:var(--space-xs);">${int.title} Internship</h4>
                    <div class="badge badge-warning" style="margin-bottom:var(--space-xs);">Current Match: ${int.matchPercent}%</div>
                    <div style="color:var(--danger); font-weight:600;">Not eligible yet</div>
                </div>`;
    
    html += '<h3 style="margin-bottom:var(--space-md);">Skill Gaps</h3>';
    
    int.roadblocks.forEach((rb) => {
        const curScore = rb.notAssessed ? 'Not assessed' : `${rb.current}%`;
        const barWidth = rb.notAssessed ? 0 : Math.min(100, Math.round((rb.current / rb.required) * 100));
        
        html += `
            <div style="margin-bottom:var(--space-lg); background: rgba(0,0,0,0.2); padding: var(--space-md); border-radius: var(--radius-md);">
                <div style="display:flex; justify-content:space-between; margin-bottom:var(--space-sm);">
                    <strong style="font-size:1.1rem;">${rb.skill}</strong>
                    <span class="text-muted">${curScore} &rarr; <strong>${rb.required}%</strong></span>
                </div>
                <div class="progress-container">
                    <div class="progress-bar" style="width: ${barWidth}%; background: var(--danger);"></div>
                </div>
            </div>
        `;
    });

    html += '<h3 style="margin-bottom:var(--space-md); margin-top:var(--space-xl);">📚 Recommended Roadmap</h3>';
    html += '<div style="display:flex; flex-direction:column; gap:var(--space-lg);">';
    
    for (let i = 0; i < int.roadblocks.length; i++) {
        const rb = int.roadblocks[i];
        // Fetch roadmap topics for this skill
        let topics = [];
        try {
            topics = await apiCall(`/api/roadmaps/${encodeURIComponent(rb.skill)}`);
        } catch(e) { topics = ["Review fundamentals"]; }

        html += `
            <div class="roadmap-step" style="background: rgba(255,255,255,0.02); padding: var(--space-lg); border: 1px solid var(--panel-border); border-radius: var(--radius-md);">
                <h4 style="color:var(--primary); margin-bottom:var(--space-md);">${rb.skill}</h4>
                <ul style="list-style-type: disc; margin-left: var(--space-lg); margin-bottom: var(--space-lg); color: #ddd; line-height: 1.6;">
                    ${topics.map(t => `<li>${t}</li>`).join('')}
                </ul>
                <button class="btn-primary" onclick="startAssessment('${rb.skill}')">Take ${rb.skill} Assessment</button>
            </div>
        `;
    }

    html += '</div>';
    container.innerHTML = html;

    // Scroll roadmap into view if on mobile
    container.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ASSESSMENTS
async function startAssessment(skill) {
    currentQuizSkill = skill;
    try {
        currentQuizQuestions = await apiCall(`/api/assessments/${encodeURIComponent(skill)}`);
        
        closeModals(); // close add skill modal if open
        document.getElementById('quiz-ui').style.display = 'block';
        document.getElementById('modal-overlay').style.display = 'block';
        document.getElementById('quiz-title').innerText = `${skill} Assessment`;
        
        const container = document.getElementById('quiz-questions');
        container.innerHTML = '';
        
        currentQuizQuestions.forEach((q, i) => {
            let optionsHtml = q.options.map((opt, optIndex) => `
                <label class="option-label" onclick="document.getElementsByName('q_${q.id}').forEach(n=>n.parentElement.classList.remove('selected')); this.classList.add('selected');">
                    <input type="radio" name="q_${q.id}" value="${optIndex}" required>
                    ${opt}
                </label>
            `).join('');

            container.innerHTML += `
                <div class="question-block">
                    <div style="color:var(--text-muted); font-size:0.85rem; font-weight:600; margin-bottom:var(--space-sm);">QUESTION ${i+1} OF ${currentQuizQuestions.length}</div>
                    <div class="question-text">${q.text}</div>
                    ${optionsHtml}
                </div>
            `;
        });
        
        document.getElementById('quiz-form').dataset.assessmentType = 'single';
    } catch (e) {
        alert("Could not load assessment");
    }
}

function closeModals() {
    const quizUi = document.getElementById('quiz-ui');
    if (quizUi) quizUi.style.display = 'none';
    
    const addSkillUi = document.getElementById('add-skill-ui');
    if (addSkillUi) addSkillUi.style.display = 'none';
    
    const companyAssessmentUi = document.getElementById('company-assessment-ui');
    if (companyAssessmentUi) companyAssessmentUi.style.display = 'none';
    
    const overlay = document.getElementById('modal-overlay');
    if (overlay) overlay.style.display = 'none';
}

function cancelQuiz() {
    closeModals();
    currentQuizSkill = null;
    currentQuizQuestions = [];
}

async function showAddSkillModal() {
    const student = await apiCall(`/api/students/${currentUser.id}`);
    const assessed = Object.keys(student.skills || {});
    const available = allSkills.filter(s => !assessed.includes(s));
    
    const container = document.getElementById('available-skills-list');
    container.innerHTML = '';
    
    available.forEach(skill => {
        container.innerHTML += `
            <label class="skill-checkbox-card" data-skillname="${skill.toLowerCase()}">
                <input type="checkbox" class="skill-checkbox" value="${skill}" onchange="this.parentElement.classList.toggle('selected', this.checked)">
                ${skill}
            </label>
        `;
    });
    
    document.getElementById('skill-search').value = '';
    document.getElementById('add-skill-ui').style.display = 'block';
    document.getElementById('modal-overlay').style.display = 'block';
}

async function startBatchAssessment() {
    const checkboxes = document.querySelectorAll('.skill-checkbox:checked');
    const selectedSkills = Array.from(checkboxes).map(cb => cb.value);
    
    if (selectedSkills.length === 0) {
        alert("Please select at least one skill.");
        return;
    }
    
    try {
        currentQuizQuestions = await apiCall(`/api/assessments/batch`, 'POST', { skills: selectedSkills });
        
        closeModals();
        document.getElementById('quiz-ui').style.display = 'block';
        document.getElementById('modal-overlay').style.display = 'block';
        document.getElementById('quiz-title').innerText = `Batch Assessment (${selectedSkills.join(', ')})`;
        
        const container = document.getElementById('quiz-questions');
        container.innerHTML = '';
        
        currentQuizQuestions.forEach((q, i) => {
            let optionsHtml = q.options.map((opt, optIndex) => `
                <label class="option-label" onclick="document.getElementsByName('q_${q.id}').forEach(n=>n.parentElement.classList.remove('selected')); this.classList.add('selected');">
                    <input type="radio" name="q_${q.id}" value="${optIndex}" required>
                    ${opt}
                </label>
            `).join('');

            container.innerHTML += `
                <div class="question-block">
                    <div style="display:flex; justify-content:space-between; color:var(--text-muted); font-size:0.85rem; font-weight:600; margin-bottom:var(--space-sm);">
                        <span>QUESTION ${i+1} OF ${currentQuizQuestions.length}</span>
                        <span class="badge badge-primary">${q.skill}</span>
                    </div>
                    <div class="question-text">${q.text}</div>
                    ${optionsHtml}
                </div>
            `;
        });
        
        document.getElementById('quiz-form').dataset.assessmentType = 'batch';
        
    } catch (e) {
        alert("Could not load assessments");
    }
}

async function startCompanyAssessment(internshipId, applicationId) {
    try {
        const assessment = await apiCall(`/api/internships/${internshipId}/assessment`);
        if (!assessment) {
            alert("Assessment not found");
            return;
        }
        
        closeModals();
        document.getElementById('quiz-ui').style.display = 'block';
        document.getElementById('modal-overlay').style.display = 'block';
        document.getElementById('quiz-title').innerText = assessment.title;
        
        const container = document.getElementById('quiz-questions');
        container.innerHTML = `<p style="font-size:0.9rem; margin-bottom:1rem; color:var(--text-muted);">${assessment.description || ''}</p>`;
        
        const totalQ = assessment.questions.length;
        assessment.questions.forEach((q, i) => {
            let optionsHtml = q.options.map((opt, optIndex) => `
                <label class="option-label" style="display:flex; align-items:center; gap:0.5rem; padding:0.5rem; border:1px solid var(--panel-border); border-radius:var(--radius-sm); margin-bottom:0.5rem; cursor:pointer;">
                    <input type="radio" name="q_${q.id}" value="${optIndex}" required>
                    <span>${opt}</span>
                </label>
            `).join('');

            container.innerHTML += `
                <div class="question-block" style="background:rgba(0,0,0,0.2); padding:1.5rem; border-radius:var(--radius-md); margin-bottom:1rem;">
                    <div style="font-size:0.8rem; color:var(--text-muted); text-transform:uppercase; margin-bottom:0.5rem; letter-spacing:0.5px;">Question ${i+1} of ${totalQ}</div>
                    <div class="question-text" style="font-size:1.1rem; margin-bottom:1rem;">${q.text}</div>
                    ${optionsHtml}
                </div>
            `;
        });
        
        const form = document.getElementById('quiz-form');
        form.dataset.assessmentType = 'company';
        form.dataset.applicationId = applicationId || '';
        form.dataset.internshipId = internshipId;
        
    } catch (e) {
        alert("Could not load company assessment");
    }
}

function filterSkills() {
    const q = document.getElementById('skill-search').value.toLowerCase();
    const rows = document.querySelectorAll('#available-skills-list .skill-row');
    rows.forEach(row => {
        if (row.dataset.skillname.includes(q)) {
            row.style.display = 'flex';
        } else {
            row.style.display = 'none';
        }
    });
}

document.getElementById('quiz-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const answers = {};
    const formData = new FormData(e.target);
    const numQuestions = e.target.querySelectorAll('.question-block').length;
    let answeredCount = 0;
    
    formData.forEach((value, key) => {
        if (key.startsWith('q_')) {
            answers[key.replace('q_', '')] = parseInt(value);
            answeredCount++;
        }
    });

    if (answeredCount < numQuestions) {
        alert("Please answer all questions before submitting.");
        return;
    }
    
    try {
        const type = e.target.dataset.assessmentType;
        if (type === 'batch') {
            const result = await apiCall(`/api/students/${currentUser.id}/assessments/batch`, 'POST', { answers });
            let msg = 'Assessment completed!\n\n';
            if (result.details) {
                Object.keys(result.details).forEach(skill => {
                    const d = result.details[skill];
                    msg += `${skill}\n${d.correct}/${d.total}\n${d.score}%\n\n`;
                });
            }
            alert(msg.trim());
        } else if (type === 'company') {
            const applicationId = e.target.dataset.applicationId;
            const internshipId = e.target.dataset.internshipId;
            if (applicationId) {
                const result = await apiCall(`/api/applications/${applicationId}/assessment/submit`, 'POST', { answers });
                alert(`Company Assessment completed! Score: ${result.score}%`);
            } else {
                const result = await apiCall('/api/applications', 'POST', { studentId: currentUser.id, internshipId, companyAnswers: answers });
                alert(`Application submitted successfully!\nCompany Assessment Score: ${result.companyAssessmentScore}%\nSkill Match: ${result.matchPercent}%`);
                loadStudentApplications();
                showSection('applications-section');
            }
        } else {
            const result = await apiCall(`/api/students/${currentUser.id}/assessments/${encodeURIComponent(currentQuizSkill)}`, 'POST', { answers });
            alert(`Assessment completed! Your score: ${result.score}%`);
        }
        
        e.target.reset();
        closeModals();
        if (currentUser.role === 'student') loadStudentDashboard(); 
    } catch (e) {
        alert("Failed to submit assessment");
    }
});

// APPLICATIONS
async function applyForInternship(internshipId) {
    try {
        const application = await apiCall('/api/applications', 'POST', { studentId: currentUser.id, internshipId });
        alert(`Application submitted successfully!\nCurrent skill match: ${application.matchPercent}%`);
        loadStudentApplications();
        // Option to swap to applications tab immediately:
        showSection('applications-section');
    } catch (err) {
        if(err.message) {
            alert(`Application Rejected by Backend:\n${err.message}`);
        } else {
            alert('Failed to apply. An unknown error occurred.');
        }
    }
}

async function loadStudentApplications() {
    const tbody = document.getElementById('applications-table');
    if (!tbody) return;
    
    const apps = await apiCall(`/api/applications/mine/${currentUser.id}`);
    tbody.innerHTML = '';
    
    if (apps.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No applications found.</td></tr>';
        return;
    }

    apps.forEach(app => {
        let actionHtml = '';
        if (app.status === 'assessment pending' && app.hasCompanyAssessment) {
            actionHtml = `<button class="btn-primary" style="padding:0.4rem 0.8rem; font-size:0.8rem;" onclick="startCompanyAssessment('${app.internshipId}', '${app.id}')">Take Assessment</button>`;
        } else if (app.companyAssessmentScore !== undefined) {
            actionHtml = `<span style="font-size:0.85rem; color:var(--success); font-weight:bold;">Score: ${app.companyAssessmentScore}%</span>`;
        }

        let statusColor = 'badge-neutral';
        if (app.status === 'shortlisted') statusColor = 'badge-warning';
        if (app.status === 'rejected') statusColor = 'badge-danger';
        if (app.status === 'assessment completed') statusColor = 'badge-success';
        if (app.status === 'applied') statusColor = 'badge-primary';

        tbody.innerHTML += `
            <tr>
                <td style="font-weight:600;">${app.companyName}</td>
                <td>${app.internshipTitle}</td>
                <td><span class="badge badge-primary">${app.matchPercent}%</span></td>
                <td><span class="badge ${statusColor}">${app.status}</span></td>
                <td>${actionHtml}</td>
            </tr>
        `;
    });
}

// ==========================================
// RECRUITER SIDE
// ==========================================

let currentRequirements = {};
let inlineCompanyQuestions = [];
let inlineMaterials = [];

async function loadSkillOptionsForCreate() {
    if (allSkills.length === 0) await loadSkillsList();
    const select = document.getElementById('builder-skill');
    if (!select) return;
    
    select.innerHTML = allSkills.map(s => `<option value="${s}">${s}</option>`).join('');
    currentRequirements = {};
    renderActiveRequirements();
}

function addSkillRequirement() {
    const skill = document.getElementById('builder-skill').value;
    const weight = parseInt(document.getElementById('builder-weight').value) || 1;
    const min = parseInt(document.getElementById('builder-min').value) || 0;
    
    currentRequirements[skill] = { weight, minimum: min };
    renderActiveRequirements();
}

function removeSkillRequirement(skill) {
    delete currentRequirements[skill];
    renderActiveRequirements();
}

function renderActiveRequirements() {
    const container = document.getElementById('active-requirements');
    if (!container) return;
    
    if (Object.keys(currentRequirements).length === 0) {
        container.innerHTML = '<p class="text-muted" style="font-size:0.9rem;">No requirements added yet.</p>';
        return;
    }

        container.innerHTML = Object.entries(currentRequirements).map(([skill, req]) => `
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:var(--space-sm) var(--space-md); border-radius:var(--radius-md); border:1px solid var(--panel-border);">
            <span style="font-weight:bold;">${skill}</span>
            <span style="color:var(--text-muted); font-size:0.85rem;">Weight: ${req.weight} | Min: ${req.minimum}%</span>
            <button type="button" class="btn-danger" style="padding:0.2rem 0.5rem; font-size:0.75rem;" onclick="removeSkillRequirement('${skill}')">Remove</button>
        </div>
    `).join('');
}

document.getElementById('create-internship-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('int-id').value;
    const companyName = document.getElementById('int-company').value;
    const title = document.getElementById('int-title').value;
    const description = document.getElementById('int-desc').value;
    const duration = document.getElementById('int-duration').value;
    const location = document.getElementById('int-location').value;
    const stipend = document.getElementById('int-stipend').value;
    
    if (Object.keys(currentRequirements).length === 0) {
        alert("Please add at least one skill requirement.");
        return;
    }

    const caTitle = document.getElementById('inline-ca-title').value;
    const caDesc = document.getElementById('inline-ca-desc').value;

    const payload = { 
        recruiterId: currentUser.id, 
        companyName, title, description, duration, location, stipend, 
        requiredSkills: currentRequirements,
        assessment: inlineCompanyQuestions.length > 0 ? {
            title: caTitle || `${title} Assessment`,
            description: caDesc,
            questions: inlineCompanyQuestions
        } : null,
        materials: inlineMaterials
    };
    
    if (id) {
        await apiCall(`/api/internships/${id}`, 'PUT', payload);
        alert('Internship updated successfully!');
    } else {
        await apiCall('/api/internships', 'POST', payload);
        alert('Internship created successfully!');
    }
    
    e.target.reset();
    currentRequirements = {};
    inlineCompanyQuestions = [];
    inlineMaterials = [];
    renderActiveRequirements();
    renderInlineCompanyAssessmentQuestions();
    renderInlineMaterialsList();
    document.getElementById('int-id').value = '';
    document.getElementById('create-edit-int-title').innerText = 'Post New Internship';
    loadSkillOptionsForCreate();
    showSection('manage-internships-section');
    loadRecruiterInternships();
});

// --- INLINE COMPANY ASSESSMENT ---
function addInlineCompanyAssessmentQuestion() {
    inlineCompanyQuestions.push({
        id: 'q_' + Math.random().toString(36).substr(2, 9),
        text: '',
        options: ['', '', '', ''],
        correct: 0,
        marks: 1
    });
    renderInlineCompanyAssessmentQuestions();
}

function renderInlineCompanyAssessmentQuestions() {
    const container = document.getElementById('inline-ca-questions');
    if (!container) return;
    
    container.innerHTML = inlineCompanyQuestions.map((q, i) => `
        <div style="background:rgba(0,0,0,0.2); padding:1rem; border-radius:8px; margin-bottom:1rem; position:relative;">
            <button type="button" style="position:absolute; top:0.5rem; right:0.5rem; background:none; border:none; color:var(--danger); cursor:pointer;" onclick="removeInlineCompanyAssessmentQuestion(${i})">X</button>
            <div style="margin-bottom:0.5rem; display:flex; gap:var(--space-md);">
                <div style="flex:3;">
                    <label>Question ${i+1}</label>
                    <input type="text" class="form-input" style="width:100%;" value="${q.text}" onchange="updateInlineCAQuestion(${i}, 'text', this.value)">
                </div>
                <div style="flex:1;">
                    <label>Marks</label>
                    <input type="number" class="form-input" style="width:100%;" min="1" value="${q.marks || 1}" onchange="updateInlineCAQuestion(${i}, 'marks', this.value)">
                </div>
            </div>
            ${q.options.map((opt, optIndex) => `
                <div style="display:flex; gap:0.5rem; align-items:center; margin-bottom:0.5rem;">
                    <input type="radio" name="inline_ca_correct_${i}" ${q.correct === optIndex ? 'checked' : ''} onchange="updateInlineCAQuestion(${i}, 'correct', ${optIndex})">
                    <input type="text" class="form-input" style="flex:1;" placeholder="Option ${optIndex+1}" value="${opt}" onchange="updateInlineCAQuestion(${i}, 'option', this.value, ${optIndex})">
                </div>
            `).join('')}
        </div>
    `).join('');
}

function removeInlineCompanyAssessmentQuestion(index) {
    inlineCompanyQuestions.splice(index, 1);
    renderInlineCompanyAssessmentQuestions();
}

function updateInlineCAQuestion(qIndex, field, value, optIndex = 0) {
    if (field === 'text') inlineCompanyQuestions[qIndex].text = value;
    else if (field === 'correct') inlineCompanyQuestions[qIndex].correct = value;
    else if (field === 'option') inlineCompanyQuestions[qIndex].options[optIndex] = value;
    else if (field === 'marks') inlineCompanyQuestions[qIndex].marks = parseInt(value) || 1;
}

// --- INLINE MATERIALS ---
function addInlineMaterial() {
    const title = document.getElementById('inline-material-title').value;
    const description = document.getElementById('inline-material-desc').value;
    const url = document.getElementById('inline-material-url').value;
    
    if (!title || !url) {
        alert("Title and URL are required.");
        return;
    }
    
    inlineMaterials.push({
        id: 'mat_' + Math.random().toString(36).substr(2, 9),
        title,
        description,
        url
    });
    
    document.getElementById('inline-material-title').value = '';
    document.getElementById('inline-material-desc').value = '';
    document.getElementById('inline-material-url').value = '';
    
    renderInlineMaterialsList();
}

function removeInlineMaterial(index) {
    inlineMaterials.splice(index, 1);
    renderInlineMaterialsList();
}

function renderInlineMaterialsList() {
    const container = document.getElementById('inline-materials-list');
    if (!container) return;
    
    if (inlineMaterials.length === 0) {
        container.innerHTML = '';
        return;
    }
    
    container.innerHTML = inlineMaterials.map((mat, i) => `
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:var(--space-md); border-radius:var(--radius-sm); margin-bottom:var(--space-sm);">
            <div>
                <h5 style="margin:0; margin-bottom:var(--space-xs);">${mat.title}</h5>
                <p class="text-muted" style="margin:0; font-size:0.8rem; margin-bottom:var(--space-xs);">${mat.description}</p>
                <a href="${mat.url}" target="_blank" style="font-size:0.8rem; color:var(--primary); text-decoration:none;">${mat.url}</a>
            </div>
            <button type="button" class="btn-danger" style="padding:0.4rem 0.8rem; font-size:0.8rem;" onclick="removeInlineMaterial(${i})">Delete</button>
        </div>
    `).join('');
}

async function editInternship(id) {
    const internships = await apiCall(`/api/internships/mine/${currentUser.id}`);
    const int = internships.find(i => i.id === id);
    if (!int) return;
    
    document.getElementById('int-id').value = int.id;
    document.getElementById('int-company').value = int.companyName || '';
    document.getElementById('int-title').value = int.title;
    document.getElementById('int-desc').value = int.description;
    document.getElementById('int-duration').value = int.duration || '';
    document.getElementById('int-location').value = int.location || '';
    document.getElementById('int-stipend').value = int.stipend || '';
    
    currentRequirements = int.requiredSkills || {};
    renderActiveRequirements();
    
    document.getElementById('create-edit-int-title').innerText = 'Edit Internship';
    showSection('create-internship-section');
}

async function loadRecruiterInternships() {
    const container = document.getElementById('recruiter-internships-grid');
    if (!container) return;
    
    const internships = await apiCall(`/api/internships/mine/${currentUser.id}`);
    container.innerHTML = '';
    
    for (const int of internships) {
        const apps = await apiCall(`/api/applications/for/${int.id}`);
        
        let eligibilityBadge = int.isEligible 
                ? '<div class="badge badge-success" style="margin-bottom:var(--space-md);">✓ Eligible</div>'
                : '<div class="badge badge-danger" style="margin-bottom:var(--space-md);">✗ Not eligible</div>';
        
        container.innerHTML += `
            <div class="internship-section-wrapper" style="margin-bottom: var(--space-xxl); background: var(--panel-bg); border: 1px solid var(--panel-border); border-radius: var(--radius-lg); overflow: hidden;">
                <!-- Internship Card -->
                <div class="internship-header" style="padding: var(--space-xl); border-bottom: 1px solid var(--panel-border);">
                    <div class="text-primary font-bold" style="font-size:0.9rem; margin-bottom:var(--space-xs); text-transform: uppercase; letter-spacing: 0.5px;">${int.companyName || 'Company Name'}</div>
                    <h3 style="color:var(--text-light); margin:0; margin-bottom:var(--space-md); font-size: 1.5rem;">${int.title}</h3>
                    <div style="font-size:0.95rem; color:var(--text-muted); display:flex; gap:var(--space-lg); flex-wrap:wrap; margin-bottom: var(--space-md);">
                        <span style="display:flex; align-items:center; gap:0.3rem;">📍 ${int.location || 'Location'}</span>
                        <span style="display:flex; align-items:center; gap:0.3rem;">⏱ ${int.duration || 'Duration'}</span>
                        <span style="display:flex; align-items:center; gap:0.3rem;">💰 ${int.stipend || 'Stipend'}</span>
                    </div>
                    <p class="text-muted" style="font-size: 0.95rem; line-height: 1.5; margin-bottom:var(--space-lg);">${int.description}</p>
                    
                    <div style="font-size:0.8rem; font-weight:bold; color:var(--text-muted); margin-bottom:var(--space-xs); text-transform: uppercase;">Required Skills</div>
                    <div class="tag-list" style="margin-bottom:var(--space-lg);">
                        ${Object.entries(int.requiredSkills).map(([s, d]) => {
                            const weight = typeof d === 'object' ? d.weight : d;
                            const min = typeof d === 'object' ? (d.minimum || 0) : 0;
                            return `<span class="tag" style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 0.3rem 0.8rem;">${s} <span style="opacity:0.6; font-size: 0.8em; margin-left:0.3rem;">(W:${weight} Min:${min}%)</span></span>`;
                        }).join('')}
                    </div>
                    
                    <div style="display:flex; flex-wrap:wrap; gap:var(--space-md);">
                        <button class="btn-primary" style="padding:0.6rem 1.2rem;" onclick="openCompanyAssessmentBuilder('${int.id}')">Manage Assessment</button>
                        <button class="btn-secondary" style="padding:0.6rem 1.2rem;" onclick="openMaterialsBuilder('${int.id}')">Manage Materials</button>
                        <button class="btn-secondary" style="padding:0.6rem 1.2rem;" onclick="editInternship('${int.id}')">Edit Internship</button>
                        <button class="btn-danger" style="padding:0.6rem 1.2rem;" onclick="deleteInternship('${int.id}')">Delete Internship</button>
                    </div>
                </div>

                <!-- Applicants Section -->
                <div class="applicants-section" style="padding: var(--space-xl); background: rgba(0,0,0,0.15);">
                    <h4 style="margin:0; margin-bottom: var(--space-md); color: var(--text-light); font-size: 1.2rem;">Applicants</h4>
        `;
        
        let appsHtml = '';
        if (apps.length === 0) {
            appsHtml += '<div class="empty-state" style="padding:var(--space-xl); border: 1px dashed var(--panel-border); background: transparent;"><p>No applicants yet.</p></div>';
        } else {
            appsHtml += `
                <div class="table-responsive" style="margin:0; width: 100%; border: 1px solid var(--panel-border); border-radius: var(--radius-md);">
                <table class="data-table" style="margin:0; width: 100%;">
                    <thead>
                        <tr>
                            <th style="padding: var(--space-md);">Rank</th>
                            <th style="padding: var(--space-md);">Name</th>
                            <th style="padding: var(--space-md);">Skill Match</th>
                            <th style="padding: var(--space-md);">Company Test</th>
                            <th style="padding: var(--space-md);">Final Score</th>
                            <th style="padding: var(--space-md);">Status</th>
                            <th style="padding: var(--space-md);">Action</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            apps.forEach((app, idx) => {
                let finalDisplay = app.finalScore !== undefined ? `${app.finalScore}%` : `${app.matchPercent}%`;
                let testDisplay = app.companyAssessmentScore !== undefined ? `${app.companyAssessmentScore}%` : '-';
                let statusColor = 'badge-neutral';
                if (app.status === 'shortlisted') statusColor = 'badge-warning';
                if (app.status === 'rejected') statusColor = 'badge-danger';
                if (app.status === 'assessment completed') statusColor = 'badge-success';
                if (app.status === 'applied') statusColor = 'badge-primary';
                
                appsHtml += `
                    <tr>
                        <td style="font-weight:bold; color:var(--text-muted); padding: var(--space-sm) var(--space-md);">#${idx + 1}</td>
                        <td style="font-weight:600; padding: var(--space-sm) var(--space-md);">${app.name}</td>
                        <td style="padding: var(--space-sm) var(--space-md);"><span class="badge badge-neutral">${app.matchPercent}%</span></td>
                        <td style="padding: var(--space-sm) var(--space-md);">${testDisplay !== '-' ? `<span class="badge badge-warning">${testDisplay}</span>` : `<span class="text-muted">-</span>`}</td>
                        <td style="color:var(--primary); font-weight:bold; font-size:1rem; padding: var(--space-sm) var(--space-md);">${finalDisplay}</td>
                        <td style="padding: var(--space-sm) var(--space-md);"><span class="badge ${statusColor}">${app.status}</span></td>
                        <td style="padding: var(--space-sm) var(--space-md);">
                            <select class="form-input" style="padding: 0.35rem 0.5rem; font-size: 0.85rem; width:150px; background: rgba(255,255,255,0.05);" onchange="updateApplicationStatus('${app.id}', this.value)">
                                <option value="applied" ${app.status === 'applied' ? 'selected' : ''} style="color:black;">Applied</option>
                                <option value="assessment pending" ${app.status === 'assessment pending' ? 'selected' : ''} style="color:black;">Assessment Pending</option>
                                <option value="assessment completed" ${app.status === 'assessment completed' ? 'selected' : ''} style="color:black;">Test Done</option>
                                <option value="shortlisted" ${app.status === 'shortlisted' ? 'selected' : ''} style="color:black;">Shortlisted</option>
                                <option value="rejected" ${app.status === 'rejected' ? 'selected' : ''} style="color:black;">Rejected</option>
                            </select>
                        </td>
                    </tr>
                `;
            });
            appsHtml += '</tbody></table></div>';
        }
        
        container.innerHTML += appsHtml + '</div></div>';
    }
}

// === COMPANY ASSESSMENT BUILDER ===
let currentCompanyQuestions = [];

function openCompanyAssessmentBuilder(internshipId) {
    document.getElementById('builder-internship-id').value = internshipId;
    currentCompanyQuestions = [];
    document.getElementById('builder-ca-title').value = '';
    document.getElementById('builder-ca-desc').value = '';
    
    apiCall(`/api/internships/${internshipId}/assessment`).then(assessment => {
        if (assessment) {
            document.getElementById('builder-ca-title').value = assessment.title;
            document.getElementById('builder-ca-desc').value = assessment.description;
            currentCompanyQuestions = assessment.questions;
        } else {
            addCompanyAssessmentQuestion();
        }
        renderCompanyAssessmentQuestions();
        
        document.getElementById('company-assessment-ui').style.display = 'block';
        document.getElementById('modal-overlay').style.display = 'block';
    });
}

function addCompanyAssessmentQuestion() {
    currentCompanyQuestions.push({
        id: 'q_' + Math.random().toString(36).substr(2, 9),
        text: '',
        options: ['', '', '', ''],
        correct: 0,
        marks: 1
    });
    renderCompanyAssessmentQuestions();
}

function renderCompanyAssessmentQuestions() {
    const container = document.getElementById('builder-ca-questions');
    container.innerHTML = currentCompanyQuestions.map((q, i) => `
        <div style="background:rgba(0,0,0,0.2); padding:1rem; border-radius:8px; margin-bottom:1rem; position:relative;">
            <button type="button" style="position:absolute; top:0.5rem; right:0.5rem; background:none; border:none; color:var(--danger); cursor:pointer;" onclick="removeCompanyAssessmentQuestion(${i})">X</button>
            <div style="margin-bottom:0.5rem; display:flex; gap:var(--space-md);">
                <div style="flex:3;">
                    <label>Question ${i+1}</label>
                    <input type="text" class="form-input" style="width:100%;" value="${q.text}" onchange="updateCAQuestion(${i}, 'text', this.value)">
                </div>
                <div style="flex:1;">
                    <label>Marks</label>
                    <input type="number" class="form-input" style="width:100%;" min="1" value="${q.marks || 1}" onchange="updateCAQuestion(${i}, 'marks', this.value)">
                </div>
            </div>
            ${q.options.map((opt, optIndex) => `
                <div style="display:flex; gap:0.5rem; align-items:center; margin-bottom:0.5rem;">
                    <input type="radio" name="ca_correct_${i}" ${q.correct === optIndex ? 'checked' : ''} onchange="updateCAQuestion(${i}, 'correct', ${optIndex})">
                    <input type="text" class="form-input" style="flex:1;" placeholder="Option ${String.fromCharCode(65+optIndex)}" value="${opt}" onchange="updateCAQuestion(${i}, 'option', this.value, ${optIndex})">
                </div>
            `).join('')}
        </div>
    `).join('');
}

function removeCompanyAssessmentQuestion(index) {
    currentCompanyQuestions.splice(index, 1);
    renderCompanyAssessmentQuestions();
}

function updateCAQuestion(qIndex, field, value, optIndex = 0) {
    if (field === 'text') currentCompanyQuestions[qIndex].text = value;
    else if (field === 'correct') currentCompanyQuestions[qIndex].correct = value;
    else if (field === 'option') currentCompanyQuestions[qIndex].options[optIndex] = value;
    else if (field === 'marks') currentCompanyQuestions[qIndex].marks = parseInt(value) || 1;
}

async function saveCompanyAssessment() {
    const internshipId = document.getElementById('builder-internship-id').value;
    const title = document.getElementById('builder-ca-title').value;
    const description = document.getElementById('builder-ca-desc').value;
    
    if (!title || currentCompanyQuestions.length === 0) {
        alert("Title and at least one question required.");
        return;
    }
    
    for (let q of currentCompanyQuestions) {
        if (!q.text || q.options.some(o => !o)) {
            alert("Please fill in all question text and options.");
            return;
        }
    }
    
    await apiCall(`/api/internships/${internshipId}/assessment`, 'POST', { title, description, questions: currentCompanyQuestions });
    alert('Company Assessment Published!');
    closeModals();
}

// === Academia Dashboard ===
let academiaSelectedSkills = new Set();

async function loadAcademiaDashboard() {
    try {
        const skills = await apiCall('/api/skills');
        const listContainer = document.getElementById('academia-skills-list');
        
        listContainer.innerHTML = skills.map(skill => `
            <label class="skill-checkbox-label" style="display:flex; align-items:center; gap:0.5rem; cursor:pointer; font-size:0.9rem;">
                <input type="checkbox" value="${skill}" onchange="toggleAcademiaSkill(this)">
                <span>${skill}</span>
            </label>
        `).join('');
    } catch (e) {
        console.error('Failed to load skills', e);
    }
}

function filterAcademiaSkills() {
    const q = document.getElementById('academia-skill-search').value.toLowerCase();
    const labels = document.querySelectorAll('#academia-skills-list .skill-checkbox-label');
    labels.forEach(label => {
        const text = label.querySelector('span').innerText.toLowerCase();
        if (text.includes(q)) label.style.display = 'flex';
        else label.style.display = 'none';
    });
}

function toggleAcademiaSkill(checkbox) {
    if (checkbox.checked) academiaSelectedSkills.add(checkbox.value);
    else academiaSelectedSkills.delete(checkbox.value);
    
    renderAcademiaSelectedSkills();
}

function renderAcademiaSelectedSkills() {
    const container = document.getElementById('selected-skills-container');
    if (academiaSelectedSkills.size === 0) {
        container.innerHTML = '<span class="text-muted" style="font-size: 0.85rem;">No skills selected yet.</span>';
        return;
    }
    
    container.innerHTML = Array.from(academiaSelectedSkills).map(skill => `
        <span class="tag" style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 0.3rem 0.8rem; display:inline-block; margin-right:0.3rem; margin-bottom:0.3rem;">
            ${skill} 
            <span style="cursor:pointer; opacity:0.6; margin-left:0.3rem;" onclick="removeAcademiaSkill('${skill}')">✕</span>
        </span>
    `).join('');
}

function removeAcademiaSkill(skill) {
    academiaSelectedSkills.delete(skill);
    const checkboxes = document.querySelectorAll('#academia-skills-list input[type="checkbox"]');
    checkboxes.forEach(cb => {
        if (cb.value === skill) cb.checked = false;
    });
    renderAcademiaSelectedSkills();
}

async function analyzeSkillGap() {
    if (academiaSelectedSkills.size === 0) {
        alert('Please select at least one skill to analyze.');
        return;
    }
    
    const taughtSkills = Array.from(academiaSelectedSkills);
    
    try {
        const data = await apiCall('/api/academia/gap-analysis', 'POST', { taughtSkills });
        
        // Update Summary Cards
        document.getElementById('stat-alignment').innerText = `${data.alignmentPercentage}%`;
        document.getElementById('stat-industry-total').innerText = data.totalIndustrySkills;
        document.getElementById('stat-covered').innerText = data.skillsCovered;
        document.getElementById('stat-gaps').innerText = data.skillGaps;
        
        // Populate Skill Comparison Table
        const tbody = document.getElementById('skill-comparison-tbody');
        tbody.innerHTML = data.results.map(r => {
            const statusBadge = r.status === 'Aligned' 
                ? '<span class="badge badge-success">✓ Aligned</span>'
                : '<span class="badge badge-danger">⚠ Skill Gap</span>';
            
            return `
                <tr>
                    <td style="font-weight: 600;">${r.skill}</td>
                    <td>${r.demandCount} internships <span style="font-size:0.8rem; color:var(--text-muted);">(${r.demandLevel})</span></td>
                    <td>${statusBadge}</td>
                </tr>
            `;
        }).join('');
        
        // Populate Recommendations
        const recContainer = document.getElementById('recommendations-container');
        const gaps = data.results.filter(r => r.status === 'Skill Gap');
        
        if (gaps.length === 0) {
            recContainer.innerHTML = `<div style="padding: var(--space-md); text-align: center; color: var(--text-muted);">No skill gaps found! Curriculum is perfectly aligned.</div>`;
        } else {
            recContainer.innerHTML = gaps.map(g => `
                <div style="background: rgba(255, 68, 68, 0.05); border: 1px solid rgba(255, 68, 68, 0.2); padding: var(--space-md); border-radius: var(--radius-md);">
                    <div style="display:flex; justify-content:space-between; margin-bottom: var(--space-xs);">
                        <strong style="color: var(--danger);">${g.skill}</strong>
                        <span class="badge badge-warning" style="font-size:0.75rem;">${g.demandLevel} Demand</span>
                    </div>
                    <p style="margin:0; font-size: 0.9rem; color: var(--text-light); line-height:1.4;">
                        ${g.recommendation}
                    </p>
                </div>
            `).join('');
        }
        
        document.getElementById('analysis-results').style.display = 'block';
    } catch (e) {
        alert("Failed to analyze skill gap.");
        console.error(e);
    }
}

// === MATERIALS BUILDER ===
async function openMaterialsBuilder(internshipId) {
    document.getElementById('material-internship-id').value = internshipId;
    document.getElementById('material-title').value = '';
    document.getElementById('material-desc').value = '';
    document.getElementById('material-url').value = '';
    
    await renderMaterialsList(internshipId);
    
    document.getElementById('materials-builder-ui').style.display = 'block';
    document.getElementById('modal-overlay').style.display = 'block';
}

async function renderMaterialsList(internshipId) {
    const list = document.getElementById('existing-materials-list');
    list.innerHTML = '<p class="text-muted">Loading...</p>';
    
    const internship = await apiCall(`/api/internships/${internshipId}`);
    list.innerHTML = '';
    
    if (!internship.materials || internship.materials.length === 0) {
        list.innerHTML = '<p class="text-muted" style="font-size:0.9rem;">No materials added yet.</p>';
        return;
    }
    
    internship.materials.forEach(mat => {
        list.innerHTML += `
            <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:var(--space-md); border-radius:var(--radius-sm);">
                <div>
                    <h5 style="margin:0; margin-bottom:var(--space-xs);">${mat.title}</h5>
                    <p class="text-muted" style="margin:0; font-size:0.8rem; margin-bottom:var(--space-xs);">${mat.description}</p>
                    <a href="${mat.url}" target="_blank" style="font-size:0.8rem; color:var(--primary); text-decoration:none;">View Link ↗</a>
                </div>
                <button type="button" class="btn-danger" style="padding:0.4rem 0.8rem; font-size:0.8rem;" onclick="removeMaterial('${internshipId}', '${mat.id}')">Delete</button>
            </div>
        `;
    });
}

async function addMaterial() {
    const internshipId = document.getElementById('material-internship-id').value;
    const title = document.getElementById('material-title').value;
    const description = document.getElementById('material-desc').value;
    const url = document.getElementById('material-url').value;
    
    if (!title || !url) {
        alert("Title and URL are required.");
        return;
    }
    
    await apiCall(`/api/internships/${internshipId}/materials`, 'POST', { title, description, url });
    document.getElementById('material-title').value = '';
    document.getElementById('material-desc').value = '';
    document.getElementById('material-url').value = '';
    
    await renderMaterialsList(internshipId);
}

async function removeMaterial(internshipId, matId) {
    if (!confirm("Remove this material?")) return;
    await apiCall(`/api/internships/${internshipId}/materials/${matId}`, 'DELETE');
    await renderMaterialsList(internshipId);
}

async function updateApplicationStatus(appId, newStatus) {
    await apiCall(`/api/applications/${appId}/status`, 'PUT', { status: newStatus });
    alert('Status updated');
}

async function viewProfile(studentId) {
    const profile = await apiCall(`/api/students/${studentId}/profile`);
    document.getElementById('profile-name').innerText = profile.name;
    
    const container = document.getElementById('profile-skills');
    container.innerHTML = '';
    
    if (!profile.skills || Object.keys(profile.skills).length === 0) {
        container.innerHTML = '<p>No assessed skills recorded.</p>';
    } else {
        Object.entries(profile.skills).sort((a,b) => b[1]-a[1]).forEach(([skill, score]) => {
            container.innerHTML += `
                <div style="background:rgba(255,255,255,0.05); padding:1rem; border-radius:8px;">
                    <div style="display:flex; justify-content:space-between; margin-bottom: 0.5rem;">
                        <strong style="font-size:1.1rem;">${skill}</strong>
                        <span style="font-weight:bold; color:var(--primary);">${score}%</span>
                    </div>
                    <div class="progress-bar-container">
                        <div class="progress-bar" style="width: ${score}%"></div>
                    </div>
                </div>
            `;
        });
    }
    
    showSection('profile-section');
}

// === DREAM ROLE ===
async function loadDreamRoleSection() {
    const roles = await apiCall('/api/dream-roles');
    const select = document.getElementById('dream-role-select');
    
    select.innerHTML = '<option value="">-- Choose a Role --</option>';
    roles.forEach(role => {
        select.innerHTML += `<option value="${role}">${role}</option>`;
    });

    const data = await apiCall(`/api/students/${currentUser.id}/dream-role`);
    if (data.role) {
        select.value = data.role;
        document.getElementById('readiness-card').style.display = 'block';
        document.getElementById('skills-comparison-card').style.display = 'block';
        document.getElementById('roadmap-card').style.display = 'block';
        
        document.getElementById('readiness-score').innerText = `${data.readiness}%`;
        
        let skillsHtml = '';
        let roadmapHtml = '';
        let gapsHtml = '';
        
        let stepCount = 1;
        
        data.roadmap.forEach(stepData => {
            roadmapHtml += `
                <div style="margin-bottom:var(--space-md);">
                    <div style="display:flex; justify-content:space-between; margin-bottom:var(--space-xs);">
                        <span style="font-weight:bold; font-size:0.9rem;">${stepCount}. ${stepData.step}</span>
                        <span style="font-weight:bold; color:var(--text-muted);">${stepData.progress}%</span>
                    </div>
                    <div class="progress-bar-container" style="background: rgba(255,255,255,0.1); height:8px;">
                        <div class="progress-bar" style="width:${stepData.progress}%; background: ${stepData.progress === 100 ? 'var(--success)' : 'var(--primary)'}; border-radius:4px; height:100%;"></div>
                    </div>
                </div>
            `;
            stepCount++;
            
            stepData.skills.forEach(skillInfo => {
                let icon = '❌';
                let color = 'var(--danger)';
                if (skillInfo.status === 'strong') {
                    icon = '✓';
                    color = 'var(--success)';
                } else if (skillInfo.status === 'improve') {
                    icon = '⚠';
                    color = 'var(--warning)';
                }
                
                skillsHtml += `
                    <div style="display:flex; justify-content:space-between; padding:var(--space-sm); border-bottom: 1px solid var(--panel-border);">
                        <span>${skillInfo.skill}</span>
                        <span style="display:flex; gap:var(--space-md); font-weight:bold;">
                            <span style="color:${color}">${skillInfo.currentScore}%</span>
                            <span>${icon}</span>
                        </span>
                    </div>
                `;
                
                if (skillInfo.status !== 'strong') {
                    gapsHtml += `
                        <div style="padding:var(--space-md); border:1px solid var(--panel-border); border-radius:var(--radius-md); background:rgba(0,0,0,0.05);">
                            <h4 style="margin:0; margin-bottom:var(--space-sm);">${skillInfo.skill}</h4>
                            <div style="display:flex; gap:var(--space-lg); margin-bottom:var(--space-sm); font-size:0.9rem;">
                                <div><span class="text-muted">Current:</span> <span style="font-weight:bold; color:var(--danger);">${skillInfo.currentScore}%</span></div>
                                <div><span class="text-muted">Target:</span> <span style="font-weight:bold; color:var(--success);">${skillInfo.requiredScore}%</span></div>
                            </div>
                            <div style="font-size:0.8rem; padding:var(--space-sm); background:var(--panel-bg); border-radius:var(--radius-sm);">
                                <ul style="margin:0; padding-left:1rem; color:var(--text-muted);">
                                    <li>Review ${skillInfo.skill} fundamentals</li>
                                    <li>Practice targeted concepts</li>
                                    <li>Retake the assessment</li>
                                </ul>
                            </div>
                        </div>
                    `;
                }
            });
        });
        
        document.getElementById('dream-role-skills-list').innerHTML = skillsHtml || '<p class="text-muted">No skills mapped.</p>';
        document.getElementById('dream-role-roadmap-container').innerHTML = roadmapHtml || '<p class="text-muted">No roadmap available.</p>';
        
        if (gapsHtml) {
            document.getElementById('dream-role-gaps-container').innerHTML = gapsHtml;
            document.getElementById('skills-to-improve-card').style.display = 'block';
        } else {
            document.getElementById('skills-to-improve-card').style.display = 'none';
        }
    } else {
        document.getElementById('readiness-card').style.display = 'none';
        document.getElementById('skills-comparison-card').style.display = 'none';
        document.getElementById('roadmap-card').style.display = 'none';
        document.getElementById('skills-to-improve-card').style.display = 'none';
    }
}

async function saveDreamRole() {
    const select = document.getElementById('dream-role-select');
    const role = select.value;
    if (!role) {
        alert("Please select a role.");
        return;
    }
    
    await apiCall(`/api/students/${currentUser.id}/dream-role`, 'POST', { role });
    alert("Dream Role saved successfully!");
    loadDreamRoleSection();
}
