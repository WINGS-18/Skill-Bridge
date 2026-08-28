const express = require('express');
const path = require('path');
const store = require('./store');
const { computeMatch } = require('./matching');
const questions = require('./questions');
const roadmaps = require('./roadmaps');
const roles = require('./roles');
const curriculum = require('./curriculum');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// === Shared / Login ===
app.post('/api/login', (req, res) => {
  const { name, role } = req.body;
  if (!name || !role) return res.status(400).json({ error: 'Name and role required' });

  let user = null;
  if (role === 'student') {
    user = store.data.students.find(s => s.name.toLowerCase() === name.toLowerCase());
    if (!user) {
      user = { id: store.generateId('s'), name, skills: {} };
      store.data.students.push(user);
      store.save();
    }
  } else if (role === 'recruiter') {
    user = store.data.recruiters.find(r => r.name.toLowerCase() === name.toLowerCase());
    if (!user) {
      user = { id: store.generateId('r'), name };
      store.data.recruiters.push(user);
      store.save();
    }
  } else if (role === 'academician') {
    if (!store.data.academicians) store.data.academicians = [];
    user = store.data.academicians.find(a => a.name.toLowerCase() === name.toLowerCase());
    if (!user) {
      user = { id: store.generateId('a'), name };
      store.data.academicians.push(user);
      store.save();
    }
  } else {
    return res.status(400).json({ error: 'Invalid role' });
  }

  res.json({ id: user.id, role, name: user.name });
});

app.get('/api/skills', (req, res) => {
  res.json(Object.keys(questions));
});

app.get('/api/roadmaps/:skill', (req, res) => {
  res.json(roadmaps[req.params.skill] || ["Review core concepts", "Practice problems"]);
});

// === Student Assessments ===
app.post('/api/assessments/batch', (req, res) => {
  const { skills } = req.body;
  if (!Array.isArray(skills)) return res.status(400).json({ error: 'Skills array required' });
  
  const batchQuestions = [];
  skills.forEach(skill => {
    const sq = questions[skill];
    if (sq) {
      sq.forEach(q => {
        batchQuestions.push({
          id: q.id,
          skill: skill,
          text: q.text,
          options: q.options
        });
      });
    }
  });
  res.json(batchQuestions);
});

app.get('/api/assessments/:skill', (req, res) => {
  const skillQuestions = questions[req.params.skill];
  if (!skillQuestions) return res.status(404).json({ error: 'Skill not found' });
  
  const safeQuestions = skillQuestions.map(q => ({
    id: q.id,
    text: q.text,
    options: q.options
  }));
  res.json(safeQuestions);
});

app.post('/api/students/:id/assessments/batch', (req, res) => {
  const { id } = req.params;
  const { answers } = req.body;
  
  const student = store.data.students.find(s => s.id === id);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  if (!student.skills) student.skills = {};
  
  const skillTotals = {};
  const skillCorrect = {};
  
  Object.keys(questions).forEach(skill => {
    questions[skill].forEach(q => {
      if (answers[q.id] !== undefined) {
        if (!skillTotals[skill]) {
           skillTotals[skill] = 0;
           skillCorrect[skill] = 0;
        }
        skillTotals[skill]++;
        if (answers[q.id] === q.correct) {
          skillCorrect[skill]++;
        }
      }
    });
  });

  const updatedScores = {};
  const detailedResults = {};
  Object.keys(skillTotals).forEach(skill => {
    const score = Math.round((skillCorrect[skill] / skillTotals[skill]) * 100);
    student.skills[skill] = score;
    updatedScores[skill] = score;
    detailedResults[skill] = { score, correct: skillCorrect[skill], total: skillTotals[skill] };
  });

  store.save();
  res.json({ success: true, scores: updatedScores, details: detailedResults });
});

app.post('/api/students/:id/assessments/:skill', (req, res) => {
  const { id, skill } = req.params;
  const { answers } = req.body;
  
  const student = store.data.students.find(s => s.id === id);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const skillQuestions = questions[skill];
  if (!skillQuestions) return res.status(404).json({ error: 'Skill not found' });

  let correctCount = 0;
  skillQuestions.forEach(q => {
    if (answers[q.id] === q.correct) {
      correctCount++;
    }
  });

  const score = Math.round((correctCount / skillQuestions.length) * 100);
  
  if (!student.skills) student.skills = {};
  student.skills[skill] = score;
  store.save();

  res.json({ success: true, score });
});

// === Student Side ===
app.get('/api/students/:id', (req, res) => {
  const student = store.data.students.find(s => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Not found' });
  res.json(student);
});

app.get('/api/internships/:id', (req, res) => {
  const internship = store.data.internships.find(i => i.id === req.params.id);
  if (!internship) return res.status(404).json({ error: 'Not found' });
  res.json(internship);
});

app.get('/api/internships/for-student/:id', (req, res) => {
  const studentId = req.params.id;
  const student = store.data.students.find(s => s.id === studentId);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const internshipsWithMatch = store.data.internships.map(internship => {
    const match = computeMatch(student.skills, internship.requiredSkills);
    const recruiter = store.data.recruiters.find(r => r.id === internship.recruiterId);
    
    let assessmentDetails = null;
    const ca = store.data.companyAssessments && store.data.companyAssessments.find(a => a.internshipId === internship.id);
    if (ca) {
        let totalMarks = 0;
        ca.questions.forEach(q => totalMarks += (q.marks ? parseInt(q.marks) : 1));
        assessmentDetails = { numQuestions: ca.questions.length, totalMarks };
    }

    return {
      ...internship,
      companyName: internship.companyName || (recruiter ? recruiter.name : 'Unknown'),
      hasCompanyAssessment: !!ca,
      assessmentDetails,
      ...match
    };
  });

  internshipsWithMatch.sort((a, b) => b.matchPercent - a.matchPercent);
  res.json(internshipsWithMatch);
});

app.post('/api/applications', (req, res) => {
  const { studentId, internshipId, companyAnswers } = req.body;
  if (!studentId || !internshipId) return res.status(400).json({ error: 'Missing ids' });
  
  const student = store.data.students.find(s => s.id === studentId);
  const internship = store.data.internships.find(i => i.id === internshipId);
  if (!student || !internship) return res.status(404).json({ error: 'Student or Internship not found' });

  // STRICT BACKEND VALIDATION
  const match = computeMatch(student.skills, internship.requiredSkills);
  if (!match.isEligible) {
    const blocker = match.roadblocks[0];
    return res.status(403).json({ 
      success: false, 
      message: `Student does not meet required proficiency for ${blocker.skill}`,
      skill: blocker.skill,
      required: blocker.required,
      current: blocker.current
    });
  }

  const existing = store.data.applications.find(a => a.studentId === studentId && a.internshipId === internshipId);
  if (existing) {
    existing.matchPercent = match.matchPercent;
    store.save();
    return res.json(existing);
  }

  let score = undefined;
  const assessment = store.data.companyAssessments && store.data.companyAssessments.find(a => a.internshipId === internshipId);
  if (assessment) {
    if (!companyAnswers) {
      return res.status(400).json({ error: 'Company assessment required for this internship', needsAssessment: true });
    }
    let earned = 0;
    let total = 0;
    assessment.questions.forEach(q => {
      let marks = q.marks ? parseInt(q.marks) : 1;
      total += marks;
      if (companyAnswers[q.id] === q.correct) {
        earned += marks;
      }
    });
    score = total > 0 ? Math.round((earned / total) * 100) : 0;
  }

  const application = {
    id: store.generateId('a'),
    studentId,
    internshipId,
    status: 'applied',
    matchPercent: match.matchPercent,
    companyAssessmentScore: score
  };
  store.data.applications.push(application);
  store.save();
  res.json(application);
});

app.get('/api/applications/mine/:studentId', (req, res) => {
  const studentId = req.params.studentId;
  const apps = store.data.applications.filter(a => a.studentId === studentId).map(app => {
    const internship = store.data.internships.find(i => i.id === app.internshipId);
    const recruiter = internship ? store.data.recruiters.find(r => r.id === internship.recruiterId) : null;
    const hasCompanyAssessment = store.data.companyAssessments && store.data.companyAssessments.some(ca => ca.internshipId === app.internshipId);
    
    return {
      ...app,
      internshipTitle: internship ? internship.title : 'Unknown',
      companyName: internship ? (internship.companyName || (recruiter ? recruiter.name : 'Unknown')) : 'Unknown',
      hasCompanyAssessment
    };
  });
  res.json(apps);
});

// === Company Assessments ===
app.post('/api/internships/:internshipId/assessment', (req, res) => {
  const { internshipId } = req.params;
  const { title, description, questions } = req.body;
  if (!store.data.companyAssessments) store.data.companyAssessments = [];
  
  store.data.companyAssessments = store.data.companyAssessments.filter(a => a.internshipId !== internshipId);
  
  const assessment = {
    id: store.generateId('ca'),
    internshipId,
    title,
    description,
    questions
  };
  
  store.data.companyAssessments.push(assessment);
  store.save();
  res.json(assessment);
});

app.get('/api/internships/:internshipId/assessment', (req, res) => {
  if (!store.data.companyAssessments) return res.json(null);
  const assessment = store.data.companyAssessments.find(a => a.internshipId === req.params.internshipId);
  if (!assessment) return res.json(null);
  
  const safeAssessment = {
    id: assessment.id,
    internshipId: assessment.internshipId,
    title: assessment.title,
    description: assessment.description,
    questions: assessment.questions.map(q => ({ id: q.id, text: q.text, options: q.options, marks: q.marks }))
  };
  res.json(safeAssessment);
});

app.post('/api/internships/:id/materials', (req, res) => {
  const internship = store.data.internships.find(i => i.id === req.params.id);
  if (!internship) return res.status(404).json({ error: 'Not found' });
  
  if (!internship.materials) internship.materials = [];
  
  const { title, description, url } = req.body;
  if (!title || !url) return res.status(400).json({ error: 'Title and URL required' });
  
  const material = {
    id: store.generateId('mat'),
    title,
    description,
    url
  };
  internship.materials.push(material);
  store.save();
  res.json(material);
});

app.delete('/api/internships/:id/materials/:matId', (req, res) => {
  const internship = store.data.internships.find(i => i.id === req.params.id);
  if (!internship) return res.status(404).json({ error: 'Not found' });
  
  if (internship.materials) {
    internship.materials = internship.materials.filter(m => m.id !== req.params.matId);
    store.save();
  }
  res.json({ success: true });
});

app.post('/api/applications/:applicationId/assessment/submit', (req, res) => {
  const { applicationId } = req.params;
  const { answers } = req.body;
  
  const application = store.data.applications.find(a => a.id === applicationId);
  if (!application) return res.status(404).json({ error: 'Application not found' });
  
  if (!store.data.companyAssessments) return res.status(404).json({ error: 'No assessments' });
  const assessment = store.data.companyAssessments.find(a => a.internshipId === application.internshipId);
  if (!assessment) return res.status(404).json({ error: 'Assessment not found' });
  
  let correctCount = 0;
  assessment.questions.forEach(q => {
    if (answers[q.id] === q.correct) correctCount++;
  });
  
  const score = Math.round((correctCount / assessment.questions.length) * 100);
  application.companyAssessmentScore = score;
  application.status = 'assessment completed';
  store.save();
  
  res.json({ success: true, score });
});

// === Recruiter Side ===
app.post('/api/internships', (req, res) => {
  const { recruiterId, companyName, title, description, duration, location, stipend, requiredSkills, assessment, materials } = req.body;
  const internship = {
    id: store.generateId('i'),
    recruiterId,
    companyName: companyName || '',
    title,
    description: description || '',
    duration: duration || '',
    location: location || '',
    stipend: stipend || '',
    requiredSkills: requiredSkills || {},
    materials: materials || []
  };
  store.data.internships.push(internship);

  if (assessment) {
      if (!store.data.companyAssessments) store.data.companyAssessments = [];
      store.data.companyAssessments.push({
          id: store.generateId('ca'),
          internshipId: internship.id,
          title: assessment.title,
          description: assessment.description,
          questions: assessment.questions
      });
  }

  store.save();
  res.json(internship);
});

app.get('/api/internships/mine/:recruiterId', (req, res) => {
  const recruiterId = req.params.recruiterId;
  const internships = store.data.internships.filter(i => i.recruiterId === recruiterId);
  res.json(internships);
});

app.put('/api/internships/:id', (req, res) => {
  const { companyName, title, description, duration, location, stipend, requiredSkills, assessment, materials } = req.body;
  const internship = store.data.internships.find(i => i.id === req.params.id);
  if (!internship) return res.status(404).json({ error: 'Not found' });
  
  if (companyName !== undefined) internship.companyName = companyName;
  if (title !== undefined) internship.title = title;
  if (description !== undefined) internship.description = description;
  if (duration !== undefined) internship.duration = duration;
  if (location !== undefined) internship.location = location;
  if (stipend !== undefined) internship.stipend = stipend;
  if (requiredSkills) internship.requiredSkills = requiredSkills;
  if (materials) internship.materials = materials;
  
  if (assessment !== undefined) {
      if (!store.data.companyAssessments) store.data.companyAssessments = [];
      store.data.companyAssessments = store.data.companyAssessments.filter(a => a.internshipId !== req.params.id);
      
      if (assessment) {
          store.data.companyAssessments.push({
              id: store.generateId('ca'),
              internshipId: internship.id,
              title: assessment.title,
              description: assessment.description,
              questions: assessment.questions
          });
      }
  }
  
  store.save();
  res.json(internship);
});

app.delete('/api/internships/:id', (req, res) => {
  const id = req.params.id;
  store.data.internships = store.data.internships.filter(i => i.id !== id);
  store.data.applications = store.data.applications.filter(a => a.internshipId !== id);
  store.save();
  res.json({ success: true });
});

app.get('/api/applications/for/:internshipId', (req, res) => {
  const internshipId = req.params.internshipId;
  const internship = store.data.internships.find(i => i.id === internshipId);
  if (!internship) return res.status(404).json({ error: 'Internship not found' });

  const apps = store.data.applications.filter(a => a.internshipId === internshipId).map(app => {
    const student = store.data.students.find(s => s.id === app.studentId);
    if (!student) return null;
    const match = computeMatch(student.skills, internship.requiredSkills);
    
    let finalScore = match.matchPercent;
    if (app.companyAssessmentScore !== undefined) {
      finalScore = (match.matchPercent * 0.6) + (app.companyAssessmentScore * 0.4);
    }
    
    return {
      ...app,
      name: student.name,
      ...match,
      finalScore: parseFloat(finalScore.toFixed(2))
    };
  }).filter(Boolean);

  apps.sort((a, b) => b.finalScore - a.finalScore);
  res.json(apps);
});

app.get('/api/students/:id/profile', (req, res) => {
  const student = store.data.students.find(s => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Not found' });
  res.json({ name: student.name, skills: student.skills });
});

app.put('/api/applications/:id/status', (req, res) => {
  const { status } = req.body;
  const appToUpdate = store.data.applications.find(a => a.id === req.params.id);
  if (!appToUpdate) return res.status(404).json({ error: 'Not found' });
  appToUpdate.status = status;
  store.save();
  res.json(appToUpdate);
});

// === Academia Dashboard ===
app.post('/api/academia/gap-analysis', (req, res) => {
  const { taughtSkills } = req.body;
  if (!taughtSkills || !Array.isArray(taughtSkills)) {
    return res.status(400).json({ error: 'taughtSkills array is required' });
  }
  
  const curriculumSkills = taughtSkills.map(s => s.toLowerCase());

  // Aggregate industry demand
  const skillDemand = {};
  let totalInternshipsWithSkills = 0;
  
  store.data.internships.forEach(int => {
    if (int.requiredSkills && Object.keys(int.requiredSkills).length > 0) {
      totalInternshipsWithSkills++;
      Object.keys(int.requiredSkills).forEach(skill => {
        const sLower = skill.toLowerCase();
        if (!skillDemand[sLower]) skillDemand[sLower] = { name: skill, count: 0 };
        skillDemand[sLower].count++;
      });
    }
  });

  // Calculate gaps
  const industrySkills = Object.values(skillDemand).sort((a, b) => b.count - a.count);
  let alignedCount = 0;
  
  const results = industrySkills.map((indSkill, index) => {
    const isAligned = curriculumSkills.some(cs => indSkill.name.toLowerCase().includes(cs) || cs.includes(indSkill.name.toLowerCase()));
    if (isAligned) alignedCount++;
    
    // Determine demand level based on percent of internships asking for it
    const demandPercent = (indSkill.count / (totalInternshipsWithSkills || 1)) * 100;
    let demandLevel = 'Emerging';
    if (demandPercent > 30) demandLevel = 'High';
    else if (demandPercent > 10) demandLevel = 'Medium';
    
    // Recommendations
    let recommendation = '';
    if (!isAligned) {
      if (demandLevel === 'High') recommendation = `Consider introducing practical ${indSkill.name} training through lab sessions or workshops.`;
      else if (demandLevel === 'Medium') recommendation = `Consider an introductory ${indSkill.name} module or industry-led seminar.`;
      else recommendation = `Consider adding basic ${indSkill.name} concepts through a short practical module.`;
    }

    return {
      skill: indSkill.name,
      demandCount: indSkill.count,
      demandLevel,
      status: isAligned ? 'Aligned' : 'Skill Gap',
      recommendation
    };
  });

  const alignmentPercentage = industrySkills.length > 0 ? Math.round((alignedCount / industrySkills.length) * 100) : 0;

  res.json({
    alignmentPercentage,
    totalIndustrySkills: industrySkills.length,
    skillsCovered: alignedCount,
    skillGaps: industrySkills.length - alignedCount,
    results,
    curriculumSkills: taughtSkills
  });
});

// === Dream Roles ===
app.get('/api/dream-roles', (req, res) => {
  res.json(Object.keys(roles));
});

app.post('/api/students/:id/dream-role', (req, res) => {
  const { role } = req.body;
  const student = store.data.students.find(s => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Not found' });
  
  if (!roles[role]) return res.status(400).json({ error: 'Invalid role' });
  
  student.dreamRole = role;
  store.save();
  res.json({ success: true, dreamRole: role });
});

app.get('/api/students/:id/dream-role', (req, res) => {
  const student = store.data.students.find(s => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Not found' });
  
  const roleName = student.dreamRole;
  if (!roleName || !roles[roleName]) {
      return res.json({ role: null });
  }
  
  const roleSteps = roles[roleName];
  const studentSkills = student.skills || {};
  
  let totalRequiredSkills = 0;
  let totalScoreEarned = 0;
  
  const roadmap = Object.entries(roleSteps).map(([stepName, stepSkills]) => {
      const skillsInStep = Object.keys(stepSkills);
      if (skillsInStep.length === 0) return { step: stepName, progress: 0, skills: [] };
      
      let stepRequired = 0;
      let stepEarned = 0;
      
      const skillsList = skillsInStep.map(skill => {
          const requiredScore = stepSkills[skill];
          const currentScore = studentSkills[skill] || 0;
          
          let skillEarned = Math.min(currentScore, requiredScore);
          stepEarned += skillEarned;
          stepRequired += requiredScore;
          
          totalScoreEarned += skillEarned;
          totalRequiredSkills += requiredScore;
          
          let status = 'missing';
          if (currentScore >= requiredScore) status = 'strong';
          else if (currentScore > 0) status = 'improve';
          
          return {
              skill,
              currentScore,
              requiredScore,
              status
          };
      });
      
      return {
          step: stepName,
          progress: stepRequired > 0 ? Math.round((stepEarned / stepRequired) * 100) : 0,
          skills: skillsList
      };
  });
  
  const careerReadiness = totalRequiredSkills > 0 ? Math.round((totalScoreEarned / totalRequiredSkills) * 100) : 0;
  
  res.json({
      role: roleName,
      readiness: careerReadiness,
      roadmap
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
